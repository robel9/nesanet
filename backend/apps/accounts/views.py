from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenRefreshView

from apps.accounts.models import (
    Address,
    AuditLog,
    CustomerNote,
    CustomerProfile,
    DeliveryProfile,
    Permission,
    Role,
    StaffProfile,
)
from apps.accounts.permissions import IsStaffMember, IsSuperAdmin, log_audit, permission_required
from apps.accounts.serializers import (
    AddressSerializer,
    AuditLogSerializer,
    CustomerNoteSerializer,
    CustomerProfileSerializer,
    CustomerRegisterSerializer,
    DeliveryWorkerManagementSerializer,
    LoginSerializer,
    PermissionSerializer,
    RoleSerializer,
    StaffManagementSerializer,
    UserSummarySerializer,
)


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = data.pop("_user_obj")
        log_audit(user, "login", "User", user.id, f"User {user.username} logged in", request=request)
        return Response(data, status=status.HTTP_200_OK)


class RegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        serializer = CustomerRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.save()
        return Response(data, status=status.HTTP_201_CREATED)


class CustomTokenRefreshView(TokenRefreshView):
    permission_classes = [AllowAny]


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user_data = UserSummarySerializer(request.user).data
        customer_profile = getattr(request.user, "customer_profile", None)
        delivery_profile = getattr(request.user, "delivery_profile", None)
        if customer_profile:
            user_data["customer_profile"] = CustomerProfileSerializer(customer_profile).data
        if delivery_profile:
            user_data["delivery_profile"] = DeliveryWorkerManagementSerializer(delivery_profile).data
        return Response(user_data)

    def patch(self, request):
        user = request.user
        full_name = request.data.get("full_name")
        email = request.data.get("email")
        phone_number = request.data.get("phone_number")

        if full_name is not None:
            user.full_name = full_name.strip()
        if email is not None:
            user.email = email.strip().lower() or None
        if phone_number is not None:
            user.phone_number = phone_number.strip() or None
        user.save()

        if hasattr(user, "customer_profile"):
            cp = user.customer_profile
            if full_name is not None:
                cp.full_name = user.full_name
            if email is not None:
                cp.email = user.email or ""
            if "alt_phone" in request.data:
                cp.alt_phone = request.data["alt_phone"]
            if "default_city" in request.data:
                cp.default_city = request.data["default_city"]
            cp.save()

        return Response(UserSummarySerializer(user).data)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        old_pw = request.data.get("old_password", "")
        new_pw = request.data.get("new_password", "")
        if not request.user.check_password(old_pw):
            return Response({"detail": "Current password is incorrect."}, status=status.HTTP_400_BAD_REQUEST)
        if len(new_pw) < 6:
            return Response({"detail": "New password must be at least 6 characters."}, status=status.HTTP_400_BAD_REQUEST)
        request.user.set_password(new_pw)
        request.user.save()
        log_audit(request.user, "change_password", "User", request.user.id, "Password updated", request=request)
        return Response({"detail": "Password updated successfully."})


class AddressViewSet(viewsets.ModelViewSet):
    serializer_class = AddressSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return Address.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        cp = getattr(self.request.user, "customer_profile", None)
        if serializer.validated_data.get("is_default"):
            Address.objects.filter(user=self.request.user).update(is_default=False)
        serializer.save(user=self.request.user, customer_profile=cp)

    def perform_update(self, serializer):
        if serializer.validated_data.get("is_default"):
            Address.objects.filter(user=self.request.user).exclude(pk=self.get_object().pk).update(is_default=False)
        serializer.save()


class AdminPermissionListView(generics.ListAPIView):
    serializer_class = PermissionSerializer
    permission_classes = [IsStaffMember, permission_required("roles.manage", "staff.manage")]
    queryset = Permission.objects.all()
    pagination_class = None


class AdminRoleViewSet(viewsets.ModelViewSet):
    serializer_class = RoleSerializer
    permission_classes = [IsStaffMember, permission_required("roles.manage")]
    queryset = Role.objects.prefetch_related("permissions").all()
    pagination_class = None

    def perform_update(self, serializer):
        role = serializer.save()
        log_audit(
            self.request.user,
            "update_role_permissions",
            "Role",
            role.id,
            f"Updated role {role.name}",
            request=self.request,
        )


