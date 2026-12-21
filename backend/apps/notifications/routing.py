from django.urls import re_path
from apps.notifications import consumers

websocket_urlpatterns = [
    re_path(r"^ws/notifications/$", consumers.NotificationConsumer.as_asgi()),
    re_path(r"^ws/orders/(?P<order_number>[A-Za-z0-9\-]+)/$", consumers.OrderTrackingConsumer.as_asgi()),
]
