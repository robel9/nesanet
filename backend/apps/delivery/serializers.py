from rest_framework import serializers

from apps.delivery.models import DeliveryAssignment, DeliveryStatusHistory
from apps.orders.serializers import OrderItemSerializer


class DeliveryStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(source="changed_by.full_name", read_only=True)

    class Meta:
        model = DeliveryStatusHistory
        fields = ["id", "from_status", "to_status", "changed_by", "changed_by_name", "reason", "notes", "created_at"]


class DeliveryAssignmentListSerializer(serializers.ModelSerializer):
    order_id = serializers.IntegerField(source="order.id", read_only=True)
    order_number = serializers.CharField(source="order.order_number", read_only=True)
    customer_name = serializers.CharField(source="order.customer_name", read_only=True)
    customer_phone = serializers.CharField(source="order.customer_phone", read_only=True)
    customer_alt_phone = serializers.CharField(source="order.customer_alt_phone", read_only=True)
    city = serializers.CharField(source="order.city", read_only=True)
    sub_city = serializers.CharField(source="order.sub_city", read_only=True)
    specific_address = serializers.CharField(source="order.specific_address", read_only=True)
    total_etb = serializers.DecimalField(source="order.total_etb", max_digits=12, decimal_places=2, read_only=True)
    delivery_fee_etb = serializers.DecimalField(source="order.delivery_fee_etb", max_digits=12, decimal_places=2, read_only=True)
    payment_method = serializers.CharField(source="order.payment_method", read_only=True)
    payment_status = serializers.CharField(source="order.payment_status", read_only=True)
    products_count = serializers.SerializerMethodField()
    delivery_worker_name = serializers.CharField(source="delivery_worker.full_name", read_only=True)

    class Meta:
        model = DeliveryAssignment
        fields = [
            "id",
            "order_id",
            "order_number",
            "status",
            "customer_name",
            "customer_phone",
            "customer_alt_phone",
            "city",
            "sub_city",
            "specific_address",
            "products_count",
            "total_etb",
            "delivery_fee_etb",
            "payment_method",
            "payment_status",
            "delivery_worker",
            "delivery_worker_name",
            "assigned_at",
            "accepted_at",
            "started_at",
            "delivered_at",
            "failed_at",
            "failure_reason",
            "issue_reported",
        ]

    def get_products_count(self, obj):
        return sum(item.quantity for item in obj.order.items.all())


class DeliveryAssignmentDetailSerializer(DeliveryAssignmentListSerializer):
    location_instructions = serializers.CharField(source="order.location_instructions", read_only=True)
    order_notes = serializers.CharField(source="order.order_notes", read_only=True)
    items = OrderItemSerializer(source="order.items", many=True, read_only=True)
    status_history = DeliveryStatusHistorySerializer(many=True, read_only=True)

    class Meta(DeliveryAssignmentListSerializer.Meta):
        fields = DeliveryAssignmentListSerializer.Meta.fields + [
            "location_instructions",
            "order_notes",
            "items",
            "status_history",
            "failure_notes",
            "recipient_name",
            "customer_confirmation_note",
            "proof_of_delivery_image",
            "issue_notes",
        ]
