from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsDeliveryWorker, IsStaffMember, log_audit, permission_required
from apps.accounts.serializers import DeliveryWorkerManagementSerializer
from apps.catalog.models import Inventory
from apps.delivery.models import DeliveryAssignment, DeliveryStatusHistory
from apps.delivery.serializers import DeliveryAssignmentDetailSerializer, DeliveryAssignmentListSerializer
from apps.notifications.services import notify_order_status_change
from apps.orders.models import Order, OrderStatusHistory


class DeliveryDashboardView(APIView):
    permission_classes = [IsDeliveryWorker]

    def get(self, request):
        qs = DeliveryAssignment.objects.filter(delivery_worker=request.user)
        today = timezone.localdate()
        return Response(
            {
                "total_assigned": qs.count(),
                "pending_deliveries": qs.filter(
                    status__in=[
                        DeliveryAssignment.STATUS_ASSIGNED,
                        DeliveryAssignment.STATUS_ACCEPTED,
                        DeliveryAssignment.STATUS_OUT_FOR_DELIVERY,
                    ]
                ).count(),
                "todays_deliveries": qs.filter(assigned_at__date=today).count(),
                "completed_deliveries": qs.filter(status=DeliveryAssignment.STATUS_DELIVERED).count(),
                "failed_deliveries": qs.filter(status=DeliveryAssignment.STATUS_FAILED).count(),
            }
        )


