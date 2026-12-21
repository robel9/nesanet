import logging
import httpx
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.conf import settings
from django.db.models import Q

from apps.accounts.models import Role, User
from apps.notifications.models import Notification

logger = logging.getLogger(__name__)


def _push_ws_group(group_name: str, payload: dict):
    try:
        channel_layer = get_channel_layer()
        if channel_layer:
            async_to_sync(channel_layer.group_send)(
                group_name,
                {
                    "type": "notification.message",
                    "payload": payload,
                },
            )
    except Exception as exc:
        logger.warning("WebSocket push skipped for %s: %s", group_name, exc)


def _send_telegram(chat_id: str, text: str) -> str:
    token = getattr(settings, "TELEGRAM_BOT_TOKEN", "")
    if not token or not chat_id:
        return "not_configured"
    try:
        resp = httpx.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": chat_id, "text": text},
            timeout=5.0,
        )
        return "sent" if resp.status_code == 200 else f"failed_{resp.status_code}"
    except Exception as exc:
        logger.warning("Telegram dispatch failed: %s", exc)
        return "failed_network"


def _send_sms(phone: str, text: str) -> str:
    provider = getattr(settings, "SMS_PROVIDER", "")
    api_key = getattr(settings, "SMS_API_KEY", "")
    if not provider or not api_key or not phone:
        return "not_configured"
    # Provider integration point (e.g., AfroMessage / Twilio)
    if provider.lower() == "afromessage":
        try:
            resp = httpx.post(
                "https://api.afromessage.com/api/send",
                headers={"Authorization": f"Bearer {api_key}"},
                json={"to": phone, "message": text, "sender": settings.SMS_SENDER_ID},
                timeout=5.0,
            )
            return "sent" if resp.status_code in (200, 201) else f"failed_{resp.status_code}"
        except Exception as exc:
            logger.warning("SMS dispatch failed: %s", exc)
            return "failed_network"
    return "unsupported_provider"


def _send_whatsapp(phone: str, text: str) -> str:
    token = getattr(settings, "WHATSAPP_API_TOKEN", "")
    phone_id = getattr(settings, "WHATSAPP_PHONE_NUMBER_ID", "")
    if not token or not phone_id or not phone:
        return "not_configured"
    try:
        resp = httpx.post(
            f"https://graph.facebook.com/v19.0/{phone_id}/messages",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "messaging_product": "whatsapp",
                "to": phone,
                "type": "text",
                "text": {"body": text},
            },
            timeout=5.0,
        )
        return "sent" if resp.status_code in (200, 201) else f"failed_{resp.status_code}"
    except Exception as exc:
        logger.warning("WhatsApp dispatch failed: %s", exc)
        return "failed_network"


def notify_user(
    recipient: User,
    category: str,
    title: str,
    message: str,
    related_order=None,
    link_path: str = "",
    dispatch_external: bool = False,
):
    """Persist an in-app Notification, broadcast over WebSocket, and optionally dispatch configured external channels."""
    notif = Notification.objects.create(
        recipient=recipient,
        category=category,
        title=title,
        message=message,
        channel=Notification.CHANNEL_IN_APP,
        delivery_status="sent",
        related_order=related_order,
        link_path=link_path,
    )

    _push_ws_group(
        f"user_{recipient.id}",
        {
            "event": "notification",
            "notification": {
                "id": notif.id,
                "category": notif.category,
                "title": notif.title,
                "message": notif.message,
                "link_path": notif.link_path,
                "related_order_number": related_order.order_number if related_order else None,
                "is_read": notif.is_read,
                "created_at": notif.created_at.isoformat(),
            },
        },
    )

    if dispatch_external:
        staff_profile = getattr(recipient, "staff_profile", None)
        phone = (staff_profile.phone_number if staff_profile else "") or recipient.phone_number or ""
        tg_chat = staff_profile.telegram_chat_id if staff_profile else ""
        wa_phone = (staff_profile.whatsapp_number if staff_profile else "") or phone

        if getattr(settings, "SMS_PROVIDER", "") and getattr(settings, "SMS_API_KEY", "") and phone:
            sms_status = _send_sms(phone, f"{title}: {message}")
            Notification.objects.create(
                recipient=recipient,
                category=category,
                title=title,
                message=message,
                channel=Notification.CHANNEL_SMS,
                delivery_status=sms_status,
                related_order=related_order,
                link_path=link_path,
            )
        if getattr(settings, "TELEGRAM_BOT_TOKEN", "") and tg_chat:
            tg_status = _send_telegram(tg_chat, f"{title}\n{message}")
            Notification.objects.create(
                recipient=recipient,
                category=category,
                title=title,
                message=message,
                channel=Notification.CHANNEL_TELEGRAM,
                delivery_status=tg_status,
                related_order=related_order,
                link_path=link_path,
            )
        if getattr(settings, "WHATSAPP_API_TOKEN", "") and wa_phone:
            wa_status = _send_whatsapp(wa_phone, f"{title}: {message}")
            Notification.objects.create(
                recipient=recipient,
                category=category,
                title=title,
                message=message,
                channel=Notification.CHANNEL_WHATSAPP,
                delivery_status=wa_status,
                related_order=related_order,
                link_path=link_path,
            )

    return notif


