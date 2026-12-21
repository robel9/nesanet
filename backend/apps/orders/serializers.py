from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from apps.accounts.models import CustomerProfile
from apps.catalog.models import Inventory, ProductVariant
from apps.delivery.models import DeliveryAssignment
from apps.notifications.services import notify_new_order
from apps.orders.models import Cart, CartItem, Order, OrderItem, OrderStatusHistory, Payment
from apps.store.models import StoreSettings


class CartItemSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(source="product.id", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_slug = serializers.CharField(source="product.slug", read_only=True)
    size = serializers.CharField(source="variant.size", read_only=True)
    color = serializers.CharField(source="variant.color", read_only=True)
    color_hex = serializers.CharField(source="variant.color_hex", read_only=True)
    variant_sku = serializers.CharField(source="variant.variant_sku", read_only=True)
    unit_price_etb = serializers.DecimalField(source="variant.unit_price_etb", max_digits=12, decimal_places=2, read_only=True)
    subtotal_etb = serializers.SerializerMethodField()
    available_quantity = serializers.SerializerMethodField()
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = [
            "id",
            "product_id",
            "product_name",
            "product_slug",
            "variant",
            "size",
            "color",
            "color_hex",
            "variant_sku",
            "quantity",
            "unit_price_etb",
            "subtotal_etb",
            "available_quantity",
            "image_url",
        ]

    def get_subtotal_etb(self, obj):
        return str(obj.variant.unit_price_etb * obj.quantity)

    def get_available_quantity(self, obj):
        return obj.variant.inventory.available_quantity if hasattr(obj.variant, "inventory") else 0

    def get_image_url(self, obj):
        img = obj.product.images.filter(is_primary=True).first() or obj.product.images.first()
        if not img or not img.image:
            return ""
        request = self.context.get("request")
        return request.build_absolute_uri(img.image.url) if request else img.image.url


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    subtotal_etb = serializers.SerializerMethodField()
    total_items = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = ["id", "session_key", "items", "subtotal_etb", "total_items", "updated_at"]

    def get_subtotal_etb(self, obj):
        total = sum(item.variant.unit_price_etb * item.quantity for item in obj.items.all())
        return str(total)

    def get_total_items(self, obj):
        return sum(item.quantity for item in obj.items.all())


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product",
            "variant",
            "product_name",
            "product_sku",
            "size",
            "color",
            "unit_price_etb",
            "quantity",
            "subtotal_etb",
            "image_url",
        ]


class OrderStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(source="changed_by.full_name", read_only=True)

    class Meta:
        model = OrderStatusHistory
        fields = ["id", "from_status", "to_status", "changed_by", "changed_by_name", "note", "created_at"]


class PaymentSerializer(serializers.ModelSerializer):
    verified_by_name = serializers.CharField(source="verified_by.full_name", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id",
            "method",
            "status",
            "amount_etb",
            "reference_number",
            "bank_name",
            "receipt_image",
            "verified_by",
            "verified_by_name",
            "verified_at",
            "notes",
            "created_at",
        ]


class DeliveryAssignmentSummarySerializer(serializers.ModelSerializer):
    delivery_worker_name = serializers.CharField(source="delivery_worker.full_name", read_only=True)
    delivery_worker_phone = serializers.CharField(source="delivery_worker.phone_number", read_only=True)

    class Meta:
        model = DeliveryAssignment
        fields = [
            "id",
            "delivery_worker",
            "delivery_worker_name",
            "delivery_worker_phone",
            "status",
            "assigned_at",
            "accepted_at",
            "started_at",
            "delivered_at",
            "failed_at",
            "failure_reason",
            "failure_notes",
            "recipient_name",
            "customer_confirmation_note",
            "issue_reported",
            "issue_notes",
        ]


class OrderListSerializer(serializers.ModelSerializer):
    items_count = serializers.SerializerMethodField()
    items_summary = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    assigned_worker_name = serializers.CharField(source="assigned_worker.full_name", read_only=True)
    assigned_delivery_worker_name = serializers.CharField(source="assigned_delivery_worker.full_name", read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer_name",
            "customer_phone",
            "city",
            "sub_city",
            "status",
            "status_display",
            "payment_method",
            "payment_status",
            "subtotal_etb",
            "delivery_fee_etb",
            "discount_etb",
            "total_etb",
            "items_count",
            "items_summary",
            "assigned_worker",
            "assigned_worker_name",
            "assigned_delivery_worker",
            "assigned_delivery_worker_name",
            "cancellation_requested",
            "source_channel",
            "created_at",
            "updated_at",
        ]

    def get_items_count(self, obj):
        return sum(i.quantity for i in obj.items.all())

    def get_items_summary(self, obj):
        items = list(obj.items.all()[:2])
        summary = ", ".join(f"{i.quantity}x {i.product_name} ({i.size})" for i in items)
        extra = obj.items.count() - len(items)
        if extra > 0:
            summary += f" +{extra} more"
        return summary