class AdminStaffViewSet(viewsets.ModelViewSet):
    serializer_class = StaffManagementSerializer
    permission_classes = [IsStaffMember, permission_required("staff.manage")]
    queryset = StaffProfile.objects.select_related("user", "role").all()
    pagination_class = None

    def perform_create(self, serializer):
        staff = serializer.save()
        log_audit(
            self.request.user,
            "create_staff",
            "StaffProfile",
            staff.id,
            f"Created staff {staff.user.full_name} ({staff.role.name})",
            request=self.request,
        )

    def perform_update(self, serializer):
        staff = serializer.save()
        log_audit(
            self.request.user,
            "update_staff",
            "StaffProfile",
            staff.id,
            f"Updated staff {staff.user.full_name}",
            request=self.request,
        )


class AdminCustomerViewSet(viewsets.ModelViewSet):
    serializer_class = CustomerProfileSerializer
    permission_classes = [IsStaffMember, permission_required("customers.view", "customers.manage")]
    queryset = CustomerProfile.objects.prefetch_related("addresses", "notes", "orders").all()

    def get_queryset(self):
        qs = super().get_queryset()
        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(
                Q(full_name__icontains=search) | Q(phone_number__icontains=search) | Q(email__icontains=search)
            )
        blocked = self.request.query_params.get("is_blocked")
        if blocked in ("true", "false"):
            qs = qs.filter(is_blocked=(blocked == "true"))
        return qs

    @action(detail=True, methods=["post"], permission_classes=[IsStaffMember, permission_required("customers.manage")])
    def notes(self, request, pk=None):
        customer = self.get_object()
        serializer = CustomerNoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        note = serializer.save(customer_profile=customer, author=request.user)
        log_audit(
            request.user,
            "add_customer_note",
            "CustomerProfile",
            customer.id,
            f"Added note on {customer.full_name}",
            request=request,
        )
        return Response(CustomerNoteSerializer(note).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="toggle-block", permission_classes=[IsStaffMember, permission_required("customers.manage")])
    def toggle_block(self, request, pk=None):
        customer = self.get_object()
        customer.is_blocked = not customer.is_blocked
        customer.blocked_reason = request.data.get("reason", "") if customer.is_blocked else ""
        customer.save()
        if customer.user:
            customer.user.is_active = not customer.is_blocked
            customer.user.save()
        log_audit(
            request.user,
            "toggle_block_customer",
            "CustomerProfile",
            customer.id,
            f"{'Blocked' if customer.is_blocked else 'Unblocked'} customer {customer.full_name}",
            request=request,
        )
        return Response(CustomerProfileSerializer(customer).data)

    @action(detail=True, methods=["get"])
    def orders(self, request, pk=None):
        customer = self.get_object()
        from apps.orders.serializers import OrderDetailSerializer

        orders = customer.orders.prefetch_related("items", "status_history").all()
        return Response(OrderDetailSerializer(orders, many=True).data)


class AdminDeliveryWorkerViewSet(viewsets.ModelViewSet):
    serializer_class = DeliveryWorkerManagementSerializer
    permission_classes = [IsStaffMember, permission_required("delivery.manage", "orders.assign_delivery")]
    queryset = DeliveryProfile.objects.select_related("user", "role").all()
    pagination_class = None

    def perform_create(self, serializer):
        dp = serializer.save()
        log_audit(
            self.request.user,
            "create_delivery_worker",
            "DeliveryProfile",
            dp.id,
            f"Created delivery worker {dp.user.full_name}",
            request=self.request,
        )

    def perform_update(self, serializer):
        dp = serializer.save()
        log_audit(
            self.request.user,
            "update_delivery_worker",
            "DeliveryProfile",
            dp.id,
            f"Updated delivery worker {dp.user.full_name}",
            request=self.request,
        )


class AdminAuditLogView(generics.ListAPIView):
    serializer_class = AuditLogSerializer
    permission_classes = [IsSuperAdmin]
    queryset = AuditLog.objects.select_related("actor").all()
