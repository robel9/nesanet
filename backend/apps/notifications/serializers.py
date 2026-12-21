from rest_framework import serializers
from apps.notifications.models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    related_order_number = serializers.CharField(source="related_order.order_number", read_only=True)

    class Meta:
        model = Notification
        fields = [
            "id",
            "category",
            "title",
            "message",
            "channel",
            "delivery_status",
            "related_order",
            "related_order_number",
            "link_path",
            "is_read",
            "read_at",
            "created_at",
        ]
