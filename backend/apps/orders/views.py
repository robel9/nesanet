import csv
from datetime import timedelta
from django.db import transaction
from django.db.models import Count, F, Q, Sum
from django.db.models.functions import TruncDate, TruncMonth, TruncWeek
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.accounts.models import CustomerProfile, DeliveryProfile, User
from apps.accounts.permissions import IsStaffMember, log_audit, permission_required
from apps.catalog.models import Inventory, Product, ProductVariant
from apps.delivery.models import DeliveryAssignment, DeliveryStatusHistory
from apps.notifications.services import notify_delivery_assigned, notify_order_status_change
from apps.orders.models import Cart, CartItem, Order, OrderStatusHistory, Payment
from apps.orders.serializers import CartSerializer, OrderCreateSerializer, OrderDetailSerializer, OrderListSerializer


def _get_or_create_cart(request):
    import uuid

    session_key = (request.headers.get("X-Cart-Session") or request.query_params.get("session_key") or "").strip()
    user = request.user if request.user.is_authenticated else None

    if user:
        cart = Cart.objects.filter(user=user).order_by("-updated_at").first()
        guest_cart = (
            Cart.objects.filter(session_key=session_key, user__isnull=True).first() if session_key else None
        )
        if not cart:
            if guest_cart:
                guest_cart.user = user
                guest_cart.save(update_fields=["user", "updated_at"])
                return guest_cart
            return Cart.objects.create(user=user, session_key=f"user-{user.id}-{uuid.uuid4().hex[:8]}")

        if guest_cart and guest_cart.id != cart.id:
            for gi in guest_cart.items.all():
                ci, created = CartItem.objects.get_or_create(
                    cart=cart, variant=gi.variant, defaults={"product": gi.product, "quantity": gi.quantity}
                )
                if not created:
                    ci.quantity += gi.quantity
                    ci.save()
            guest_cart.delete()
        return cart

    if not session_key or Cart.objects.filter(session_key=session_key, user__isnull=False).exists():
        session_key = uuid.uuid4().hex
    cart, _ = Cart.objects.get_or_create(session_key=session_key, defaults={"user": None})
    return cart


class CartView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        cart = _get_or_create_cart(request)
        return Response(CartSerializer(cart, context={"request": request}).data)


class CartItemAddView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        cart = _get_or_create_cart(request)
        variant_id = request.data.get("variant_id")
        quantity = int(request.data.get("quantity", 1))
        if quantity < 1:
            return Response({"detail": "Quantity must be at least 1."}, status=status.HTTP_400_BAD_REQUEST)

        variant = get_object_or_404(ProductVariant.objects.select_related("product", "inventory"), id=variant_id)
        if not variant.is_active or not variant.product.is_active or variant.product.is_archived:
            return Response({"detail": "This product variant is unavailable."}, status=status.HTTP_400_BAD_REQUEST)

        existing = CartItem.objects.filter(cart=cart, variant=variant).first()
        new_qty = (existing.quantity if existing else 0) + quantity
        avail = variant.inventory.available_quantity if hasattr(variant, "inventory") else 0
        if avail < new_qty:
            return Response({"detail": f"Only {avail} units available in stock."}, status=status.HTTP_400_BAD_REQUEST)

        if existing:
            existing.quantity = new_qty
            existing.save()
        else:
            CartItem.objects.create(cart=cart, product=variant.product, variant=variant, quantity=quantity)

        return Response(CartSerializer(cart, context={"request": request}).data, status=status.HTTP_201_CREATED)


