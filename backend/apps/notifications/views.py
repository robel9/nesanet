from django.conf import settings
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.notifications.models import Notification
from apps.notifications.serializers import NotificationSerializer


class NotificationListView(generics.ListAPIView):
    serializer_class = NotificationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = Notification.objects.filter(recipient=self.request.user, channel=Notification.CHANNEL_IN_APP).select_related("related_order")
        category = self.request.query_params.get("category")
        if category:
            qs = qs.filter(category=category)
        unread = self.request.query_params.get("unread")
        if unread in ("true", "1"):
            qs = qs.filter(is_read=False)
        return qs

    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        unread_count = Notification.objects.filter(
            recipient=request.user, channel=Notification.CHANNEL_IN_APP, is_read=False
        ).count()
        response.data["unread_count"] = unread_count
        response.data["channel_integrations"] = {
            "sms_configured": bool(getattr(settings, "SMS_PROVIDER", "") and getattr(settings, "SMS_API_KEY", "")),
            "telegram_configured": bool(getattr(settings, "TELEGRAM_BOT_TOKEN", "")),
            "whatsapp_configured": bool(
                getattr(settings, "WHATSAPP_API_TOKEN", "") and getattr(settings, "WHATSAPP_PHONE_NUMBER_ID", "")
            ),
        }
        return response


class NotificationMarkReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        notif = get_object_or_404(Notification, pk=pk, recipient=request.user)
        if not notif.is_read:
            notif.is_read = True
            notif.read_at = timezone.now()
            notif.save(update_fields=["is_read", "read_at"])
        return Response(NotificationSerializer(notif).data)


class NotificationMarkAllReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        Notification.objects.filter(recipient=request.user, is_read=False).update(
            is_read=True, read_at=timezone.now()
        )
        return Response({"detail": "All notifications marked as read."}, status=status.HTTP_200_OK)
