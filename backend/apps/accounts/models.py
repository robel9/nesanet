from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class Permission(models.Model):
    codename = models.CharField(max_length=100, unique=True, db_index=True)
    name = models.CharField(max_length=150)
    module = models.CharField(max_length=50, db_index=True)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["module", "codename"]

    def __str__(self):
        return f"{self.codename} ({self.name})"


class Role(models.Model):
    SUPER_ADMIN = "super_admin"
    STORE_MANAGER = "store_manager"
    ORDER_MANAGER = "order_manager"
    STORE_WORKER = "store_worker"
    DELIVERY_MANAGER = "delivery_manager"
    DELIVERY_WORKER = "delivery_worker"

    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=60, unique=True, db_index=True)
    description = models.TextField(blank=True)
    permissions = models.ManyToManyField(Permission, related_name="roles", blank=True)
    is_system = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.name


class UserManager(BaseUserManager):
    def create_user(self, username=None, phone_number=None, email=None, password=None, **extra_fields):
        if not username and not phone_number and not email:
            raise ValueError("A user must have a username, phone number, or email.")
        if not username:
            username = phone_number or email
        if email:
            email = self.normalize_email(email)
        user = self.model(
            username=username,
            phone_number=phone_number,
            email=email,
            **extra_fields,
        )
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, username, email=None, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)
        extra_fields.setdefault("user_type", User.USER_TYPE_STAFF)
        return self.create_user(username=username, email=email, password=password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    USER_TYPE_CUSTOMER = "customer"
    USER_TYPE_STAFF = "staff"
    USER_TYPE_DELIVERY = "delivery"
    USER_TYPE_CHOICES = [
        (USER_TYPE_CUSTOMER, "Customer"),
        (USER_TYPE_STAFF, "Staff"),
        (USER_TYPE_DELIVERY, "Delivery"),
    ]

    username = models.CharField(max_length=150, unique=True, db_index=True)
    phone_number = models.CharField(max_length=30, unique=True, null=True, blank=True, db_index=True)
    email = models.EmailField(unique=True, null=True, blank=True, db_index=True)
    full_name = models.CharField(max_length=150, blank=True)
    user_type = models.CharField(max_length=20, choices=USER_TYPE_CHOICES, default=USER_TYPE_CUSTOMER, db_index=True)
    avatar = models.ImageField(upload_to="avatars/", null=True, blank=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "username"
    REQUIRED_FIELDS = []

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.full_name or self.username

    def get_role(self):
        if hasattr(self, "staff_profile") and self.staff_profile.role:
            return self.staff_profile.role
        if hasattr(self, "delivery_profile") and self.delivery_profile.role:
            return self.delivery_profile.role
        return None

    def get_permission_codenames(self):
        if self.is_superuser:
            return list(Permission.objects.values_list("codename", flat=True))
        role = self.get_role()
        if not role:
            return []
        if role.slug == Role.SUPER_ADMIN:
            return list(Permission.objects.values_list("codename", flat=True))
        return list(role.permissions.values_list("codename", flat=True))

    def has_perm_code(self, codename: str) -> bool:
        if not self.is_active:
            return False
        if self.is_superuser:
            return True
        role = self.get_role()
        if not role:
            return False
        if role.slug == Role.SUPER_ADMIN:
            return True
        return role.permissions.filter(codename=codename).exists()


class CustomerProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="customer_profile", null=True, blank=True)
    full_name = models.CharField(max_length=150)
    phone_number = models.CharField(max_length=30, unique=True, db_index=True)
    alt_phone = models.CharField(max_length=30, blank=True)
    email = models.EmailField(blank=True)
    default_city = models.CharField(max_length=100, default="Addis Ababa")
    is_blocked = models.BooleanField(default=False)
    blocked_reason = models.TextField(blank=True)
    total_orders_cached = models.PositiveIntegerField(default=0)
    total_spent_cached = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.full_name} ({self.phone_number})"


class StaffProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="staff_profile")
    role = models.ForeignKey(Role, on_delete=models.PROTECT, related_name="staff_members")
    employee_code = models.CharField(max_length=40, unique=True)
    phone_number = models.CharField(max_length=30, blank=True)
    telegram_chat_id = models.CharField(max_length=64, blank=True)
    whatsapp_number = models.CharField(max_length=30, blank=True)
    is_available = models.BooleanField(default=True)
    hired_at = models.DateField(default=timezone.now)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["user__full_name"]

    def __str__(self):
        return f"{self.user.full_name} - {self.role.name}"


class DeliveryProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="delivery_profile")
    role = models.ForeignKey(Role, on_delete=models.PROTECT, related_name="delivery_members")
    phone_number = models.CharField(max_length=30, db_index=True)
    vehicle_type = models.CharField(max_length=50, default="Motorbike")
    vehicle_plate = models.CharField(max_length=40, blank=True)
    assigned_area = models.CharField(max_length=120, blank=True)
    is_active = models.BooleanField(default=True)
    is_available = models.BooleanField(default=True)
    total_deliveries = models.PositiveIntegerField(default=0)
    successful_deliveries = models.PositiveIntegerField(default=0)
    failed_deliveries = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["user__full_name"]

    def __str__(self):
        return f"{self.user.full_name} ({self.vehicle_type})"


class Address(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="addresses", null=True, blank=True)
    customer_profile = models.ForeignKey(
        CustomerProfile, on_delete=models.CASCADE, related_name="addresses", null=True, blank=True
    )
    label = models.CharField(max_length=60, default="Home")
    full_name = models.CharField(max_length=150)
    phone_number = models.CharField(max_length=30)
    alt_phone = models.CharField(max_length=30, blank=True)
    city = models.CharField(max_length=100, default="Addis Ababa")
    sub_city = models.CharField(max_length=100)
    specific_address = models.TextField()
    location_instructions = models.TextField(blank=True)
    is_default = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_default", "-updated_at"]

    def __str__(self):
        return f"{self.label}: {self.city}, {self.sub_city}"


class CustomerNote(models.Model):
    customer_profile = models.ForeignKey(CustomerProfile, on_delete=models.CASCADE, related_name="notes")
    author = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name="authored_customer_notes")
    note = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Note on {self.customer_profile} by {self.author}"


class AuditLog(models.Model):
    actor = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="audit_logs")
    action = models.CharField(max_length=100, db_index=True)
    target_model = models.CharField(max_length=100, db_index=True)
    target_id = models.CharField(max_length=100, blank=True, db_index=True)
    description = models.TextField()
    metadata = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"[{self.action}] {self.target_model}#{self.target_id}"