class CartItemDetailView(APIView):
    permission_classes = [AllowAny]

    def patch(self, request, item_id):
        cart = _get_or_create_cart(request)
        item = get_object_or_404(CartItem, id=item_id, cart=cart)
        quantity = int(request.data.get("quantity", 1))
        if quantity <= 0:
            item.delete()
        else:
            avail = item.variant.inventory.available_quantity if hasattr(item.variant, "inventory") else 0
            if avail < quantity:
                return Response({"detail": f"Only {avail} units available in stock."}, status=status.HTTP_400_BAD_REQUEST)
            item.quantity = quantity
            item.save()
        return Response(CartSerializer(cart, context={"request": request}).data)

    def delete(self, request, item_id):
        cart = _get_or_create_cart(request)
        item = get_object_or_404(CartItem, id=item_id, cart=cart)
        item.delete()
        return Response(CartSerializer(cart, context={"request": request}).data)


class CartClearView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        cart = _get_or_create_cart(request)
        cart.items.all().delete()
        return Response(CartSerializer(cart, context={"request": request}).data)


class OrderCreateView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "order_create"

    def post(self, request):
        serializer = OrderCreateSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        order = serializer.save()
        return Response(OrderDetailSerializer(order, context={"request": request}).data, status=status.HTTP_201_CREATED)


class PublicOrderTrackView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        order_number = request.query_params.get("order_number", "").strip()
        phone = request.query_params.get("phone", "").strip()
        if not order_number:
            return Response({"detail": "Please provide an order number."}, status=status.HTTP_400_BAD_REQUEST)

        qs = Order.objects.prefetch_related("items", "status_history", "payments").select_related("delivery_assignment__delivery_worker")
        order = qs.filter(order_number__iexact=order_number).first()
        if not order:
            return Response({"detail": "Order not found. Please check your order number."}, status=status.HTTP_404_NOT_FOUND)

        # Require matching phone unless authenticated as owner/staff
        is_owner = request.user.is_authenticated and (
            order.customer_id == request.user.id or request.user.user_type == User.USER_TYPE_STAFF or request.user.is_superuser
        )
        if not is_owner and phone and order.customer_phone != phone:
            return Response({"detail": "Phone number does not match this order."}, status=status.HTTP_403_FORBIDDEN)

        data = OrderDetailSerializer(order, context={"request": request}).data
        # Redact sensitive internal notes for customer tracking view
        data.pop("internal_notes", None)
        return Response(data)


class PublicOrderCancelRequestView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, order_number):
        phone = request.data.get("phone", "").strip()
        reason = request.data.get("reason", "").strip()
        order = get_object_or_404(Order, order_number__iexact=order_number)
        is_owner = request.user.is_authenticated and order.customer_id == request.user.id
        if not is_owner and order.customer_phone != phone:
            return Response({"detail": "Phone number verification failed."}, status=status.HTTP_403_FORBIDDEN)
        if order.status in (Order.STATUS_DELIVERED, Order.STATUS_CANCELLED, Order.STATUS_REJECTED):
            return Response({"detail": "This order can no longer be cancelled."}, status=status.HTTP_400_BAD_REQUEST)

        order.cancellation_requested = True
        order.cancellation_reason = reason or "Customer requested cancellation."
        order.save(update_fields=["cancellation_requested", "cancellation_reason", "updated_at"])
        OrderStatusHistory.objects.create(
            order=order,
            from_status=order.status,
            to_status=order.status,
            changed_by=request.user if request.user.is_authenticated else None,
            note=f"Customer requested cancellation: {order.cancellation_reason}",
        )
        notify_order_status_change(order, order.status, order.status, note=f"Cancellation requested: {order.cancellation_reason}")
        return Response({"detail": "Cancellation request submitted to the store team."})


class CustomerOrderListView(generics.ListAPIView):
    serializer_class = OrderListSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = Order.objects.filter(Q(customer=user) | Q(customer_phone=user.phone_number)).prefetch_related("items").distinct()
        bucket = self.request.query_params.get("bucket")
        if bucket == "active":
            qs = qs.exclude(status__in=[Order.STATUS_DELIVERED, Order.STATUS_CANCELLED, Order.STATUS_REJECTED, Order.STATUS_RETURNED])
        elif bucket == "completed":
            qs = qs.filter(status=Order.STATUS_DELIVERED)
        elif bucket == "cancelled":
            qs = qs.filter(status__in=[Order.STATUS_CANCELLED, Order.STATUS_REJECTED, Order.STATUS_RETURNED])
        return qs


class CustomerOrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderDetailSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return Order.objects.filter(Q(customer=user) | Q(customer_phone=user.phone_number)).prefetch_related(
            "items", "status_history", "payments"
        )


VALID_TRANSITIONS = {
    Order.STATUS_PLACED: [Order.STATUS_RECEIVED, Order.STATUS_CUSTOMER_CONTACTED, Order.STATUS_CONFIRMED, Order.STATUS_CANCELLED, Order.STATUS_REJECTED],
    Order.STATUS_RECEIVED: [Order.STATUS_CUSTOMER_CONTACTED, Order.STATUS_CONFIRMED, Order.STATUS_CANCELLED, Order.STATUS_REJECTED],
    Order.STATUS_CUSTOMER_CONTACTED: [Order.STATUS_CONFIRMED, Order.STATUS_CANCELLED, Order.STATUS_REJECTED],
    Order.STATUS_CONFIRMED: [Order.STATUS_PREPARING, Order.STATUS_READY_FOR_DELIVERY, Order.STATUS_CANCELLED, Order.STATUS_REJECTED],
    Order.STATUS_PREPARING: [Order.STATUS_READY_FOR_DELIVERY, Order.STATUS_CANCELLED],
    Order.STATUS_READY_FOR_DELIVERY: [Order.STATUS_CANCELLED],
    Order.STATUS_ASSIGNED_TO_DELIVERY: [Order.STATUS_CANCELLED, Order.STATUS_RETURNED],
    Order.STATUS_OUT_FOR_DELIVERY: [Order.STATUS_RETURNED, Order.STATUS_CANCELLED],
    Order.STATUS_FAILED_DELIVERY: [Order.STATUS_CANCELLED, Order.STATUS_RETURNED],
    Order.STATUS_DELIVERED: [Order.STATUS_RETURNED],
}


