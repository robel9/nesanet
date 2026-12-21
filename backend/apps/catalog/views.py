from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.accounts.permissions import IsStaffMember, log_audit, permission_required
from apps.catalog.models import Category, Inventory, Product, ProductImage, ProductVariant
from apps.catalog.serializers import (
    AdminProductWriteSerializer,
    CategorySerializer,
    ProductDetailSerializer,
    ProductImageSerializer,
    ProductListSerializer,
    ProductVariantSerializer,
    ProductVariantWriteSerializer,
)


class PublicCategoryListView(generics.ListAPIView):
    serializer_class = CategorySerializer
    permission_classes = [AllowAny]
    pagination_class = None

    def get_queryset(self):
        return Category.objects.filter(is_active=True)


class PublicCategoryDetailView(generics.RetrieveAPIView):
    serializer_class = CategorySerializer
    permission_classes = [AllowAny]
    lookup_field = "slug"

    def get_queryset(self):
        return Category.objects.filter(is_active=True)


class PublicProductListView(generics.ListAPIView):
    serializer_class = ProductListSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = (
            Product.objects.filter(is_active=True, is_archived=False)
            .select_related("category")
            .prefetch_related("images", "variants__inventory")
        )
        params = self.request.query_params

        search = params.get("search")
        if search:
            qs = qs.filter(
                Q(name__icontains=search)
                | Q(sku__icontains=search)
                | Q(description__icontains=search)
                | Q(short_description__icontains=search)
            )

        category = params.get("category")
        if category:
            qs = qs.filter(Q(category__slug=category) | Q(category__id=category) if category.isdigit() else Q(category__slug=category))

        min_price = params.get("min_price")
        if min_price:
            qs = qs.filter(price_etb__gte=min_price)

        max_price = params.get("max_price")
        if max_price:
            qs = qs.filter(price_etb__lte=max_price)

        size = params.get("size")
        if size:
            qs = qs.filter(variants__size__iexact=size, variants__is_active=True)

        color = params.get("color")
        if color:
            qs = qs.filter(variants__color__iexact=color, variants__is_active=True)

        for flag in ("featured", "new_arrival", "trending", "best_seller"):
            val = params.get(flag)
            if val in ("true", "1"):
                qs = qs.filter(**{f"is_{flag}": True})

        qs = qs.distinct()

        sort = params.get("sort", "newest")
        if sort == "price_asc":
            qs = qs.order_by("price_etb", "-created_at")
        elif sort == "price_desc":
            qs = qs.order_by("-price_etb", "-created_at")
        elif sort == "popularity":
            qs = qs.order_by("-popularity_score", "-created_at")
        else:
            qs = qs.order_by("-created_at")
        return qs


class PublicProductDetailView(generics.RetrieveAPIView):
    serializer_class = ProductDetailSerializer
    permission_classes = [AllowAny]
    lookup_field = "slug"

    def get_queryset(self):
        return (
            Product.objects.filter(is_active=True, is_archived=False)
            .select_related("category")
            .prefetch_related("images", "variants__inventory")
        )


class AdminCategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [IsStaffMember, permission_required("products.view", "products.manage")]
    queryset = Category.objects.all()
    pagination_class = None
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [IsStaffMember(), permission_required("products.manage")()]
        return super().get_permissions()


