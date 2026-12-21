from django.db import models


class StoreSettings(models.Model):
    store_name = models.CharField(max_length=150, default="Nesanet Studio")
    tagline = models.CharField(max_length=250, default="Modern Ethiopian silhouettes, crafted for the feed and the street.")
    logo = models.ImageField(upload_to="store/", null=True, blank=True)
    brand_primary_color = models.CharField(max_length=20, default="#141413")
    brand_accent_color = models.CharField(max_length=20, default="#C88D55")

    influencer_name = models.CharField(max_length=120, default="Nesanet Tadesse")
    influencer_handle = models.CharField(max_length=80, default="@nesanet.studio")
    influencer_bio = models.TextField(
        default="Addis Ababa creative director & style curator blending tailored minimalism with everyday wearable luxury."
    )
    influencer_image = models.ImageField(upload_to="store/", null=True, blank=True)

    store_description = models.TextField(
        default="Curated limited-drop apparel designed in Addis Ababa with nationwide and same-day city delivery."
    )
    store_phone = models.CharField(max_length=30, default="+251911000001")
    whatsapp_number = models.CharField(max_length=30, default="+251911000001")
    instagram_url = models.URLField(blank=True, default="https://instagram.com/nesanet.studio")
    tiktok_url = models.URLField(blank=True, default="https://tiktok.com/@nesanet.studio")
    telegram_url = models.URLField(blank=True, default="https://t.me/nesanet_studio")
    store_address = models.TextField(default="Bole Medhanialem, Harmony Building 3rd Floor, Addis Ababa")

    default_delivery_fee_etb = models.DecimalField(max_digits=10, decimal_places=2, default=150)
    free_delivery_threshold_etb = models.DecimalField(max_digits=10, decimal_places=2, default=5000)
    supported_delivery_areas = models.JSONField(default=list, blank=True)
    business_hours = models.CharField(max_length=150, default="Mon - Sat: 9:00 AM - 8:00 PM EAT")
    currency = models.CharField(max_length=10, default="ETB")

    payment_methods_config = models.JSONField(default=dict, blank=True)
    promo_banners = models.JSONField(default=list, blank=True)
    testimonials = models.JSONField(default=list, blank=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "Store Settings"

    @classmethod
    def get_solo(cls):
        obj = cls.objects.first()
        if not obj:
            obj = cls.objects.create(
                supported_delivery_areas=[
                    {"city": "Addis Ababa", "area": "Bole", "fee_etb": 150},
                    {"city": "Addis Ababa", "area": "Kazanchis", "fee_etb": 150},
                    {"city": "Addis Ababa", "area": "CMC / Ayat", "fee_etb": 200},
                    {"city": "Addis Ababa", "area": "Sarbet / Old Airport", "fee_etb": 150},
                    {"city": "Addis Ababa", "area": "Piassa / Arada", "fee_etb": 180},
                    {"city": "Addis Ababa", "area": "Gerji / Summit", "fee_etb": 180},
                    {"city": "Addis Ababa", "area": "Megenagna", "fee_etb": 150},
                ],
                payment_methods_config={
                    "cod": {"enabled": True, "label": "Cash on Delivery", "instructions": "Pay in cash upon delivery."},
                    "bank_transfer": {
                        "enabled": True,
                        "label": "Bank Transfer (Manual Verification)",
                        "banks": [
                            {"bank": "Commercial Bank of Ethiopia (CBE)", "account": "1000456789123", "name": "Nesanet Studio"},
                            {"bank": "Telebirr / Abyssinia Bank", "account": "0911000001", "name": "Nesanet Tadesse"},
                        ],
                    },
                },
                promo_banners=[
                    {
                        "id": "drop-01",
                        "eyebrow": "DROP 04 · AS SEEN ON TIKTOK & IG",
                        "title": "The Linen & Structure Edit",
                        "subtitle": "Small-batch tailoring and heavyweight essentials curated by Nesanet.",
                        "cta_text": "Shop Collection",
                        "cta_href": "/shop?featured=true",
                        "active": True,
                    }
                ],
                testimonials=[
                    {
                        "id": "t1",
                        "name": "Rahel M.",
                        "handle": "@rahel_addis",
                        "area": "Bole, Addis Ababa",
                        "quote": "Saw Nesanet wearing the tailored linen set on TikTok—ordered in 2 minutes and got a confirmation call the same hour!",
                    },
                    {
                        "id": "t2",
                        "name": "Dawit K.",
                        "handle": "@dawit.k",
                        "area": "Kazanchis, Addis Ababa",
                        "quote": "The heavyweight hoodie fabric feels genuinely luxury. Same-day courier arrived right on time.",
                    },
                    {
                        "id": "t3",
                        "name": "Selamawit G.",
                        "handle": "@selam.styles",
                        "area": "Sarbet, Addis Ababa",
                        "quote": "Love how clear the live order tracking is from confirmation all the way to the rider's arrival.",
                    },
                ],
            )
        return obj

    def __str__(self):
        return self.store_name