class OrderDetailSerializer(OrderListSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    status_history = OrderStatusHistorySerializer(many=True, read_only=True)
    payments = PaymentSerializer(many=True, read_only=True)
    delivery_assignment = DeliveryAssignmentSummarySerializer(read_only=True)

    class Meta(OrderListSerializer.Meta):
        fields = OrderListSerializer.Meta.fields + [
            "customer",
            "customer_profile",
            "customer_alt_phone",
            "specific_address",
            "location_instructions",
            "order_notes",
            "confirmed_by",
            "confirmed_at",
            "rejection_reason",
            "internal_notes",
            "cancellation_reason",
            "items",
            "status_history",
            "payments",
            "delivery_assignment",
        ]


class OrderCreateItemInputSerializer(serializers.Serializer):
    variant_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, max_value=50)


class OrderCreateSerializer(serializers.Serializer):
    customer_name = serializers.CharField(max_length=150)
    customer_phone = serializers.CharField(max_length=30)
    customer_alt_phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    city = serializers.CharField(max_length=100, default="Addis Ababa")
    sub_city = serializers.CharField(max_length=100)
    specific_address = serializers.CharField()
    location_instructions = serializers.CharField(required=False, allow_blank=True)
    order_notes = serializers.CharField(required=False, allow_blank=True)
    payment_method = serializers.ChoiceField(choices=Order.PAYMENT_METHOD_CHOICES, default=Order.PAYMENT_COD)
    bank_name = serializers.CharField(max_length=120, required=False, allow_blank=True)
    payment_reference = serializers.CharField(max_length=120, required=False, allow_blank=True)
    source_channel = serializers.CharField(max_length=50, required=False, allow_blank=True, default="direct")
    cart_session = serializers.CharField(max_length=100, required=False, allow_blank=True)
    items = OrderCreateItemInputSerializer(many=True, required=False)

    @transaction.atomic
    def create(self, validated_data):
        request = self.context.get("request")
        user = request.user if (request and request.user.is_authenticated) else None
        cart_session = validated_data.pop("cart_session", "") or (
            request.headers.get("X-Cart-Session", "") if request else ""
        )
        items_input = validated_data.pop("items", None)

        cart = None
        if not items_input:
            if user:
                cart = Cart.objects.filter(user=user).prefetch_related("items__variant").first()
            if not cart and cart_session:
                cart = Cart.objects.filter(session_key=cart_session).prefetch_related("items__variant").first()
            if not cart or not cart.items.exists():
                raise serializers.ValidationError({"items": "Your cart is empty."})
            items_input = [{"variant_id": ci.variant_id, "quantity": ci.quantity} for ci in cart.items.all()]

        phone = validated_data["customer_phone"].strip()
        customer_profile = CustomerProfile.objects.filter(phone_number=phone).first()
        if customer_profile and customer_profile.is_blocked:
            raise serializers.ValidationError(
                {"detail": "Your account has been restricted from placing orders. Please contact store support."}
            )
        if not customer_profile:
            customer_profile = CustomerProfile.objects.create(
                user=user if (user and user.user_type == "customer") else None,
                full_name=validated_data["customer_name"].strip(),
                phone_number=phone,
                alt_phone=validated_data.get("customer_alt_phone", ""),
                default_city=validated_data.get("city", "Addis Ababa"),
            )
        elif user and user.user_type == "customer" and not customer_profile.user:
            customer_profile.user = user
            customer_profile.save()

        # Lock inventory rows deterministically to prevent deadlocks and overselling
        variant_ids = sorted({item["variant_id"] for item in items_input})
        inventories = {
            inv.variant_id: inv
            for inv in Inventory.objects.select_for_update()
            .select_related("variant__product")
            .filter(variant_id__in=variant_ids)
            .order_by("variant_id")
        }

        order_items_to_create = []
        subtotal = Decimal("0.00")

        for item in items_input:
            vid = item["variant_id"]
            qty = item["quantity"]
            inv = inventories.get(vid)
            if not inv:
                raise serializers.ValidationError({"items": f"Product variant {vid} is unavailable."})
            variant = inv.variant
            product = variant.product
            if not product.is_active or product.is_archived or not variant.is_active:
                raise serializers.ValidationError({"items": f"{product.name} ({variant.size}/{variant.color}) is no longer active."})
            if inv.available_quantity < qty:
                raise serializers.ValidationError(
                    {
                        "items": f"Insufficient stock for {product.name} ({variant.size}/{variant.color}). Only {inv.available_quantity} left."
                    }
                )

            inv.reserved_quantity += qty
            inv.save(update_fields=["reserved_quantity", "updated_at"])

            product.popularity_score += qty
            product.save(update_fields=["popularity_score"])

            unit_price = variant.unit_price_etb
            line_subtotal = unit_price * qty
            subtotal += line_subtotal

            primary_img = product.images.filter(is_primary=True).first() or product.images.first()
            img_url = ""
            if primary_img and primary_img.image:
                img_url = request.build_absolute_uri(primary_img.image.url) if request else primary_img.image.url

            order_items_to_create.append(
                OrderItem(
                    product=product,
                    variant=variant,
                    product_name=product.name,
                    product_sku=variant.variant_sku,
                    size=variant.size,
                    color=variant.color,
                    unit_price_etb=unit_price,
                    quantity=qty,
                    subtotal_etb=line_subtotal,
                    image_url=img_url,
                )
            )

        store_settings = StoreSettings.get_solo()
        delivery_fee = Decimal(str(store_settings.default_delivery_fee_etb))
        sub_city_lower = validated_data["sub_city"].strip().lower()
        for area_cfg in store_settings.supported_delivery_areas or []:
            area_name = str(area_cfg.get("area", "")).lower()
            if area_name and (area_name in sub_city_lower or sub_city_lower in area_name):
                delivery_fee = Decimal(str(area_cfg.get("fee_etb", delivery_fee)))
                break

        if store_settings.free_delivery_threshold_etb and subtotal >= Decimal(str(store_settings.free_delivery_threshold_etb)):
            delivery_fee = Decimal("0.00")

        discount = Decimal("0.00")
        total = subtotal + delivery_fee - discount

        bank_name = validated_data.pop("bank_name", "")
        payment_reference = validated_data.pop("payment_reference", "")

        payment_method = validated_data["payment_method"]
        payment_status = (
            Order.PAYMENT_STATUS_AWAITING_VERIFICATION
            if payment_method == Order.PAYMENT_BANK_TRANSFER
            else Order.PAYMENT_STATUS_PENDING
        )

        order = Order.objects.create(
            order_number=Order.generate_order_number(),
            customer=user if (user and user.user_type == "customer") else customer_profile.user,
            customer_profile=customer_profile,
            customer_name=validated_data["customer_name"].strip(),
            customer_phone=phone,
            customer_alt_phone=validated_data.get("customer_alt_phone", ""),
            city=validated_data.get("city", "Addis Ababa"),
            sub_city=validated_data["sub_city"].strip(),
            specific_address=validated_data["specific_address"].strip(),
            location_instructions=validated_data.get("location_instructions", ""),
            order_notes=validated_data.get("order_notes", ""),
            status=Order.STATUS_PLACED,
            payment_method=payment_method,
            payment_status=payment_status,
            subtotal_etb=subtotal,
            delivery_fee_etb=delivery_fee,
            discount_etb=discount,
            total_etb=total,
            source_channel=validated_data.get("source_channel") or "direct",
        )

        for oi in order_items_to_create:
            oi.order = order
        OrderItem.objects.bulk_create(order_items_to_create)

        Payment.objects.create(
            order=order,
            method=payment_method,
            status=payment_status,
            amount_etb=total,
            bank_name=bank_name,
            reference_number=payment_reference,
        )

        OrderStatusHistory.objects.create(
            order=order,
            from_status="",
            to_status=Order.STATUS_PLACED,
            changed_by=user,
            note="Order placed by customer.",
        )

        customer_profile.total_orders_cached += 1
        customer_profile.total_spent_cached += total
        customer_profile.save(update_fields=["total_orders_cached", "total_spent_cached", "updated_at"])

        if cart:
            cart.items.all().delete()

        transaction.on_commit(lambda: notify_new_order(order))
        return order