def broadcast_order_update(order, extra: dict = None):
    payload = {
        "event": "order_status_updated",
        "order_number": order.order_number,
        "status": order.status,
        "updated_at": order.updated_at.isoformat(),
    }
    if extra:
        payload.update(extra)
    _push_ws_group(f"order_{order.order_number}", payload)
    _push_ws_group("staff_orders", payload)


def notify_new_order(order):
    """Notify influencer (Super Admin), Store Managers, Order Managers, and authorized Store Workers."""
    recipients = User.objects.filter(
        is_active=True,
        user_type=User.USER_TYPE_STAFF,
    ).filter(
        Q(is_superuser=True)
        | Q(
            staff_profile__role__slug__in=[
                Role.SUPER_ADMIN,
                Role.STORE_MANAGER,
                Role.ORDER_MANAGER,
                Role.STORE_WORKER,
            ]
        )
    ).distinct()

    title = f"New Order {order.order_number}"
    message = (
        f"{order.customer_name} ({order.customer_phone}) placed an order for "
        f"{order.total_etb} ETB in {order.sub_city}, {order.city}."
    )
    link_path = f"/admin/orders/{order.id}"

    for user in recipients:
        notify_user(
            recipient=user,
            category=Notification.CATEGORY_NEW_ORDER,
            title=title,
            message=message,
            related_order=order,
            link_path=link_path,
            dispatch_external=True,
        )
    broadcast_order_update(order, {"event": "new_order"})


def notify_delivery_assigned(order, delivery_worker: User):
    notify_user(
        recipient=delivery_worker,
        category=Notification.CATEGORY_DELIVERY_ASSIGNED,
        title=f"Delivery Assigned: {order.order_number}",
        message=f"Deliver to {order.customer_name} at {order.sub_city}, {order.city}. Amount: {order.total_etb} ETB ({order.payment_method}).",
        related_order=order,
        link_path=f"/delivery/assignments/{order.delivery_assignment.id}",
        dispatch_external=True,
    )
    broadcast_order_update(order, {"event": "delivery_assigned"})


def notify_order_status_change(order, old_status: str, new_status: str, note: str = ""):
    # Notify registered customer if attached
    if order.customer:
        notify_user(
            recipient=order.customer,
            category=Notification.CATEGORY_ORDER_STATUS,
            title=f"Order {order.order_number} Update",
            message=f"Your order status is now: {order.get_status_display()}." + (f" {note}" if note else ""),
            related_order=order,
            link_path=f"/account/orders/{order.id}",
        )

    # Notify relevant staff (Order/Store/Delivery managers)
    staff_recipients = User.objects.filter(
        is_active=True,
        user_type=User.USER_TYPE_STAFF,
        staff_profile__role__slug__in=[
            Role.SUPER_ADMIN,
            Role.STORE_MANAGER,
            Role.ORDER_MANAGER,
            Role.DELIVERY_MANAGER,
        ],
    ).distinct()
    for staff in staff_recipients:
        notify_user(
            recipient=staff,
            category=Notification.CATEGORY_DELIVERY_UPDATE
            if new_status in ("out_for_delivery", "delivered", "failed_delivery")
            else Notification.CATEGORY_ORDER_STATUS,
            title=f"Order {order.order_number}: {order.get_status_display()}",
            message=f"Status changed from {old_status} to {new_status}." + (f" Note: {note}" if note else ""),
            related_order=order,
            link_path=f"/admin/orders/{order.id}",
        )
    broadcast_order_update(order)
