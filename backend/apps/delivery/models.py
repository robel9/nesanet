from django.conf import settings
from django.db import models


class DeliveryAssignment(models.Model):
    STATUS_ASSIGNED = "assigned"
    STATUS_ACCEPTED = "accepted"
    STATUS_OUT_FOR_DELIVERY = "out_for_delivery"
    STATUS_DELIVERED = "delivered"
    STATUS_FAILED = "failed"
    STATUS_REASSIGNED = "reassigned"

    STATUS_CHOICES = [
        (STATUS_ASSIGNED, "Assigned"),
        (STATUS_ACCEPTED, "Accepted"),
        (STATUS_OUT_FOR_DELIVERY, "Out for delivery"),
        (STATUS_DELIVERED, "Delivered"),
        (STATUS_FAILED, "Failed"),
        (STATUS_REASSIGNED, "Reassigned"),
    ]

    FAILURE_REASON_CHOICES = [
        ("customer_unavailable", "Customer unavailable"),
        ("phone_unreachable", "Customer phone unreachable"),
        ("incorrect_address", "Incorrect address"),
        ("customer_rejected", "Customer rejected order"),
        ("other", "Other"),
    ]

    order = models.OneToOneField("orders.Order", on_delete=models.CASCADE, related_name="delivery_assignment")
    delivery_worker = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="delivery_assignments"
    )
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_assignments"
    )
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default=STATUS_ASSIGNED, db_index=True)

    assigned_at = models.DateTimeField(auto_now_add=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    started_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    failed_at = models.DateTimeField(null=True, blank=True)

    failure_reason = models.CharField(max_length=50, choices=FAILURE_REASON_CHOICES, blank=True)
    failure_notes = models.TextField(blank=True)

    proof_of_delivery_image = models.ImageField(upload_to="delivery_proofs/", null=True, blank=True)
    customer_confirmation_note = models.TextField(blank=True)
    recipient_name = models.CharField(max_length=150, blank=True)

    issue_reported = models.BooleanField(default=False)
    issue_notes = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-assigned_at"]

    def __str__(self):
        return f"Delivery {self.order.order_number} -> {self.delivery_worker.full_name} ({self.status})"


class DeliveryStatusHistory(models.Model):
    delivery_assignment = models.ForeignKey(
        DeliveryAssignment, on_delete=models.CASCADE, related_name="status_history"
    )
    from_status = models.CharField(max_length=32, blank=True)
    to_status = models.CharField(max_length=32)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    reason = models.CharField(max_length=100, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"{self.delivery_assignment.order.order_number}: {self.from_status} -> {self.to_status}"
