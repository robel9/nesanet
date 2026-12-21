from django.contrib.auth import get_user_model
from django.contrib.auth.backends import ModelBackend
from django.db.models import Q

User = get_user_model()


class MultiFieldAuthBackend(ModelBackend):
    """Allow authentication via username, phone_number, or email."""

    def authenticate(self, request, username=None, password=None, **kwargs):
        identifier = username or kwargs.get("identifier") or kwargs.get("phone_number")
        if not identifier or not password:
            return None
        identifier = str(identifier).strip()
        user = User.objects.filter(
            Q(username__iexact=identifier) | Q(phone_number=identifier) | Q(email__iexact=identifier)
        ).first()
        if user and user.check_password(password) and self.user_can_authenticate(user):
            return user
        return None
