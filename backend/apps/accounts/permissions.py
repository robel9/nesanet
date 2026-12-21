from rest_framework.permissions import BasePermission
from apps.accounts.models import AuditLog, Role, User


def get_client_ip(request):
    if not request:
        return None
    xff = request.META.get("HTTP_X_FORWARDED_FOR")
    if xff:
        return xff.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def log_audit(actor, action: str, target_model: str, target_id="", description: str = "", metadata=None, request=None):
    AuditLog.objects.create(
        actor=actor if (actor and getattr(actor, "is_authenticated", False)) else None,
        action=action,
        target_model=target_model,
        target_id=str(target_id),
        description=description,
        metadata=metadata or {},
        ip_address=get_client_ip(request),
    )


class IsStaffMember(BasePermission):
    """Allow only authenticated active staff users (never customers or delivery-only workers)."""

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and (user.is_superuser or user.user_type == User.USER_TYPE_STAFF)
        )


class IsDeliveryWorker(BasePermission):
    """Allow only authenticated active delivery workers."""

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.user_type == User.USER_TYPE_DELIVERY
            and hasattr(user, "delivery_profile")
            and user.delivery_profile.is_active
        )


class IsSuperAdmin(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated and user.is_active):
            return False
        if user.is_superuser:
            return True
        role = user.get_role()
        return bool(role and role.slug == Role.SUPER_ADMIN)


def permission_required(*codenames: str):
    """Factory returning a DRF permission class enforcing any/all listed permission codenames."""

    class _PermissionClass(BasePermission):
        def has_permission(self, request, view):
            user = request.user
            if not (user and user.is_authenticated and user.is_active):
                return False
            if user.is_superuser:
                return True
            return any(user.has_perm_code(code) for code in codenames)

    return _PermissionClass
