from django.conf import settings
from django.db import models


class Notification(models.Model):
    CATEGORY_NEW_ORDER = "new_order"
    CATEGORY_ORDER_STATUS = "order_status"
    CATEGORY_DELIVERY_ASSIGNED = "delivery_assigned"
    CATEGORY_DELIVERY_UPDATE = "delivery_update"
    CATEGORY_LOW_STOCK = "low_stock"
    CATEGORY_SYSTEM = "system"

    CATEGORY_CHOICES = [
        (CATEGORY_NEW_ORDER, "New Order"),
        (CATEGORY_ORDER_STATUS, "Order Status"),
        (CATEGORY_DELIVERY_ASSIGNED, "Delivery Assigned"),
        (CATEGORY_DELIVERY_UPDATE, "Delivery Update"),
        (CATEGORY_LOW_STOCK, "Low Stock"),
        (CATEGORY_SYSTEM, "System"),
    ]

    CHANNEL_IN_APP = "in_app"
    CHANNEL_SMS = "sms"
    CHANNEL_TELEGRAM = "telegram"
    CHANNEL_WHATSAPP = "whatsapp"

    CHANNEL_CHOICES = [
        (CHANNEL_IN_APP, "In-App"),
        (CHANNEL_SMS, "SMS"),
        (CHANNEL_TELEGRAM, "Telegram"),
        (CHANNEL_WHATSAPP, "WhatsApp"),
    ]

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications", db_index=True
    )
    category = models.CharField(max_length=40, choices=CATEGORY_CHOICES, default=CATEGORY_SYSTEM, db_index=True)
    title = models.CharField(max_length=200)
    message = models.TextField()
    channel = models.CharField(max_length=20, choices=CHANNEL_CHOICES, default=CHANNEL_IN_APP)
    delivery_status = models.CharField(max_length=50, default="sent")
    related_order = models.ForeignKey(
        "orders.Order", on_delete=models.SET_NULL, null=True, blank=True, related_name="notifications"
    )
    link_path = models.CharField(max_length=255, blank=True)
    is_read = models.BooleanField(default=False, db_index=True)
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"[{self.category}] {self.title} -> {self.recipient}"
