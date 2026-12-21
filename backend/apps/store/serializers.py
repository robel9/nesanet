from rest_framework import serializers
from apps.store.models import StoreSettings


class StoreSettingsSerializer(serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()
    influencer_image_url = serializers.SerializerMethodField()

    class Meta:
        model = StoreSettings
        fields = [
            "id",
            "store_name",
            "tagline",
            "logo",
            "logo_url",
            "brand_primary_color",
            "brand_accent_color",
            "influencer_name",
            "influencer_handle",
            "influencer_bio",
            "influencer_image",
            "influencer_image_url",
            "store_description",
            "store_phone",
            "whatsapp_number",
            "instagram_url",
            "tiktok_url",
            "telegram_url",
            "store_address",
            "default_delivery_fee_etb",
            "free_delivery_threshold_etb",
            "supported_delivery_areas",
            "business_hours",
            "currency",
            "payment_methods_config",
            "promo_banners",
            "testimonials",
            "updated_at",
        ]

    def get_logo_url(self, obj):
        if not obj.logo:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.logo.url) if request else obj.logo.url

    def get_influencer_image_url(self, obj):
        if not obj.influencer_image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.influencer_image.url) if request else obj.influencer_image.url
