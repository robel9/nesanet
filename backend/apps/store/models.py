from django.db import models


class StoreSettings(models.Model):
    store_name = models.CharField(max_length=150, default="NITSU SHAPEWEAR")
    tagline = models.CharField(max_length=250, default="Sculpting silhouettes & second-skin luxury shapewear, designed to celebrate every curve.")
    logo = models.ImageField(upload_to="store/", null=True, blank=True)
    brand_primary_color = models.CharField(max_length=20, default="#8D7B67")
    brand_accent_color = models.CharField(max_length=20, default="#A5907D")

    influencer_name = models.CharField(max_length=120, default="Nitsu")
    influencer_handle = models.CharField(max_length=80, default="@nitsu.shapewear")
    influencer_bio = models.TextField(
        default="Founder & creative director crafting seamless shapewear, breathable sculpting essentials, and tonal luxury apparel in Addis Ababa."
    )
    influencer_image = models.ImageField(upload_to="store/", null=True, blank=True)

    store_description = models.TextField(
        default="Curated sculpting shapewear and second-skin luxury essentials crafted for comfort, poise, and everyday confidence."
    )
    store_phone = models.CharField(max_length=30, default="+251911000001")
    whatsapp_number = models.CharField(max_length=30, default="+251911000001")
    instagram_url = models.URLField(blank=True, default="https://instagram.com/nitsu.shapewear")
    tiktok_url = models.URLField(blank=True, default="https://tiktok.com/@nitsu.shapewear")
    telegram_url = models.URLField(blank=True, default="https://t.me/nitsu_shapewear")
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
                        "eyebrow": "SIGNATURE EDIT · NITSU SHAPEWEAR",
                        "title": "Second-Skin Sculpt & Poise",
                        "subtitle": "Seamless compression bodysuits, tonal shapewear, and tailored layers in five skin-inspired shades.",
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
