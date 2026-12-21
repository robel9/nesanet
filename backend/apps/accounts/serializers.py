from django.contrib.auth import authenticate
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import (
    Address,
    AuditLog,
    CustomerNote,
    CustomerProfile,
    DeliveryProfile,
    Permission,
    Role,
    StaffProfile,
    User,
)


class PermissionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Permission
        fields = ["id", "codename", "name", "module", "description"]


class RoleSerializer(serializers.ModelSerializer):
    permissions = PermissionSerializer(many=True, read_only=True)
    permission_ids = serializers.PrimaryKeyRelatedField(
        many=True, write_only=True, queryset=Permission.objects.all(), source="permissions", required=False
    )
    staff_count = serializers.SerializerMethodField()

    class Meta:
        model = Role
        fields = ["id", "name", "slug", "description", "is_system", "permissions", "permission_ids", "staff_count", "updated_at"]

    def get_staff_count(self, obj):
        return obj.staff_members.count() + obj.delivery_members.count()


class UserSummarySerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()
    permissions = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "phone_number", "email", "full_name", "user_type", "is_active", "is_superuser", "role", "permissions", "created_at"]

    def get_role(self, obj):
        role = obj.get_role()
        if not role:
            return None
        return {"id": role.id, "name": role.name, "slug": role.slug}

    def get_permissions(self, obj):
        return obj.get_permission_codenames()


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField(required=True)
    password = serializers.CharField(write_only=True, required=True)
    portal = serializers.ChoiceField(choices=["customer", "staff", "delivery", "any"], default="any", required=False)

    def validate(self, attrs):
        identifier = attrs.get("identifier", "").strip()
        password = attrs.get("password", "")
        portal = attrs.get("portal", "any")

        user = authenticate(username=identifier, password=password)
        if not user:
            raise serializers.ValidationError("Invalid credentials. Please check your username/phone and password.")
        if not user.is_active:
            raise serializers.ValidationError("This account has been deactivated. Please contact support.")

        if portal == "staff" and not (user.is_superuser or user.user_type == User.USER_TYPE_STAFF):
            raise serializers.ValidationError("Access denied. This portal is restricted to authorized store staff.")
        if portal == "delivery" and user.user_type != User.USER_TYPE_DELIVERY:
            raise serializers.ValidationError("Access denied. This portal is restricted to delivery personnel.")
        if portal == "delivery" and hasattr(user, "delivery_profile") and not user.delivery_profile.is_active:
            raise serializers.ValidationError("Your delivery profile is currently inactive.")

        refresh = RefreshToken.for_user(user)
        return {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": UserSummarySerializer(user).data,
            "_user_obj": user,
        }


class CustomerRegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    phone_number = serializers.CharField(max_length=30)
    email = serializers.EmailField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, min_length=6)
    default_city = serializers.CharField(max_length=100, default="Addis Ababa", required=False)

    def validate_phone_number(self, value):
        phone = value.strip()
        if User.objects.filter(phone_number=phone).exists():
            raise serializers.ValidationError("An account with this phone number already exists.")
        return phone

    def validate_email(self, value):
        email = value.strip().lower()
        if email and User.objects.filter(email=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    @transaction.atomic
    def create(self, validated_data):
        phone = validated_data["phone_number"]
        email = validated_data.get("email") or None
        full_name = validated_data["full_name"].strip()
        city = validated_data.get("default_city", "Addis Ababa")

        user = User.objects.create_user(
            username=phone,
            phone_number=phone,
            email=email,
            full_name=full_name,
            user_type=User.USER_TYPE_CUSTOMER,
            password=validated_data["password"],
        )

        profile, _ = CustomerProfile.objects.get_or_create(
            phone_number=phone,
            defaults={
                "user": user,
                "full_name": full_name,
                "email": email or "",
                "default_city": city,
            },
        )
        if profile.user is None:
            profile.user = user
            profile.full_name = full_name
            if email:
                profile.email = email
            profile.save()

        # Attach any previous guest orders placed with this phone number
        from apps.orders.models import Order

        Order.objects.filter(customer__isnull=True, customer_phone=phone).update(
            customer=user, customer_profile=profile
        )

        refresh = RefreshToken.for_user(user)
        return {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": UserSummarySerializer(user).data,
        }


class AddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = Address
        fields = [
            "id",
            "label",
            "full_name",
            "phone_number",
            "alt_phone",
            "city",
            "sub_city",
            "specific_address",
            "location_instructions",
            "is_default",
            "created_at",
        ]


class CustomerNoteSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.full_name", read_only=True)

    class Meta:
        model = CustomerNote
        fields = ["id", "note", "author", "author_name", "created_at"]
        read_only_fields = ["author", "author_name", "created_at"]


class CustomerProfileSerializer(serializers.ModelSerializer):
    addresses = AddressSerializer(many=True, read_only=True)
    notes = CustomerNoteSerializer(many=True, read_only=True)
    orders_count = serializers.SerializerMethodField()
    total_spent = serializers.SerializerMethodField()

    class Meta:
        model = CustomerProfile
        fields = [
            "id",
            "user",
            "full_name",
            "phone_number",
            "alt_phone",
            "email",
            "default_city",
            "is_blocked",
            "blocked_reason",
            "orders_count",
            "total_spent",
            "addresses",
            "notes",
            "created_at",
            "updated_at",
        ]

    def get_orders_count(self, obj):
        return obj.orders.count()

    def get_total_spent(self, obj):
        from django.db.models import Sum
        agg = obj.orders.exclude(status__in=["cancelled", "rejected"]).aggregate(total=Sum("total_etb"))
        return str(agg["total"] or 0)


class StaffManagementSerializer(serializers.ModelSerializer):
    user = UserSummarySerializer(read_only=True)
    role_id = serializers.PrimaryKeyRelatedField(queryset=Role.objects.all(), source="role", write_only=True)
    role_detail = serializers.SerializerMethodField()
    username = serializers.CharField(write_only=True, required=False)
    full_name = serializers.CharField(write_only=True, required=False)
    email = serializers.EmailField(write_only=True, required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, required=False, min_length=6)
    is_active = serializers.BooleanField(write_only=True, required=False)

    class Meta:
        model = StaffProfile
        fields = [
            "id",
            "user",
            "role_id",
            "role_detail",
            "employee_code",
            "phone_number",
            "telegram_chat_id",
            "whatsapp_number",
            "is_available",
            "hired_at",
            "username",
            "full_name",
            "email",
            "password",
            "is_active",
        ]

    def get_role_detail(self, obj):
        return {"id": obj.role.id, "name": obj.role.name, "slug": obj.role.slug}

    @transaction.atomic
    def create(self, validated_data):
        username = validated_data.pop("username", None)
        full_name = validated_data.pop("full_name", "")
        email = validated_data.pop("email", "") or None
        password = validated_data.pop("password", None)
        is_active = validated_data.pop("is_active", True)
        phone = validated_data.get("phone_number", "") or None
        role = validated_data["role"]

        if not username:
            username = phone or validated_data["employee_code"].lower()
        if not password:
            raise serializers.ValidationError({"password": "Password is required when creating a staff account."})

        user = User.objects.create_user(
            username=username,
            phone_number=phone,
            email=email,
            full_name=full_name,
            user_type=User.USER_TYPE_STAFF,
            is_staff=True,
            is_superuser=(role.slug == Role.SUPER_ADMIN),
            is_active=is_active,
            password=password,
        )
        staff = StaffProfile.objects.create(user=user, **validated_data)
        return staff

    @transaction.atomic
    def update(self, instance, validated_data):
        user = instance.user
        if "full_name" in validated_data:
            user.full_name = validated_data.pop("full_name")
        if "email" in validated_data:
            user.email = validated_data.pop("email") or None
        if "is_active" in validated_data:
            user.is_active = validated_data.pop("is_active")
        if "password" in validated_data:
            user.set_password(validated_data.pop("password"))
        validated_data.pop("username", None)
        if "phone_number" in validated_data:
            user.phone_number = validated_data["phone_number"] or None
        if "role" in validated_data:
            user.is_superuser = validated_data["role"].slug == Role.SUPER_ADMIN
        user.save()

        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()
        return instance


class DeliveryWorkerManagementSerializer(serializers.ModelSerializer):
    user = UserSummarySerializer(read_only=True)
    username = serializers.CharField(write_only=True, required=False)
    full_name = serializers.CharField(write_only=True, required=False)
    email = serializers.EmailField(write_only=True, required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, required=False, min_length=6)
    active_assignments_count = serializers.SerializerMethodField()

    class Meta:
        model = DeliveryProfile
        fields = [
            "id",
            "user",
            "phone_number",
            "vehicle_type",
            "vehicle_plate",
            "assigned_area",
            "is_active",
            "is_available",
            "total_deliveries",
            "successful_deliveries",
            "failed_deliveries",
            "active_assignments_count",
            "username",
            "full_name",
            "email",
            "password",
            "created_at",
        ]

    def get_active_assignments_count(self, obj):
        return obj.user.delivery_assignments.filter(status__in=["assigned", "accepted", "out_for_delivery"]).count()

    @transaction.atomic
    def create(self, validated_data):
        username = validated_data.pop("username", None) or validated_data["phone_number"]
        full_name = validated_data.pop("full_name", "")
        email = validated_data.pop("email", "") or None
        password = validated_data.pop("password", None)
        if not password:
            raise serializers.ValidationError({"password": "Password is required for new delivery workers."})

        role, _ = Role.objects.get_or_create(
            slug=Role.DELIVERY_WORKER,
            defaults={"name": "Delivery Worker", "description": "Handles assigned deliveries"},
        )
        user = User.objects.create_user(
            username=username,
            phone_number=validated_data["phone_number"],
            email=email,
            full_name=full_name,
            user_type=User.USER_TYPE_DELIVERY,
            is_active=validated_data.get("is_active", True),
            password=password,
        )
        profile = DeliveryProfile.objects.create(user=user, role=role, **validated_data)
        return profile

    @transaction.atomic
    def update(self, instance, validated_data):
        user = instance.user
        if "full_name" in validated_data:
            user.full_name = validated_data.pop("full_name")
        if "email" in validated_data:
            user.email = validated_data.pop("email") or None
        if "password" in validated_data:
            user.set_password(validated_data.pop("password"))
        if "is_active" in validated_data:
            user.is_active = validated_data["is_active"]
        if "phone_number" in validated_data:
            user.phone_number = validated_data["phone_number"]
        validated_data.pop("username", None)
        user.save()

        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()
        return instance


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.full_name", read_only=True)

    class Meta:
        model = AuditLog
        fields = ["id", "actor", "actor_name", "action", "target_model", "target_id", "description", "metadata", "ip_address", "created_at"]