class AdminProductViewSet(viewsets.ModelViewSet):
    permission_classes = [IsStaffMember, permission_required("products.view", "products.manage")]
    queryset = Product.objects.select_related("category").prefetch_related("images", "variants__inventory").all()

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy", "upload_images", "delete_image", "manage_variants", "update_variant"):
            return [IsStaffMember(), permission_required("products.manage")()]
        return super().get_permissions()

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return AdminProductWriteSerializer
        if self.action == "retrieve":
            return ProductDetailSerializer
        return ProductListSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(sku__icontains=search))
        category = self.request.query_params.get("category")
        if category:
            qs = qs.filter(category_id=category) if category.isdigit() else qs.filter(category__slug=category)
        archived = self.request.query_params.get("is_archived")
        if archived in ("true", "false"):
            qs = qs.filter(is_archived=(archived == "true"))
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = serializer.save()
        log_audit(request.user, "create_product", "Product", product.id, f"Created product {product.name}", request=request)
        return Response(ProductDetailSerializer(product, context={"request": request}).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        product = serializer.save()
        log_audit(request.user, "update_product", "Product", product.id, f"Updated product {product.name}", request=request)
        return Response(ProductDetailSerializer(product, context={"request": request}).data)

    def destroy(self, request, *args, **kwargs):
        product = self.get_object()
        product.is_archived = True
        product.is_active = False
        product.save()
        log_audit(request.user, "archive_product", "Product", product.id, f"Archived product {product.name}", request=request)
        return Response({"detail": "Product archived."})

    @action(detail=True, methods=["post"], url_path="images", parser_classes=[MultiPartParser, FormParser])
    def upload_images(self, request, pk=None):
        product = self.get_object()
        files = request.FILES.getlist("images") or ([request.FILES["image"]] if "image" in request.FILES else [])
        if not files:
            return Response({"detail": "No image files provided."}, status=status.HTTP_400_BAD_REQUEST)

        allowed_types = {"image/jpeg", "image/png", "image/webp", "image/jpg"}
        created = []
        has_primary = product.images.filter(is_primary=True).exists()

        for idx, file_obj in enumerate(files):
            if getattr(file_obj, "content_type", "") not in allowed_types:
                return Response({"detail": f"Unsupported image format: {file_obj.name}"}, status=status.HTTP_400_BAD_REQUEST)
            is_primary = (request.data.get("is_primary") in ("true", "1", True) and idx == 0) or (not has_primary and idx == 0)
            if is_primary:
                product.images.update(is_primary=False)
                has_primary = True
            img = ProductImage.objects.create(
                product=product,
                image=file_obj,
                alt_text=request.data.get("alt_text", product.name),
                is_primary=is_primary,
                display_order=product.images.count() + idx,
            )
            created.append(ProductImageSerializer(img, context={"request": request}).data)

        return Response(created, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["delete"], url_path="images/(?P<image_id>[^/.]+)")
    def delete_image(self, request, pk=None, image_id=None):
        product = self.get_object()
        img = get_object_or_404(ProductImage, id=image_id, product=product)
        img.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"], url_path="variants")
    def manage_variants(self, request, pk=None):
        product = self.get_object()
        serializer = ProductVariantWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vdata = serializer.validated_data
        qty = vdata.pop("quantity_on_hand", 0)
        threshold = vdata.pop("low_stock_threshold", 5)
        vdata.pop("id", None)
        if not vdata.get("variant_sku"):
            vdata["variant_sku"] = f"{product.sku}-{vdata['size']}-{vdata['color']}".upper().replace(" ", "")
        variant, _ = ProductVariant.objects.update_or_create(
            product=product,
            size=vdata["size"],
            color=vdata["color"],
            defaults=vdata,
        )
        inv, _ = Inventory.objects.get_or_create(variant=variant)
        inv.quantity_on_hand = qty
        inv.low_stock_threshold = threshold
        inv.save()
        return Response(ProductVariantSerializer(variant).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["patch", "delete"], url_path="variants/(?P<variant_id>[^/.]+)")
    def update_variant(self, request, pk=None, variant_id=None):
        product = self.get_object()
        variant = get_object_or_404(ProductVariant, id=variant_id, product=product)
        if request.method == "DELETE":
            variant.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)

        for field in ("size", "color", "color_hex", "variant_sku", "price_override_etb", "is_active"):
            if field in request.data:
                setattr(variant, field, request.data[field])
        variant.save()
        inv, _ = Inventory.objects.get_or_create(variant=variant)
        if "quantity_on_hand" in request.data:
            inv.quantity_on_hand = max(0, int(request.data["quantity_on_hand"]))
        if "low_stock_threshold" in request.data:
            inv.low_stock_threshold = max(0, int(request.data["low_stock_threshold"]))
        inv.save()
        return Response(ProductVariantSerializer(variant).data)
