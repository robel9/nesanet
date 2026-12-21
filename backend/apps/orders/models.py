import uuid
from django.conf import settings
from django.db import models
from django.utils import timezone


class Cart(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="carts", null=True, blank=True)
    session_key = models.CharField(max_length=100, unique=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self):
        return f"Cart {self.session_key}"


class CartItem(models.Model):
    cart = models.ForeignKey(Cart, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey("catalog.Product", on_delete=models.CASCADE)
    variant = models.ForeignKey("catalog.ProductVariant", on_delete=models.CASCADE)
    quantity = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("cart", "variant")
        ordering = ["created_at"]

    def __str__(self):
        return f"{self.quantity}x {self.variant}"


class Order(models.Model):
    STATUS_PLACED = "placed"
    STATUS_RECEIVED = "received"
    STATUS_CUSTOMER_CONTACTED = "customer_contacted"
    STATUS_CONFIRMED = "confirmed"
    STATUS_PREPARING = "preparing"
    STATUS_READY_FOR_DELIVERY = "ready_for_delivery"
    STATUS_ASSIGNED_TO_DELIVERY = "assigned_to_delivery"
    STATUS_OUT_FOR_DELIVERY = "out_for_delivery"
    STATUS_DELIVERED = "delivered"
    STATUS_CANCELLED = "cancelled"
    STATUS_FAILED_DELIVERY = "failed_delivery"
    STATUS_RETURNED = "returned"
    STATUS_REJECTED = "rejected"

    STATUS_CHOICES = [
        (STATUS_PLACED, "Order placed"),
        (STATUS_RECEIVED, "Order received by store"),
        (STATUS_CUSTOMER_CONTACTED, "Customer contacted"),
        (STATUS_CONFIRMED, "Order confirmed"),
        (STATUS_PREPARING, "Preparing package"),
        (STATUS_READY_FOR_DELIVERY, "Ready for delivery"),
        (STATUS_ASSIGNED_TO_DELIVERY, "Assigned to delivery worker"),
        (STATUS_OUT_FOR_DELIVERY, "Out for delivery"),
        (STATUS_DELIVERED, "Delivered"),
        (STATUS_CANCELLED, "Cancelled"),
        (STATUS_FAILED_DELIVERY, "Failed delivery"),
        (STATUS_RETURNED, "Returned"),
        (STATUS_REJECTED, "Rejected"),
    ]

    PAYMENT_COD = "cod"
    PAYMENT_BANK_TRANSFER = "bank_transfer"
    PAYMENT_METHOD_CHOICES = [
        (PAYMENT_COD, "Cash on delivery"),
        (PAYMENT_BANK_TRANSFER, "Bank transfer"),
    ]

    PAYMENT_STATUS_PENDING = "pending"
    PAYMENT_STATUS_AWAITING_VERIFICATION = "awaiting_verification"
    PAYMENT_STATUS_VERIFIED = "verified"
    PAYMENT_STATUS_FAILED = "failed"
    PAYMENT_STATUS_REFUNDED = "refunded"
    PAYMENT_STATUS_CHOICES = [
        (PAYMENT_STATUS_PENDING, "Pending"),
        (PAYMENT_STATUS_AWAITING_VERIFICATION, "Awaiting verification"),
        (PAYMENT_STATUS_VERIFIED, "Verified"),
        (PAYMENT_STATUS_FAILED, "Failed"),
        (PAYMENT_STATUS_REFUNDED, "Refunded"),
    ]

    order_number = models.CharField(max_length=40, unique=True, db_index=True)
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="orders"
    )
    customer_profile = models.ForeignKey(
        "accounts.CustomerProfile", on_delete=models.SET_NULL, null=True, blank=True, related_name="orders"
    )
    customer_name = models.CharField(max_length=150)
    customer_phone = models.CharField(max_length=30, db_index=True)
    customer_alt_phone = models.CharField(max_length=30, blank=True)
    city = models.CharField(max_length=100, default="Addis Ababa")
    sub_city = models.CharField(max_length=100)
    specific_address = models.TextField()
    location_instructions = models.TextField(blank=True)
    order_notes = models.TextField(blank=True)

    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default=STATUS_PLACED, db_index=True)
    payment_method = models.CharField(max_length=32, choices=PAYMENT_METHOD_CHOICES, default=PAYMENT_COD)
    payment_status = models.CharField(max_length=32, choices=PAYMENT_STATUS_CHOICES, default=PAYMENT_STATUS_PENDING)

    subtotal_etb = models.DecimalField(max_digits=12, decimal_places=2)
    delivery_fee_etb = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    discount_etb = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total_etb = models.DecimalField(max_digits=12, decimal_places=2)

    assigned_worker = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="assigned_store_orders"
    )
    assigned_delivery_worker = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="assigned_delivery_orders"
    )
    confirmed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="confirmed_orders"
    )
    confirmed_at = models.DateTimeField(null=True, blank=True)

    rejection_reason = models.TextField(blank=True)
    internal_notes = models.TextField(blank=True)
    cancellation_requested = models.BooleanField(default=False)
    cancellation_reason = models.TextField(blank=True)
    source_channel = models.CharField(max_length=50, default="direct", blank=True)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "created_at"]),
            models.Index(fields=["customer_phone", "order_number"]),
        ]

    @staticmethod
    def generate_order_number() -> str:
        date_part = timezone.now().strftime("%Y%m%d")
        rand_part = uuid.uuid4().hex[:6].upper()
        return f"NS-{date_part}-{rand_part}"

    def __str__(self):
        return f"{self.order_number} ({self.status})"


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey("catalog.Product", on_delete=models.SET_NULL, null=True, blank=True)
    variant = models.ForeignKey("catalog.ProductVariant", on_delete=models.SET_NULL, null=True, blank=True)

    # Snapshot fields preserved at time of purchase
    product_name = models.CharField(max_length=200)
    product_sku = models.CharField(max_length=100)
    size = models.CharField(max_length=30)
    color = models.CharField(max_length=50)
    unit_price_etb = models.DecimalField(max_digits=12, decimal_places=2)
    quantity = models.PositiveIntegerField()
    subtotal_etb = models.DecimalField(max_digits=12, decimal_places=2)
    image_url = models.CharField(max_length=500, blank=True)

    def __str__(self):
        return f"{self.quantity}x {self.product_name} ({self.size}/{self.color})"


class OrderStatusHistory(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="status_history")
    from_status = models.CharField(max_length=32, blank=True)
    to_status = models.CharField(max_length=32)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"{self.order.order_number}: {self.from_status} -> {self.to_status}"


class Payment(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="payments")
    method = models.CharField(max_length=32, choices=Order.PAYMENT_METHOD_CHOICES)
    status = models.CharField(max_length=32, choices=Order.PAYMENT_STATUS_CHOICES, default=Order.PAYMENT_STATUS_PENDING)
    amount_etb = models.DecimalField(max_digits=12, decimal_places=2)
    reference_number = models.CharField(max_length=120, blank=True)
    bank_name = models.CharField(max_length=120, blank=True)
    receipt_image = models.ImageField(upload_to="payment_receipts/", null=True, blank=True)
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="verified_payments"
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Payment for {self.order.order_number} ({self.method} - {self.status})"
