from django.db import transaction
from rest_framework import serializers

from apps.catalog.models import Category, Inventory, Product, ProductImage, ProductVariant


class CategorySerializer(serializers.ModelSerializer):
    product_count = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ["id", "name", "slug", "description", "image", "parent", "display_order", "is_active", "product_count"]

    def get_product_count(self, obj):
        return obj.products.filter(is_active=True, is_archived=False).count()


class ProductImageSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ProductImage
        fields = ["id", "image", "image_url", "alt_text", "is_primary", "display_order"]

    def get_image_url(self, obj):
        request = self.context.get("request")
        if obj.image:
            if request:
                return request.build_absolute_uri(obj.image.url)
            return obj.image.url
        return ""


class InventorySerializer(serializers.ModelSerializer):
    available_quantity = serializers.IntegerField(read_only=True)
    is_low_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = Inventory
        fields = ["quantity_on_hand", "reserved_quantity", "available_quantity", "low_stock_threshold", "is_low_stock", "updated_at"]


class ProductVariantSerializer(serializers.ModelSerializer):
    available_quantity = serializers.SerializerMethodField()
    quantity_on_hand = serializers.SerializerMethodField()
    reserved_quantity = serializers.SerializerMethodField()
    low_stock_threshold = serializers.SerializerMethodField()
    is_in_stock = serializers.SerializerMethodField()
    unit_price_etb = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "size",
            "color",
            "color_hex",
            "variant_sku",
            "price_override_etb",
            "unit_price_etb",
            "is_active",
            "quantity_on_hand",
            "reserved_quantity",
            "available_quantity",
            "low_stock_threshold",
            "is_in_stock",
        ]

    def get_available_quantity(self, obj):
        return obj.inventory.available_quantity if hasattr(obj, "inventory") else 0

    def get_quantity_on_hand(self, obj):
        return obj.inventory.quantity_on_hand if hasattr(obj, "inventory") else 0

    def get_reserved_quantity(self, obj):
        return obj.inventory.reserved_quantity if hasattr(obj, "inventory") else 0

    def get_low_stock_threshold(self, obj):
        return obj.inventory.low_stock_threshold if hasattr(obj, "inventory") else 5

    def get_is_in_stock(self, obj):
        return obj.is_active and hasattr(obj, "inventory") and obj.inventory.available_quantity > 0


class ProductListSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    category_slug = serializers.CharField(source="category.slug", read_only=True)
    primary_image = serializers.SerializerMethodField()
    images = ProductImageSerializer(many=True, read_only=True)
    effective_price_etb = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    total_available_stock = serializers.SerializerMethodField()
    available_sizes = serializers.SerializerMethodField()
    available_colors = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "slug",
            "sku",
            "category",
            "category_name",
            "category_slug",
            "short_description",
            "price_etb",
            "discount_price_etb",
            "effective_price_etb",
            "is_featured",
            "is_new_arrival",
            "is_trending",
            "is_best_seller",
            "is_active",
            "is_archived",
            "popularity_score",
            "primary_image",
            "images",
            "total_available_stock",
            "available_sizes",
            "available_colors",
            "created_at",
        ]

    def get_primary_image(self, obj):
        img = obj.images.filter(is_primary=True).first() or obj.images.first()
        if not img:
            return None
        return ProductImageSerializer(img, context=self.context).data["image_url"]

    def get_total_available_stock(self, obj):
        return sum(
            v.inventory.available_quantity
            for v in obj.variants.all()
            if v.is_active and hasattr(v, "inventory")
        )

    def get_available_sizes(self, obj):
        sizes = []
        for v in obj.variants.all():
            if v.is_active and v.size not in sizes:
                sizes.append(v.size)
        return sizes

    def get_available_colors(self, obj):
        colors = {}
        for v in obj.variants.all():
            if v.is_active and v.color not in colors:
                colors[v.color] = v.color_hex
        return [{"color": k, "color_hex": val} for k, val in colors.items()]


class ProductDetailSerializer(ProductListSerializer):
    variants = ProductVariantSerializer(many=True, read_only=True)

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + ["description", "variants", "updated_at"]


class ProductVariantWriteSerializer(serializers.Serializer):
    id = serializers.IntegerField(required=False)
    size = serializers.CharField(max_length=30)
    color = serializers.CharField(max_length=50)
    color_hex = serializers.CharField(max_length=16, default="#111111")
    variant_sku = serializers.CharField(max_length=100, required=False, allow_blank=True)
    price_override_etb = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, allow_null=True)
    quantity_on_hand = serializers.IntegerField(min_value=0, default=0)
    low_stock_threshold = serializers.IntegerField(min_value=0, default=5)
    is_active = serializers.BooleanField(default=True)


class AdminProductWriteSerializer(serializers.ModelSerializer):
    variants = ProductVariantWriteSerializer(many=True, required=False)

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "slug",
            "sku",
            "category",
            "description",
            "short_description",
            "price_etb",
            "discount_price_etb",
            "is_featured",
            "is_new_arrival",
            "is_trending",
            "is_best_seller",
            "is_active",
            "is_archived",
            "variants",
        ]
        extra_kwargs = {"slug": {"required": False}}

    def validate(self, attrs):
        price = attrs.get("price_etb", getattr(self.instance, "price_etb", None))
        discount = attrs.get("discount_price_etb", getattr(self.instance, "discount_price_etb", None))
        if discount is not None and price is not None and discount >= price:
            raise serializers.ValidationError({"discount_price_etb": "Discount price must be less than regular price."})
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        variants_data = validated_data.pop("variants", [])
        product = Product.objects.create(**validated_data)
        for idx, vdata in enumerate(variants_data):
            qty = vdata.pop("quantity_on_hand", 0)
            threshold = vdata.pop("low_stock_threshold", 5)
            vdata.pop("id", None)
            if not vdata.get("variant_sku"):
                vdata["variant_sku"] = f"{product.sku}-{vdata['size']}-{vdata['color']}".upper().replace(" ", "")
            variant = ProductVariant.objects.create(product=product, **vdata)
            Inventory.objects.create(variant=variant, quantity_on_hand=qty, low_stock_threshold=threshold)
        return product

    @transaction.atomic
    def update(self, instance, validated_data):
        variants_data = validated_data.pop("variants", None)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()

        if variants_data is not None:
            for vdata in variants_data:
                vid = vdata.pop("id", None)
                qty = vdata.pop("quantity_on_hand", None)
                threshold = vdata.pop("low_stock_threshold", None)
                if vid:
                    variant = ProductVariant.objects.filter(id=vid, product=instance).first()
                    if variant:
                        for k, val in vdata.items():
                            setattr(variant, k, val)
                        variant.save()
                        inv, _ = Inventory.objects.get_or_create(variant=variant)
                        if qty is not None:
                            inv.quantity_on_hand = qty
                        if threshold is not None:
                            inv.low_stock_threshold = threshold
                        inv.save()
                else:
                    if not vdata.get("variant_sku"):
                        vdata["variant_sku"] = f"{instance.sku}-{vdata['size']}-{vdata['color']}".upper().replace(" ", "")
                    variant, created = ProductVariant.objects.update_or_create(
                        product=instance,
                        size=vdata["size"],
                        color=vdata["color"],
                        defaults=vdata,
                    )
                    inv, _ = Inventory.objects.get_or_create(variant=variant)
                    if qty is not None:
                        inv.quantity_on_hand = qty
                    if threshold is not None:
                        inv.low_stock_threshold = threshold
                    inv.save()
        return instance