class DeliveryAssignmentViewSet(viewsets.ReadOnlyModelViewSet):
    """Strictly isolated to the currently authenticated delivery worker's own assignments."""

    permission_classes = [IsDeliveryWorker]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_queryset(self):
        qs = (
            DeliveryAssignment.objects.filter(delivery_worker=self.request.user)
            .select_related("order", "delivery_worker")
            .prefetch_related("order__items", "status_history")
        )
        status_filter = self.request.query_params.get("status")
        if status_filter == "active":
            qs = qs.filter(
                status__in=[
                    DeliveryAssignment.STATUS_ASSIGNED,
                    DeliveryAssignment.STATUS_ACCEPTED,
                    DeliveryAssignment.STATUS_OUT_FOR_DELIVERY,
                ]
            )
        elif status_filter:
            qs = qs.filter(status=status_filter)

        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(
                Q(order__order_number__icontains=search)
                | Q(order__customer_name__icontains=search)
                | Q(order__customer_phone__icontains=search)
                | Q(order__sub_city__icontains=search)
            )
        return qs

    def get_serializer_class(self):
        if self.action == "retrieve":
            return DeliveryAssignmentDetailSerializer
        return DeliveryAssignmentListSerializer

    @action(detail=True, methods=["post"], url_path="action")
    @transaction.atomic
    def perform_action(self, request, pk=None):
        assignment = DeliveryAssignment.objects.select_for_update().select_related("order").get(
            pk=pk, delivery_worker=request.user
        )
        act = request.data.get("action", "").strip()
        notes = request.data.get("notes", "").strip()
        order = Order.objects.select_for_update().get(pk=assignment.order_id)
        prev_del_status = assignment.status
        prev_order_status = order.status
        now = timezone.now()

        if act == "accept":
            if assignment.status != DeliveryAssignment.STATUS_ASSIGNED:
                return Response({"detail": "Only newly assigned deliveries can be accepted."}, status=status.HTTP_400_BAD_REQUEST)
            assignment.status = DeliveryAssignment.STATUS_ACCEPTED
            assignment.accepted_at = now
            assignment.save()
            DeliveryStatusHistory.objects.create(
                delivery_assignment=assignment,
                from_status=prev_del_status,
                to_status=DeliveryAssignment.STATUS_ACCEPTED,
                changed_by=request.user,
                notes=notes or "Delivery accepted by courier.",
            )

        elif act == "start_delivery":
            if assignment.status not in (DeliveryAssignment.STATUS_ASSIGNED, DeliveryAssignment.STATUS_ACCEPTED):
                return Response({"detail": "Delivery cannot be started from its current state."}, status=status.HTTP_400_BAD_REQUEST)
            assignment.status = DeliveryAssignment.STATUS_OUT_FOR_DELIVERY
            if not assignment.accepted_at:
                assignment.accepted_at = now
            assignment.started_at = now
            assignment.save()

            order.status = Order.STATUS_OUT_FOR_DELIVERY
            order.save()

            DeliveryStatusHistory.objects.create(
                delivery_assignment=assignment,
                from_status=prev_del_status,
                to_status=DeliveryAssignment.STATUS_OUT_FOR_DELIVERY,
                changed_by=request.user,
                notes=notes or "Courier is out for delivery.",
            )
            OrderStatusHistory.objects.create(
                order=order,
                from_status=prev_order_status,
                to_status=Order.STATUS_OUT_FOR_DELIVERY,
                changed_by=request.user,
                note=f"Out for delivery with {request.user.full_name}.",
            )
            transaction.on_commit(lambda: notify_order_status_change(order, prev_order_status, Order.STATUS_OUT_FOR_DELIVERY))

        elif act == "mark_delivered":
            if assignment.status not in (
                DeliveryAssignment.STATUS_ASSIGNED,
                DeliveryAssignment.STATUS_ACCEPTED,
                DeliveryAssignment.STATUS_OUT_FOR_DELIVERY,
            ):
                return Response({"detail": "Delivery cannot be marked delivered from its current state."}, status=status.HTTP_400_BAD_REQUEST)

            assignment.status = DeliveryAssignment.STATUS_DELIVERED
            assignment.delivered_at = now
            assignment.recipient_name = request.data.get("recipient_name", order.customer_name)
            assignment.customer_confirmation_note = request.data.get("customer_confirmation_note", notes)
            if "proof_of_delivery_image" in request.FILES:
                assignment.proof_of_delivery_image = request.FILES["proof_of_delivery_image"]
            assignment.save()

            order.status = Order.STATUS_DELIVERED
            if order.payment_method == Order.PAYMENT_COD:
                order.payment_status = Order.PAYMENT_STATUS_VERIFIED
                payment = order.payments.first()
                if payment:
                    payment.status = Order.PAYMENT_STATUS_VERIFIED
                    payment.verified_by = request.user
                    payment.verified_at = now
                    payment.save()
            order.save()

            # Finalize stock deduction: decrement both on-hand and reserved
            for item in order.items.select_related("variant__inventory"):
                if item.variant and hasattr(item.variant, "inventory"):
                    inv = Inventory.objects.select_for_update().get(pk=item.variant.inventory.pk)
                    inv.quantity_on_hand = max(0, inv.quantity_on_hand - item.quantity)
                    inv.reserved_quantity = max(0, inv.reserved_quantity - item.quantity)
                    inv.save(update_fields=["quantity_on_hand", "reserved_quantity", "updated_at"])

            dp = request.user.delivery_profile
            dp.total_deliveries += 1
            dp.successful_deliveries += 1
            dp.save(update_fields=["total_deliveries", "successful_deliveries", "updated_at"])

            DeliveryStatusHistory.objects.create(
                delivery_assignment=assignment,
                from_status=prev_del_status,
                to_status=DeliveryAssignment.STATUS_DELIVERED,
                changed_by=request.user,
                notes=assignment.customer_confirmation_note or "Package delivered successfully.",
            )
            OrderStatusHistory.objects.create(
                order=order,
                from_status=prev_order_status,
                to_status=Order.STATUS_DELIVERED,
                changed_by=request.user,
                note=f"Delivered to {assignment.recipient_name}.",
            )
            log_audit(request.user, "delivery_completed", "Order", order.id, f"{order.order_number} marked delivered", request=request)
            transaction.on_commit(lambda: notify_order_status_change(order, prev_order_status, Order.STATUS_DELIVERED))

        elif act == "mark_failed":
            failure_reason = request.data.get("failure_reason", "").strip()
            valid_reasons = {k for k, _ in DeliveryAssignment.FAILURE_REASON_CHOICES}
            if failure_reason not in valid_reasons:
                return Response(
                    {"detail": "A valid failure reason is required when marking delivery as failed."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            assignment.status = DeliveryAssignment.STATUS_FAILED
            assignment.failed_at = now
            assignment.failure_reason = failure_reason
            assignment.failure_notes = notes
            assignment.save()

            order.status = Order.STATUS_FAILED_DELIVERY
            order.save()

            dp = request.user.delivery_profile
            dp.total_deliveries += 1
            dp.failed_deliveries += 1
            dp.save(update_fields=["total_deliveries", "failed_deliveries", "updated_at"])

            DeliveryStatusHistory.objects.create(
                delivery_assignment=assignment,
                from_status=prev_del_status,
                to_status=DeliveryAssignment.STATUS_FAILED,
                changed_by=request.user,
                reason=failure_reason,
                notes=notes,
            )
            OrderStatusHistory.objects.create(
                order=order,
                from_status=prev_order_status,
                to_status=Order.STATUS_FAILED_DELIVERY,
                changed_by=request.user,
                note=f"Delivery failed ({assignment.get_failure_reason_display()}): {notes}",
            )
            log_audit(request.user, "delivery_failed", "Order", order.id, f"{order.order_number} failed: {failure_reason}", request=request)
            transaction.on_commit(
                lambda: notify_order_status_change(
                    order, prev_order_status, Order.STATUS_FAILED_DELIVERY, note=assignment.get_failure_reason_display()
                )
            )

        elif act == "report_issue":
            if not notes:
                return Response({"detail": "Please describe the issue."}, status=status.HTTP_400_BAD_REQUEST)
            assignment.issue_reported = True
            assignment.issue_notes = notes
            assignment.save()
            DeliveryStatusHistory.objects.create(
                delivery_assignment=assignment,
                from_status=prev_del_status,
                to_status=prev_del_status,
                changed_by=request.user,
                reason="issue_reported",
                notes=notes,
            )
            transaction.on_commit(lambda: notify_order_status_change(order, order.status, order.status, note=f"Delivery issue: {notes}"))

        else:
            return Response({"detail": f"Unsupported action '{act}'."}, status=status.HTTP_400_BAD_REQUEST)

        assignment.refresh_from_db()
        return Response(DeliveryAssignmentDetailSerializer(assignment, context={"request": request}).data)


class DeliveryWorkerProfileView(APIView):
    permission_classes = [IsDeliveryWorker]

    def get(self, request):
        return Response(DeliveryWorkerManagementSerializer(request.user.delivery_profile).data)

    def patch(self, request):
        dp = request.user.delivery_profile
        if "is_available" in request.data:
            dp.is_available = bool(request.data["is_available"])
            dp.save(update_fields=["is_available", "updated_at"])
        return Response(DeliveryWorkerManagementSerializer(dp).data)


class AdminDeliveryOversightListView(generics.ListAPIView):
    serializer_class = DeliveryAssignmentListSerializer
    permission_classes = [IsStaffMember, permission_required("delivery.view", "delivery.manage")]

    def get_queryset(self):
        qs = DeliveryAssignment.objects.select_related("order", "delivery_worker").prefetch_related("order__items")
        status_filter = self.request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)
        worker_id = self.request.query_params.get("delivery_worker")
        if worker_id:
            qs = qs.filter(delivery_worker_id=worker_id)
        return qs