class AdminOrderViewSet(viewsets.ModelViewSet):
    permission_classes = [IsStaffMember, permission_required("orders.view", "orders.confirm", "orders.prepare")]
    queryset = Order.objects.select_related(
        "assigned_worker", "assigned_delivery_worker", "confirmed_by", "delivery_assignment__delivery_worker"
    ).prefetch_related("items", "status_history", "payments")

    def get_serializer_class(self):
        if self.action == "list":
            return OrderListSerializer
        return OrderDetailSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        role = user.get_role()
        # Store workers see assigned orders or incoming uncompleted orders if they have orders.view
        if role and role.slug == "store_worker" and not user.has_perm_code("orders.view_all"):
            qs = qs.filter(Q(assigned_worker=user) | Q(assigned_worker__isnull=True))

        params = self.request.query_params
        search = params.get("search")
        if search:
            qs = qs.filter(
                Q(order_number__icontains=search)
                | Q(customer_name__icontains=search)
                | Q(customer_phone__icontains=search)
            )
        status_filter = params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)
        payment_method = params.get("payment_method")
        if payment_method:
            qs = qs.filter(payment_method=payment_method)
        date_from = params.get("date_from")
        if date_from:
            qs = qs.filter(created_at__date__gte=date_from)
        date_to = params.get("date_to")
        if date_to:
            qs = qs.filter(created_at__date__lte=date_to)
        return qs

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def transition(self, request, pk=None):
        order = Order.objects.select_for_update().get(pk=pk)
        to_status = request.data.get("to_status", "").strip()
        note = request.data.get("note", "").strip()
        reason = request.data.get("reason", "").strip()

        allowed = VALID_TRANSITIONS.get(order.status, [])
        if to_status not in allowed:
            return Response(
                {"detail": f"Invalid status transition from '{order.status}' to '{to_status}'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if to_status == Order.STATUS_CONFIRMED and not (
            request.user.is_superuser or request.user.has_perm_code("orders.confirm")
        ):
            return Response({"detail": "You do not have permission to confirm orders."}, status=status.HTTP_403_FORBIDDEN)

        if to_status == Order.STATUS_REJECTED:
            if not reason and not note:
                return Response({"detail": "A rejection reason is required."}, status=status.HTTP_400_BAD_REQUEST)
            order.rejection_reason = reason or note

        from_status = order.status
        order.status = to_status

        if to_status == Order.STATUS_CONFIRMED:
            order.confirmed_by = request.user
            order.confirmed_at = timezone.now()

        # Release reserved stock on cancel/reject (if not yet delivered)
        if to_status in (Order.STATUS_CANCELLED, Order.STATUS_REJECTED) and from_status != Order.STATUS_DELIVERED:
            for item in order.items.select_related("variant__inventory"):
                if item.variant and hasattr(item.variant, "inventory"):
                    inv = Inventory.objects.select_for_update().get(pk=item.variant.inventory.pk)
                    inv.reserved_quantity = max(0, inv.reserved_quantity - item.quantity)
                    inv.save(update_fields=["reserved_quantity", "updated_at"])

        # Restore on-hand stock if returned after delivery
        if to_status == Order.STATUS_RETURNED and from_status == Order.STATUS_DELIVERED:
            for item in order.items.select_related("variant__inventory"):
                if item.variant and hasattr(item.variant, "inventory"):
                    inv = Inventory.objects.select_for_update().get(pk=item.variant.inventory.pk)
                    inv.quantity_on_hand += item.quantity
                    inv.save(update_fields=["quantity_on_hand", "updated_at"])

        order.save()
        OrderStatusHistory.objects.create(
            order=order,
            from_status=from_status,
            to_status=to_status,
            changed_by=request.user,
            note=note or reason or f"Order moved to {order.get_status_display()}",
        )
        log_audit(
            request.user,
            "order_status_transition",
            "Order",
            order.id,
            f"{order.order_number}: {from_status} -> {to_status}",
            request=request,
        )
        transaction.on_commit(lambda: notify_order_status_change(order, from_status, to_status, note or reason))
        return Response(OrderDetailSerializer(order, context={"request": request}).data)

    @action(detail=True, methods=["post"], url_path="assign-worker", permission_classes=[IsStaffMember, permission_required("orders.assign_worker")])
    def assign_worker(self, request, pk=None):
        order = self.get_object()
        worker_id = request.data.get("worker_id")
        worker = get_object_or_404(User, id=worker_id, user_type=User.USER_TYPE_STAFF, is_active=True)
        order.assigned_worker = worker
        if order.status == Order.STATUS_PLACED:
            from_status = order.status
            order.status = Order.STATUS_RECEIVED
            OrderStatusHistory.objects.create(
                order=order,
                from_status=from_status,
                to_status=Order.STATUS_RECEIVED,
                changed_by=request.user,
                note=f"Assigned to store worker {worker.full_name}.",
            )
        order.save()
        log_audit(
            request.user,
            "assign_store_worker",
            "Order",
            order.id,
            f"Assigned {order.order_number} to worker {worker.full_name}",
            request=request,
        )
        return Response(OrderDetailSerializer(order, context={"request": request}).data)

    @action(detail=True, methods=["post"], url_path="assign-delivery", permission_classes=[IsStaffMember, permission_required("orders.assign_delivery", "delivery.manage")])
    @transaction.atomic
    def assign_delivery(self, request, pk=None):
        order = Order.objects.select_for_update().get(pk=pk)

        # CRITICAL BUSINESS RULE: Never allow assigning unconfirmed orders to delivery!
        allowed_statuses = (
            Order.STATUS_CONFIRMED,
            Order.STATUS_PREPARING,
            Order.STATUS_READY_FOR_DELIVERY,
            Order.STATUS_ASSIGNED_TO_DELIVERY,
            Order.STATUS_FAILED_DELIVERY,
        )
        if order.status not in allowed_statuses:
            return Response(
                {
                    "detail": "Cannot assign delivery to an unconfirmed order. Confirm the order first."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        delivery_worker_id = request.data.get("delivery_worker_id")
        worker = get_object_or_404(User, id=delivery_worker_id, user_type=User.USER_TYPE_DELIVERY, is_active=True)
        if hasattr(worker, "delivery_profile") and not worker.delivery_profile.is_active:
            return Response({"detail": "Selected delivery worker is inactive."}, status=status.HTTP_400_BAD_REQUEST)

        from_status = order.status
        assignment = getattr(order, "delivery_assignment", None)
        if assignment:
            prev_del_status = assignment.status
            assignment.delivery_worker = worker
            assignment.assigned_by = request.user
            assignment.status = DeliveryAssignment.STATUS_ASSIGNED
            assignment.failure_reason = ""
            assignment.failure_notes = ""
            assignment.save()
            DeliveryStatusHistory.objects.create(
                delivery_assignment=assignment,
                from_status=prev_del_status,
                to_status=DeliveryAssignment.STATUS_ASSIGNED,
                changed_by=request.user,
                notes=f"Reassigned to {worker.full_name}.",
            )
        else:
            assignment = DeliveryAssignment.objects.create(
                order=order,
                delivery_worker=worker,
                assigned_by=request.user,
                status=DeliveryAssignment.STATUS_ASSIGNED,
            )
            DeliveryStatusHistory.objects.create(
                delivery_assignment=assignment,
                from_status="",
                to_status=DeliveryAssignment.STATUS_ASSIGNED,
                changed_by=request.user,
                notes=f"Assigned to {worker.full_name}.",
            )

        order.assigned_delivery_worker = worker
        order.status = Order.STATUS_ASSIGNED_TO_DELIVERY
        order.save()

        OrderStatusHistory.objects.create(
            order=order,
            from_status=from_status,
            to_status=Order.STATUS_ASSIGNED_TO_DELIVERY,
            changed_by=request.user,
            note=f"Assigned to delivery worker {worker.full_name}.",
        )
        log_audit(
            request.user,
            "assign_delivery_worker",
            "Order",
            order.id,
            f"Assigned {order.order_number} to delivery worker {worker.full_name}",
            request=request,
        )
        transaction.on_commit(lambda: notify_delivery_assigned(order, worker))
        return Response(OrderDetailSerializer(order, context={"request": request}).data)

    @action(detail=True, methods=["post"], url_path="verify-payment", permission_classes=[IsStaffMember, permission_required("orders.confirm")])
    def verify_payment(self, request, pk=None):
        order = self.get_object()
        new_payment_status = request.data.get("payment_status", Order.PAYMENT_STATUS_VERIFIED)
        notes = request.data.get("notes", "")
        payment = order.payments.first()
        if payment:
            payment.status = new_payment_status
            payment.verified_by = request.user
            payment.verified_at = timezone.now()
            if notes:
                payment.notes = notes
            payment.save()
        order.payment_status = new_payment_status
        order.save(update_fields=["payment_status", "updated_at"])
        log_audit(
            request.user,
            "verify_payment",
            "Order",
            order.id,
            f"Marked payment {new_payment_status} for {order.order_number}",
            request=request,
        )
        return Response(OrderDetailSerializer(order, context={"request": request}).data)


class AdminDashboardStatsView(APIView):
    permission_classes = [IsStaffMember]

    def get(self, request):
        active_orders = Order.objects.exclude(status__in=[Order.STATUS_CANCELLED, Order.STATUS_REJECTED])
        total_revenue = active_orders.aggregate(total=Sum("total_etb"))["total"] or 0

        stats = {
            "total_revenue_etb": str(total_revenue),
            "total_orders": Order.objects.count(),
            "pending_orders": Order.objects.filter(status__in=[Order.STATUS_PLACED, Order.STATUS_RECEIVED, Order.STATUS_CUSTOMER_CONTACTED]).count(),
            "confirmed_orders": Order.objects.filter(status=Order.STATUS_CONFIRMED).count(),
            "awaiting_preparation": Order.objects.filter(status__in=[Order.STATUS_CONFIRMED, Order.STATUS_PREPARING, Order.STATUS_READY_FOR_DELIVERY]).count(),
            "out_for_delivery": Order.objects.filter(status__in=[Order.STATUS_ASSIGNED_TO_DELIVERY, Order.STATUS_OUT_FOR_DELIVERY]).count(),
            "completed_deliveries": Order.objects.filter(status=Order.STATUS_DELIVERED).count(),
            "cancelled_orders": Order.objects.filter(status__in=[Order.STATUS_CANCELLED, Order.STATUS_REJECTED]).count(),
            "total_customers": CustomerProfile.objects.count(),
            "total_products": Product.objects.filter(is_archived=False).count(),
            "low_stock_count": Inventory.objects.filter(
                variant__is_active=True,
                variant__product__is_archived=False,
                quantity_on_hand__lte=F("reserved_quantity") + F("low_stock_threshold"),
            ).count(),
        }

        # 14-day revenue & orders chart from real DB records
        since = timezone.now() - timedelta(days=14)
        daily_series = (
            Order.objects.filter(created_at__gte=since)
            .exclude(status__in=[Order.STATUS_CANCELLED, Order.STATUS_REJECTED])
            .annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(revenue=Sum("total_etb"), orders=Count("id"))
            .order_by("day")
        )
        chart_data = [
            {"date": str(row["day"]), "revenue": float(row["revenue"] or 0), "orders": row["orders"]}
            for row in daily_series
        ]

        # Best-selling products from OrderItem snapshots
        best_sellers = list(
            Order.objects.exclude(status__in=[Order.STATUS_CANCELLED, Order.STATUS_REJECTED])
            .values("items__product_id", "items__product_name")
            .annotate(units_sold=Sum("items__quantity"), revenue=Sum("items__subtotal_etb"))
            .filter(items__product_id__isnull=False)
            .order_by("-units_sold")[:5]
        )

        # Low-stock variants list
        low_stock_items = [
            {
                "variant_id": inv.variant_id,
                "product_id": inv.variant.product_id,
                "product_name": inv.variant.product.name,
                "size": inv.variant.size,
                "color": inv.variant.color,
                "available_quantity": inv.available_quantity,
                "low_stock_threshold": inv.low_stock_threshold,
            }
            for inv in Inventory.objects.select_related("variant__product")
            .filter(
                variant__is_active=True,
                variant__product__is_archived=False,
                quantity_on_hand__lte=F("reserved_quantity") + F("low_stock_threshold"),
            )[:10]
        ]

        # Delivery performance summary
        delivery_perf = list(
            DeliveryProfile.objects.select_related("user").values(
                "id",
                "user__full_name",
                "total_deliveries",
                "successful_deliveries",
                "failed_deliveries",
                "is_available",
            )[:8]
        )

        recent_orders = OrderListSerializer(
            Order.objects.prefetch_related("items").select_related("assigned_worker", "assigned_delivery_worker")[:8],
            many=True,
        ).data

        return Response(
            {
                "stats": stats,
                "chart_data": chart_data,
                "best_sellers": best_sellers,
                "low_stock_items": low_stock_items,
                "delivery_performance": delivery_perf,
                "recent_orders": recent_orders,
            }
        )


class AdminReportsView(APIView):
    permission_classes = [IsStaffMember, permission_required("reports.view")]

    def get(self, request):
        date_from = request.query_params.get("date_from")
        date_to = request.query_params.get("date_to")
        period = request.query_params.get("period", "daily")
        export_fmt = request.query_params.get("export")

        orders_qs = Order.objects.all()
        if date_from:
            orders_qs = orders_qs.filter(created_at__date__gte=date_from)
        if date_to:
            orders_qs = orders_qs.filter(created_at__date__lte=date_to)

        valid_orders = orders_qs.exclude(status__in=[Order.STATUS_CANCELLED, Order.STATUS_REJECTED])

        if export_fmt == "csv":
            response = HttpResponse(content_type="text/csv")
            response["Content-Disposition"] = 'attachment; filename="nesanet-orders-report.csv"'
            writer = csv.writer(response)
            writer.writerow(
                ["Order Number", "Date", "Customer", "Phone", "City", "Sub-City", "Status", "Payment", "Subtotal (ETB)", "Delivery Fee (ETB)", "Total (ETB)"]
            )
            for o in orders_qs.order_by("-created_at"):
                writer.writerow(
                    [
                        o.order_number,
                        o.created_at.strftime("%Y-%m-%d %H:%M"),
                        o.customer_name,
                        o.customer_phone,
                        o.city,
                        o.sub_city,
                        o.get_status_display(),
                        o.get_payment_method_display(),
                        o.subtotal_etb,
                        o.delivery_fee_etb,
                        o.total_etb,
                    ]
                )
            return response

        trunc_fn = TruncDaily = TruncDate("created_at")
        if period == "weekly":
            trunc_fn = TruncWeek("created_at")
        elif period == "monthly":
            trunc_fn = TruncMonth("created_at")

        sales_breakdown = [
            {"period": str(r["bucket"]), "orders": r["orders"], "revenue": float(r["revenue"] or 0)}
            for r in valid_orders.annotate(bucket=trunc_fn)
            .values("bucket")
            .annotate(orders=Count("id"), revenue=Sum("total_etb"))
            .order_by("bucket")
        ]

        product_performance = list(
            valid_orders.values("items__product_name", "items__product_sku")
            .annotate(units_sold=Sum("items__quantity"), revenue=Sum("items__subtotal_etb"))
            .filter(items__product_name__isnull=False)
            .order_by("-revenue")[:15]
        )

        status_breakdown = list(orders_qs.values("status").annotate(count=Count("id")).order_by("-count"))
        cancelled_orders = OrderListSerializer(
            orders_qs.filter(status__in=[Order.STATUS_CANCELLED, Order.STATUS_REJECTED])[:20], many=True
        ).data

        delivery_stats = {
            "total": DeliveryAssignment.objects.count(),
            "delivered": DeliveryAssignment.objects.filter(status=DeliveryAssignment.STATUS_DELIVERED).count(),
            "failed": DeliveryAssignment.objects.filter(status=DeliveryAssignment.STATUS_FAILED).count(),
            "in_progress": DeliveryAssignment.objects.filter(
                status__in=[DeliveryAssignment.STATUS_ASSIGNED, DeliveryAssignment.STATUS_ACCEPTED, DeliveryAssignment.STATUS_OUT_FOR_DELIVERY]
            ).count(),
        }

        customer_stats = {
            "total_customers": CustomerProfile.objects.count(),
            "repeat_customers": CustomerProfile.objects.filter(total_orders_cached__gt=1).count(),
            "blocked_customers": CustomerProfile.objects.filter(is_blocked=True).count(),
        }

        return Response(
            {
                "summary": {
                    "total_revenue_etb": str(valid_orders.aggregate(t=Sum("total_etb"))["t"] or 0),
                    "total_orders": orders_qs.count(),
                    "valid_orders": valid_orders.count(),
                    "cancelled_orders": orders_qs.filter(status__in=[Order.STATUS_CANCELLED, Order.STATUS_REJECTED]).count(),
                },
                "sales_breakdown": sales_breakdown,
                "product_performance": product_performance,
                "status_breakdown": status_breakdown,
                "delivery_stats": delivery_stats,
                "customer_stats": customer_stats,
                "cancelled_orders_list": cancelled_orders,
            }
        )
