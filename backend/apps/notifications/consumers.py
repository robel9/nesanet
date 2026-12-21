import json
from channels.generic.websocket import AsyncWebsocketConsumer


class NotificationConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        user = self.scope.get("user")
        if not user or not user.is_authenticated:
            await self.close(code=4001)
            return

        self.user_group = f"user_{user.id}"
        await self.channel_layer.group_add(self.user_group, self.channel_name)

        self.staff_group = None
        if getattr(user, "user_type", None) == "staff" or getattr(user, "is_superuser", False):
            self.staff_group = "staff_orders"
            await self.channel_layer.group_add(self.staff_group, self.channel_name)

        await self.accept()
        await self.send(text_data=json.dumps({"event": "connected", "user_id": user.id}))

    async def disconnect(self, close_code):
        if hasattr(self, "user_group"):
            await self.channel_layer.group_discard(self.user_group, self.channel_name)
        if getattr(self, "staff_group", None):
            await self.channel_layer.group_discard(self.staff_group, self.channel_name)

    async def notification_message(self, event):
        await self.send(text_data=json.dumps(event["payload"]))


class OrderTrackingConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.order_number = self.scope["url_route"]["kwargs"]["order_number"]
        self.order_group = f"order_{self.order_number}"
        await self.channel_layer.group_add(self.order_group, self.channel_name)
        await self.accept()
        await self.send(text_data=json.dumps({"event": "tracking_connected", "order_number": self.order_number}))

    async def disconnect(self, close_code):
        if hasattr(self, "order_group"):
            await self.channel_layer.group_discard(self.order_group, self.channel_name)

    async def notification_message(self, event):
        await self.send(text_data=json.dumps(event["payload"]))
