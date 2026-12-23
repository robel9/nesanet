import os
from decimal import Decimal
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

from django.conf import settings
from django.core.files import File
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import (
    Address,
    CustomerProfile,
    DeliveryProfile,
    Permission,
    Role,
    StaffProfile,
    User,
)
from apps.catalog.models import Category, Inventory, Product, ProductImage, ProductVariant
from apps.delivery.models import DeliveryAssignment, DeliveryStatusHistory
from apps.notifications.models import Notification
from apps.orders.models import Order, OrderItem, OrderStatusHistory, Payment
from apps.store.models import StoreSettings


PERMISSIONS = [
    ("orders.view", "View orders", "Orders", "Can view assigned or incoming orders"),
    ("orders.view_all", "View all orders", "Orders", "Can view all store orders regardless of assignment"),
    ("orders.confirm", "Confirm orders", "Orders", "Can confirm customer orders after phone verification"),
    ("orders.reject", "Reject orders", "Orders", "Can reject or cancel orders with a reason"),
    ("orders.prepare", "Prepare packages", "Orders", "Can mark orders as preparing and ready for delivery"),
    ("orders.assign_worker", "Assign store workers", "Orders", "Can assign orders to store workers"),
    ("orders.assign_delivery", "Assign delivery personnel", "Orders", "Can assign confirmed orders to delivery workers"),
    ("products.view", "View products", "Catalog", "Can view products and stock levels"),
    ("products.manage", "Manage products & inventory", "Catalog", "Can create, edit, archive products and manage stock"),
    ("customers.view", "View customers", "Customers", "Can view customer profiles and order history"),
    ("customers.manage", "Manage customers", "Customers", "Can add notes and block/unblock customer accounts"),
    ("staff.manage", "Manage staff", "Staff", "Can create and edit staff accounts"),
    ("roles.manage", "Manage roles & permissions", "Staff", "Can modify role permissions"),
    ("delivery.view", "View deliveries", "Delivery", "Can monitor delivery assignments and worker metrics"),
    ("delivery.manage", "Manage delivery workers", "Delivery", "Can add/edit delivery workers and reassign deliveries"),
    ("delivery.execute", "Execute deliveries", "Delivery", "Can accept and complete assigned deliveries"),
    ("reports.view", "View & export reports", "Reports", "Can view analytics reports and export CSV"),
    ("settings.manage", "Manage store settings", "Settings", "Can update store branding, banners, and delivery fees"),
    ("notifications.view", "View notifications", "Notifications", "Can receive and view notifications"),
]

ROLE_DEFINITIONS = {
    Role.SUPER_ADMIN: {
        "name": "Super Admin",
        "description": "Full system access including store settings, financial reports, and role permissions.",
        "perms": [p[0] for p in PERMISSIONS],
    },
    Role.STORE_MANAGER: {
        "name": "Store Manager",
        "description": "Manages products, inventory, orders, customers, and store workers.",
        "perms": [
            "orders.view", "orders.view_all", "orders.confirm", "orders.reject", "orders.prepare",
            "orders.assign_worker", "orders.assign_delivery", "products.view", "products.manage",
            "customers.view", "customers.manage", "staff.manage", "delivery.view", "reports.view", "notifications.view",
        ],
    },
    Role.ORDER_MANAGER: {
        "name": "Order Manager",
        "description": "Reviews incoming orders, calls customers, confirms orders, and assigns workers.",
        "perms": [
            "orders.view", "orders.view_all", "orders.confirm", "orders.reject",
            "orders.assign_worker", "orders.assign_delivery", "customers.view", "products.view", "notifications.view",
        ],
    },
    Role.STORE_WORKER: {
        "name": "Store Worker",
        "description": "Handles assigned orders, calls customers, and prepares packages.",
        "perms": ["orders.view", "orders.confirm", "orders.prepare", "products.view", "notifications.view"],
    },
    Role.DELIVERY_MANAGER: {
        "name": "Delivery Manager",
        "description": "Manages delivery personnel, assigns confirmed orders, and monitors deliveries.",
        "perms": ["orders.view", "orders.view_all", "orders.assign_delivery", "delivery.view", "delivery.manage", "notifications.view"],
    },
    Role.DELIVERY_WORKER: {
        "name": "Delivery Worker",
        "description": "Accesses only their own assigned deliveries and updates delivery status.",
        "perms": ["delivery.execute", "notifications.view"],
    },
}


def _ensure_editorial_product_image(filename: str, bg_hex: str, garment_hex: str, accent_hex: str, label: str, silhouette: str) -> Path:
    seed_dir = Path(settings.MEDIA_ROOT) / "seed"
    seed_dir.mkdir(parents=True, exist_ok=True)
    target = seed_dir / filename
    if target.exists():
        return target

    # Generate a refined minimalist studio lookbook render if an external asset isn't present
    w, h = 900, 1125
    img = Image.new("RGB", (w, h), bg_hex)
    draw = ImageDraw.Draw(img)

    # Subtle studio floor shadow
    draw.ellipse([230, 940, 670, 985], fill="#D8D3CA")

    if silhouette == "hoodie":
        draw.polygon([(270, 310), (370, 250), (530, 250), (630, 310), (700, 560), (620, 585), (585, 415), (585, 815), (315, 815), (315, 415), (280, 585), (200, 560)], fill=garment_hex)
        draw.arc([385, 215, 515, 310], 180, 360, fill=accent_hex, width=18)
        draw.rectangle([375, 570, 525, 690], fill=accent_hex)
    elif silhouette == "dress":
        draw.polygon([(360, 270), (540, 270), (565, 430), (630, 910), (270, 910), (335, 430)], fill=garment_hex)
        draw.line([(365, 215), (365, 275)], fill=garment_hex, width=8)
        draw.line([(535, 215), (535, 275)], fill=garment_hex, width=8)
    elif silhouette == "jacket":
        draw.polygon([(260, 285), (370, 240), (530, 240), (640, 285), (710, 580), (625, 605), (595, 410), (595, 760), (305, 760), (305, 410), (275, 605), (190, 580)], fill=garment_hex)
        draw.line([(450, 250), (450, 760)], fill=accent_hex, width=5)
        draw.rectangle([340, 410, 415, 485], outline=accent_hex, width=4)
        draw.rectangle([485, 410, 560, 485], outline=accent_hex, width=4)
    elif silhouette == "tee":
        draw.polygon([(260, 285), (375, 240), (525, 240), (640, 285), (715, 460), (630, 495), (595, 410), (595, 815), (305, 815), (305, 410), (270, 495), (185, 460)], fill=garment_hex)
        draw.arc([385, 215, 515, 285], 0, 180, fill=accent_hex, width=10)
    elif silhouette == "trousers":
        draw.polygon([(310, 230), (590, 230), (635, 920), (475, 920), (450, 505), (425, 920), (265, 920)], fill=garment_hex)
        draw.rectangle([310, 230, 590, 275], fill=accent_hex)
    elif silhouette == "skirt":
        draw.polygon([(345, 260), (555, 260), (645, 905), (255, 905)], fill=garment_hex)
        draw.rectangle([345, 260, 555, 300], fill=accent_hex)
    else:  # linen-set
        draw.polygon([(285, 255), (380, 215), (520, 215), (615, 255), (675, 510), (600, 530), (575, 370), (575, 580), (325, 580), (325, 370), (300, 530), (225, 510)], fill=garment_hex)
        draw.polygon([(330, 595), (570, 595), (605, 935), (470, 935), (450, 695), (430, 935), (295, 935)], fill=accent_hex)

    # Subtle studio editorial tag at bottom corner
    draw.text((48, 1060), f"NESANET STUDIO  ·  {label.upper()}", fill="#6E6960")
    img.save(target, quality=92)
    return target


class Command(BaseCommand):
    help = "Seed roles, permissions, development accounts, store settings, catalog products, and initial orders."

    @transaction.atomic
    def handle(self, *args, **options):
        self.stdout.write("Seeding Nesanet Studio platform data...")

        # 1. Permissions & Roles
        perm_map = {}
        for codename, name, module, desc in PERMISSIONS:
            perm, _ = Permission.objects.update_or_create(
                codename=codename,
                defaults={"name": name, "module": module, "description": desc},
            )
            perm_map[codename] = perm

        role_map = {}
        for slug, cfg in ROLE_DEFINITIONS.items():
            role, _ = Role.objects.update_or_create(
                slug=slug,
                defaults={"name": cfg["name"], "description": cfg["description"], "is_system": True},
            )
            role.permissions.set([perm_map[p] for p in cfg["perms"]])
            role_map[slug] = role

        # 2. Staff & Delivery & Customer Dev Accounts
        staff_specs = [
            ("nesanet_admin", "+251911000001", "nesanet@nesanetstudio.et", "Nesanet Tadesse", Role.SUPER_ADMIN, "EMP-001", "Nesanet123!", True),
            ("store_manager", "+251911000002", "manager@nesanetstudio.et", "Mekdes Alemu", Role.STORE_MANAGER, "EMP-002", "Staff123!", False),
            ("order_manager", "+251911000003", "orders@nesanetstudio.et", "Yonatan Bekele", Role.ORDER_MANAGER, "EMP-003", "Staff123!", False),
            ("store_worker", "+251911000004", "worker@nesanetstudio.et", "Hanna Girma", Role.STORE_WORKER, "EMP-004", "Staff123!", False),
            ("delivery_manager", "+251911000005", "dispatch@nesanetstudio.et", "Bereket Tesfaye", Role.DELIVERY_MANAGER, "EMP-005", "Staff123!", False),
        ]

        for username, phone, email, full_name, role_slug, emp_code, pw, is_super in staff_specs:
            user, created = User.objects.get_or_create(
                username=username,
                defaults={
                    "phone_number": phone,
                    "email": email,
                    "full_name": full_name,
                    "user_type": User.USER_TYPE_STAFF,
                    "is_staff": True,
                    "is_superuser": is_super,
                    "is_active": True,
                },
            )
            if created:
                user.set_password(pw)
                user.save()
            StaffProfile.objects.get_or_create(
                user=user,
                defaults={
                    "role": role_map[role_slug],
                    "employee_code": emp_code,
                    "phone_number": phone,
                    "whatsapp_number": phone,
                },
            )

        delivery_specs = [
            ("rider_abebe", "+251911000006", "abebe.rider@nesanetstudio.et", "Abebe Kebede", "Motorbike", "AA-3-48291", "Bole & Kazanchis"),
            ("rider_dawit", "+251911000007", "dawit.rider@nesanetstudio.et", "Dawit Solomon", "Electric Scooter", "AA-3-71904", "CMC, Sarbet & Old Airport"),
        ]
        rider_users = []
        for username, phone, email, full_name, vehicle, plate, area in delivery_specs:
            user, created = User.objects.get_or_create(
                username=username,
                defaults={
                    "phone_number": phone,
                    "email": email,
                    "full_name": full_name,
                    "user_type": User.USER_TYPE_DELIVERY,
                    "is_active": True,
                },
            )
            if created:
                user.set_password("Delivery123!")
                user.save()
            DeliveryProfile.objects.get_or_create(
                user=user,
                defaults={
                    "role": role_map[Role.DELIVERY_WORKER],
                    "phone_number": phone,
                    "vehicle_type": vehicle,
                    "vehicle_plate": plate,
                    "assigned_area": area,
                },
            )
            rider_users.append(user)

        cust_user, cust_created = User.objects.get_or_create(
            username="+251911000008",
            defaults={
                "phone_number": "+251911000008",
                "email": "rahel@example.com",
                "full_name": "Rahel Mekonnen",
                "user_type": User.USER_TYPE_CUSTOMER,
                "is_active": True,
            },
        )
        if cust_created:
            cust_user.set_password("Customer123!")
            cust_user.save()

        cust_profile, _ = CustomerProfile.objects.get_or_create(
            phone_number="+251911000008",
            defaults={
                "user": cust_user,
                "full_name": "Rahel Mekonnen",
                "email": "rahel@example.com",
                "default_city": "Addis Ababa",
            },
        )
        Address.objects.get_or_create(
            user=cust_user,
            label="Home",
            defaults={
                "customer_profile": cust_profile,
                "full_name": "Rahel Mekonnen",
                "phone_number": "+251911000008",
                "city": "Addis Ababa",
                "sub_city": "Bole",
                "specific_address": "Bole Atlas, behind Sapphire Hotel, Apt 4B",
                "location_instructions": "Call when arriving at the main gate.",
                "is_default": True,
            },
        )

        # 3. Store Settings, Logo & Hero Image
        store = StoreSettings.get_solo()
        store.store_name = "NITSU SHAPEWEAR"
        store.tagline = "Sculpting silhouettes & second-skin luxury shapewear, designed to celebrate every curve."
        store.brand_primary_color = "#8D7B67"
        store.brand_accent_color = "#A5907D"
        store.influencer_name = "Nitsu"
        store.influencer_handle = "@nitsu.shapewear"
        store.influencer_bio = (
            "Founder & creative director crafting seamless shapewear, breathable sculpting essentials, "
            "and tonal luxury apparel in Addis Ababa."
        )
        store.store_description = (
            "Curated sculpting shapewear and second-skin luxury essentials crafted for comfort, poise, and everyday confidence."
        )
        store.instagram_url = "https://instagram.com/nitsu.shapewear"
        store.tiktok_url = "https://tiktok.com/@nitsu.shapewear"
        store.telegram_url = "https://t.me/nitsu_shapewear"
        store.promo_banners = [
            {
                "id": "drop-01",
                "eyebrow": "SIGNATURE EDIT · NITSU SHAPEWEAR",
                "title": "Second-Skin Sculpt & Poise",
                "subtitle": "Seamless compression bodysuits, tonal shapewear, and tailored layers in five skin-inspired shades.",
                "cta_text": "Shop Collection",
                "cta_href": "/shop?featured=true",
                "active": True,
            }
        ]
        logo_path = Path(settings.MEDIA_ROOT) / "seed" / "nitsu-logo.png"
        if logo_path.exists():
            with open(logo_path, "rb") as f:
                store.logo.save("nitsu-logo.png", File(f), save=False)
        nitsu_hero_path = Path(settings.MEDIA_ROOT) / "seed" / "nitsu_products" / "faja-zip-taupe.jpg"
        if nitsu_hero_path.exists():
            with open(nitsu_hero_path, "rb") as f:
                store.influencer_image.save("nitsu-hero.jpg", File(f), save=False)
        store.save()

        # 4. Categories (100% NITSU SHAPEWEAR)
        Category.objects.filter(slug__in=["outerwear", "linen-sets", "essentials", "dresses", "denim"]).update(is_active=False)
        categories_data = [
            ("shapewear", "Sculpt Bodysuits", "360-degree seamless compression bodysuits and open-bust shapers.", 1),
            ("waist-trainers", "Waist Trainers", "High-waist hook-and-eye trainers and glute-lifting shorts.", 2),
            ("fajas", "Full-Body Fajas", "Full-support front-hook and front-zip lace-trim sculpting fajas.", 3),
            ("active-sets", "Compression Active", "Front-zip sculpting sports bras and high-rise compression leggings.", 4),
        ]
        cat_map = {}
        for slug, name, desc, order in categories_data:
            cat, _ = Category.objects.update_or_create(
                slug=slug,
                defaults={"name": name, "description": desc, "display_order": order, "is_active": True},
            )
            cat_map[slug] = cat

        # 5. Seed Editorial Product Images
        trench_img = Path(settings.MEDIA_ROOT) / "seed" / "trench-coat.jpg"
        linen_real = Path(settings.MEDIA_ROOT) / "seed" / "linen-set-real.jpg"
        hoodie_real = Path(settings.MEDIA_ROOT) / "seed" / "hoodie-black-real.jpg"
        linen_img = linen_real if linen_real.exists() else _ensure_editorial_product_image("linen-set.png", "#F3EFE8", "#FAF8F4", "#DCD3C4", "Linen Set", "linen")
        hoodie_img = hoodie_real if hoodie_real.exists() else _ensure_editorial_product_image("hoodie-black.png", "#EDEDEB", "#191918", "#2B2B29", "Boxy Hoodie", "hoodie")
        dress_img = _ensure_editorial_product_image("silk-dress.png", "#F5F1EA", "#3D4F41", "#556B59", "Silk Slip Dress", "dress")
        denim_img = _ensure_editorial_product_image("denim-jacket.png", "#EFECE6", "#373A40", "#9EA3AE", "Raw Denim Jacket", "jacket")
        tee_sand_img = _ensure_editorial_product_image("tee-sand.png", "#F4EFE7", "#D9CBB8", "#B9A78E", "Studio Tee", "tee")
        tee_espresso_img = _ensure_editorial_product_image("tee-espresso.png", "#EFECE6", "#3F2E23", "#2A1E17", "Espresso Tee", "tee")
        trouser_charcoal_img = _ensure_editorial_product_image("trouser-charcoal.png", "#F2F0EC", "#2E2F33", "#1F2023", "Pleated Trousers", "trousers")
        trouser_ivory_img = _ensure_editorial_product_image("trouser-ivory.png", "#ECE8E0", "#FBF9F4", "#DFD7CA", "Wide-Leg Trousers", "trousers")
        skirt_bronze_img = _ensure_editorial_product_image("skirt-bronze.png", "#F5F1EA", "#9C6D46", "#7E5636", "Satin Midi Skirt", "skirt")
        hoodie_oat_img = _ensure_editorial_product_image("hoodie-oat.png", "#ECE9E2", "#DFD7C8", "#C8BEAD", "Oatmeal Hoodie", "hoodie")
        dress_onyx_img = _ensure_editorial_product_image("dress-onyx.png", "#EFECE7", "#1B1B1A", "#333230", "Onyx Column Dress", "dress")
        jacket_camel_img = _ensure_editorial_product_image("jacket-camel.png", "#F3EFE8", "#B88B5E", "#8F6A44", "Cropped Wool Jacket", "jacket")
        sculpt_umber_img = _ensure_editorial_product_image("sculpt-umber.png", "#FAF5EF", "#8D7B67", "#766655", "Sculpt Bodysuit", "dress")
        sculpt_champagne_img = _ensure_editorial_product_image("sculpt-champagne.png", "#FAF5EF", "#F0DEC8", "#C8B7A7", "Seamless Shaper", "trousers")
        sculpt_taupe_img = _ensure_editorial_product_image("sculpt-taupe.png", "#FAF5EF", "#A5907D", "#8D7B67", "Contour Slip", "dress")
        sculpt_stone_img = _ensure_editorial_product_image("sculpt-stone.png", "#FAF5EF", "#C8B7A7", "#A5907D", "Lounge Set", "linen")

        # 6. Flagship NITSU Shapewear Products (User-Uploaded Multi-Angle Photography)
        nitsu_dir = Path(settings.MEDIA_ROOT) / "seed" / "nitsu_products"
        real_shapewear_specs = [
            {
                "sku": "NT-ZIP-01",
                "slug": "nitsu-side-zip-lace-trim-sculpt-bodysuit",
                "name": "NITSU Side-Zip Lace-Trim Sculpt Bodysuit",
                "category": cat_map["shapewear"],
                "short_description": "Open-bust core compression shaper with smooth side zipper, adjustable straps, and sheer lace-trim thigh smoothing.",
                "description": "Engineered for an instant hourglass silhouette. Features a discreet side zipper with inner hook-and-eye support, convertible straps, breathable mesh panels, and silicone-backed lace thigh cuffs that never roll.",
                "price_etb": Decimal("3800.00"),
                "discount_price_etb": Decimal("3350.00"),
                "is_featured": True,
                "is_new_arrival": True,
                "is_trending": True,
                "is_best_seller": True,
                "images": [
                    nitsu_dir / "zip-bodysuit-black-front.jpg",
                    nitsu_dir / "zip-bodysuit-black-side.jpg",
                    nitsu_dir / "zip-bodysuit-black-strap.jpg",
                    nitsu_dir / "zip-bodysuit-champagne-front.jpg",
                ],
                "variants": [
                    ("XS", "Obsidian Black", "#1E1915", 10),
                    ("S", "Obsidian Black", "#1E1915", 18),
                    ("M", "Obsidian Black", "#1E1915", 22),
                    ("L", "Obsidian Black", "#1E1915", 16),
                    ("XL", "Obsidian Black", "#1E1915", 10),
                    ("S", "Champagne Sand", "#F0DEC8", 14),
                    ("M", "Champagne Sand", "#F0DEC8", 18),
                    ("L", "Champagne Sand", "#F0DEC8", 12),
                ],
            },
            {
                "sku": "NT-SEAMLESS-02",
                "slug": "nitsu-seamless-compression-snap-bodysuit",
                "name": "NITSU Seamless Compression Snap Bodysuit",
                "category": cat_map["shapewear"],
                "short_description": "360-degree seamless compression bodysuit with double-snap gusset and non-compression sculpted bust.",
                "description": "Our signature everyday second-skin bodysuit available across five rich skin-inspired tones. Smooths the waist and back posture with adjustable straps, a no-compression bust fit for all cup sizes, and double-snap closure.",
                "price_etb": Decimal("3200.00"),
                "discount_price_etb": Decimal("2850.00"),
                "is_featured": True,
                "is_new_arrival": True,
                "is_trending": True,
                "is_best_seller": True,
                "images": [
                    nitsu_dir / "seamless-bodysuit-multicolor.jpg",
                    nitsu_dir / "seamless-bodysuit-umber-snap.jpg",
                    nitsu_dir / "seamless-bodysuit-taupe-guide.jpg",
                    nitsu_dir / "seamless-bodysuit-champagne-bra.jpg",
                    nitsu_dir / "seamless-bodysuit-sculpt-guide.jpg",
                ],
                "variants": [
                    ("XS", "Umber", "#8D7B67", 12),
                    ("S", "Umber", "#8D7B67", 20),
                    ("M", "Umber", "#8D7B67", 24),
                    ("L", "Umber", "#8D7B67", 16),
                    ("S", "Warm Taupe", "#A5907D", 15),
                    ("M", "Warm Taupe", "#A5907D", 20),
                    ("M", "Champagne", "#F0DEC8", 18),
                    ("M", "Obsidian", "#1E1915", 16),
                ],
            },
            {
                "sku": "NT-HOOKSHORT-03",
                "slug": "nitsu-high-waist-hook-waist-trainer-shaper",
                "name": "NITSU High-Waist Hook Waist-Trainer Shaper",
                "category": cat_map["waist-trainers"],
                "short_description": "Three-row front hook-and-eye waist trainer paired with glute-lifting mesh thigh shorts.",
                "description": "Targeted triple-column front compression controls the midsection while anatomically contoured rear pockets lift and define naturally without flattening.",
                "price_etb": Decimal("3500.00"),
                "discount_price_etb": None,
                "is_featured": True,
                "is_new_arrival": True,
                "is_trending": True,
                "is_best_seller": True,
                "images": [
                    nitsu_dir / "hook-shaper-black-front.jpg",
                    nitsu_dir / "hook-shaper-black-side.jpg",
                ],
                "variants": [
                    ("S", "Obsidian Black", "#1E1915", 14),
                    ("M", "Obsidian Black", "#1E1915", 22),
                    ("L", "Obsidian Black", "#1E1915", 16),
                    ("XL", "Obsidian Black", "#1E1915", 10),
                ],
            },
            {
                "sku": "NT-FAJAHOOK-04",
                "slug": "nitsu-full-body-front-hook-lace-faja",
                "name": "NITSU Full-Body Front-Hook Lace Faja",
                "category": cat_map["fajas"],
                "short_description": "Full-support sleeveless faja bodysuit with front multi-level hook placket and floral lace thigh bands.",
                "description": "High-compression sculpting garment designed for full torso, back, and thigh smoothing with wide cushioned shoulder straps and easy front hook closure.",
                "price_etb": Decimal("4200.00"),
                "discount_price_etb": Decimal("3750.00"),
                "is_featured": True,
                "is_new_arrival": True,
                "is_trending": True,
                "is_best_seller": False,
                "images": [
                    nitsu_dir / "faja-hook-sand.jpg",
                ],
                "variants": [
                    ("S", "Champagne Sand", "#F0DEC8", 12),
                    ("M", "Champagne Sand", "#F0DEC8", 18),
                    ("L", "Champagne Sand", "#F0DEC8", 14),
                    ("XL", "Champagne Sand", "#F0DEC8", 8),
                ],
            },
            {
                "sku": "NT-FAJAZIP-05",
                "slug": "nitsu-front-zip-contour-lace-faja",
                "name": "NITSU Front-Zip Contour Lace Faja",
                "category": cat_map["fajas"],
                "short_description": "Sculpted dusty-taupe full-contour shaper with seamless front zipper and reinforced bust seams.",
                "description": "Silky matte compression faja tailored in NITSU's signature Warm Taupe shade with sculpted bust seams, full back support, and delicate lace-trimmed thigh cuffs.",
                "price_etb": Decimal("4350.00"),
                "discount_price_etb": None,
                "is_featured": True,
                "is_new_arrival": True,
                "is_trending": True,
                "is_best_seller": True,
                "images": [
                    nitsu_dir / "faja-zip-taupe.jpg",
                ],
                "variants": [
                    ("S", "Warm Taupe", "#A5907D", 14),
                    ("M", "Warm Taupe", "#A5907D", 20),
                    ("L", "Warm Taupe", "#A5907D", 12),
                    ("XL", "Warm Taupe", "#A5907D", 8),
                ],
            },
            {
                "sku": "NT-ACTIVEZIP-06",
                "slug": "nitsu-front-zip-compression-active-set",
                "name": "NITSU Front-Zip Compression Active Set",
                "category": cat_map["active-sets"],
                "short_description": "Two-piece sculpting front-zip sports bra with adjustable side-cinch band and high-rise leggings.",
                "description": "High-support studio activewear featuring a locking front zipper, customizable rib-cinching side strap, and high-waisted sculpting leggings.",
                "price_etb": Decimal("4600.00"),
                "discount_price_etb": Decimal("4100.00"),
                "is_featured": True,
                "is_new_arrival": True,
                "is_trending": True,
                "is_best_seller": True,
                "images": [
                    nitsu_dir / "active-zip-set-terracotta.jpg",
                    nitsu_dir / "active-zip-set-stone.jpg",
                ],
                "variants": [
                    ("S", "Terracotta Clay", "#B66F5D", 12),
                    ("M", "Terracotta Clay", "#B66F5D", 16),
                    ("L", "Terracotta Clay", "#B66F5D", 10),
                    ("S", "Stone Mist", "#D5D9DA", 12),
                    ("M", "Stone Mist", "#D5D9DA", 16),
                    ("L", "Stone Mist", "#D5D9DA", 10),
                ],
            },
        ]

        # Archive all non-shapewear / placeholder SKUs so ONLY NITSU SHAPEWEAR products appear
        Product.objects.filter(
            sku__in=[
                "NS-TRENCH-01", "NS-LINEN-02", "NS-HOOD-03", "NS-BLAZER-06",
                "NT-SCULPT-01", "NT-SHAPER-02", "NT-CONTOUR-03", "NT-LOUNGE-04",
                "NS-DRESS-04", "NS-DENIM-05", "NS-TEE-07", "NS-TEE-08",
                "NS-TROUSER-09", "NS-TROUSER-10", "NS-SKIRT-11", "NS-HOOD-12",
                "NS-DRESS-13", "NS-JACKET-14",
            ]
        ).update(is_active=False, is_archived=True)

        created_variants = []
        for spec in real_shapewear_specs:
            imgs = spec.pop("images")
            variants = spec.pop("variants")
            product, _ = Product.objects.update_or_create(sku=spec["sku"], defaults=spec)
            if not product.images.exists():
                for idx, img_path in enumerate(imgs):
                    if Path(img_path).exists():
                        with open(img_path, "rb") as f:
                            p_img = ProductImage(
                                product=product,
                                alt_text=f"{product.name} - view {idx + 1}",
                                is_primary=(idx == 0),
                                display_order=idx,
                            )
                            p_img.image.save(Path(img_path).name, File(f), save=True)
            for size, color, color_hex, qty in variants:
                v_sku = f"{product.sku}-{size}-{color}".upper().replace(" ", "")
                variant, _ = ProductVariant.objects.get_or_create(
                    product=product,
                    size=size,
                    color=color,
                    defaults={"color_hex": color_hex, "variant_sku": v_sku, "is_active": True},
                )
                Inventory.objects.get_or_create(
                    variant=variant,
                    defaults={"quantity_on_hand": qty, "reserved_quantity": 0, "low_stock_threshold": 5},
                )
                created_variants.append(variant)

        # Only keep user's 6 NITSU SHAPEWEAR products active
        # (Archived legacy non-shapewear items above)

        # 7. Create sample orders only if database has zero orders so dashboard & reports reflect real rows
        if Order.objects.count() == 0 and created_variants:
            v1 = created_variants[1]  # Trench M
            v2 = created_variants[8]  # Hoodie M
            delivered_order = Order.objects.create(
                order_number="NS-20261220-DEMO01",
                customer=cust_user,
                customer_profile=cust_profile,
                customer_name="Rahel Mekonnen",
                customer_phone="+251911000008",
                city="Addis Ababa",
                sub_city="Bole",
                specific_address="Bole Atlas, behind Sapphire Hotel, Apt 4B",
                location_instructions="Call when arriving at the main gate.",
                status=Order.STATUS_DELIVERED,
                payment_method=Order.PAYMENT_COD,
                payment_status=Order.PAYMENT_STATUS_VERIFIED,
                subtotal_etb=v1.unit_price_etb,
                delivery_fee_etb=Decimal("0.00"),
                discount_etb=Decimal("0.00"),
                total_etb=v1.unit_price_etb,
                assigned_delivery_worker=rider_users[0],
                confirmed_at=timezone.now(),
                source_channel="tiktok",
            )
            OrderItem.objects.create(
                order=delivered_order,
                product=v1.product,
                variant=v1,
                product_name=v1.product.name,
                product_sku=v1.variant_sku,
                size=v1.size,
                color=v1.color,
                unit_price_etb=v1.unit_price_etb,
                quantity=1,
                subtotal_etb=v1.unit_price_etb,
            )
            Payment.objects.create(
                order=delivered_order,
                method=Order.PAYMENT_COD,
                status=Order.PAYMENT_STATUS_VERIFIED,
                amount_etb=delivered_order.total_etb,
                verified_at=timezone.now(),
            )
            OrderStatusHistory.objects.create(
                order=delivered_order, from_status="", to_status=Order.STATUS_PLACED, note="Order placed via TikTok link."
            )
            OrderStatusHistory.objects.create(
                order=delivered_order, from_status=Order.STATUS_PLACED, to_status=Order.STATUS_CONFIRMED, note="Confirmed by store."
            )
            OrderStatusHistory.objects.create(
                order=delivered_order, from_status=Order.STATUS_CONFIRMED, to_status=Order.STATUS_DELIVERED, note="Delivered to Rahel."
            )
            da = DeliveryAssignment.objects.create(
                order=delivered_order,
                delivery_worker=rider_users[0],
                status=DeliveryAssignment.STATUS_DELIVERED,
                accepted_at=timezone.now(),
                started_at=timezone.now(),
                delivered_at=timezone.now(),
                recipient_name="Rahel Mekonnen",
                customer_confirmation_note="Handed directly to customer.",
            )
            DeliveryStatusHistory.objects.create(
                delivery_assignment=da, from_status="", to_status=DeliveryAssignment.STATUS_DELIVERED, notes="Completed demo delivery."
            )
            rider_dp = rider_users[0].delivery_profile
            rider_dp.total_deliveries = 1
            rider_dp.successful_deliveries = 1
            rider_dp.save()
            cust_profile.total_orders_cached = 1
            cust_profile.total_spent_cached = delivered_order.total_etb
            cust_profile.save()

            # One pending incoming order
            pending_order = Order.objects.create(
                order_number="NS-20261220-DEMO02",
                customer_name="Selamawit Girma",
                customer_phone="+251922334455",
                city="Addis Ababa",
                sub_city="Kazanchis",
                specific_address="Near Radisson Blu, Tower B 2nd Floor",
                location_instructions="Reception desk.",
                status=Order.STATUS_PLACED,
                payment_method=Order.PAYMENT_BANK_TRANSFER,
                payment_status=Order.PAYMENT_STATUS_AWAITING_VERIFICATION,
                subtotal_etb=v2.unit_price_etb,
                delivery_fee_etb=Decimal("150.00"),
                discount_etb=Decimal("0.00"),
                total_etb=v2.unit_price_etb + Decimal("150.00"),
                source_channel="instagram",
            )
            OrderItem.objects.create(
                order=pending_order,
                product=v2.product,
                variant=v2,
                product_name=v2.product.name,
                product_sku=v2.variant_sku,
                size=v2.size,
                color=v2.color,
                unit_price_etb=v2.unit_price_etb,
                quantity=1,
                subtotal_etb=v2.unit_price_etb,
            )
            Payment.objects.create(
                order=pending_order,
                method=Order.PAYMENT_BANK_TRANSFER,
                status=Order.PAYMENT_STATUS_AWAITING_VERIFICATION,
                amount_etb=pending_order.total_etb,
                bank_name="Commercial Bank of Ethiopia (CBE)",
                reference_number="FT2612209876",
            )
            OrderStatusHistory.objects.create(
                order=pending_order, from_status="", to_status=Order.STATUS_PLACED, note="Order placed via Instagram bio."
            )
            # Reserve 1 unit for pending order
            inv2 = v2.inventory
            inv2.reserved_quantity += 1
            inv2.save()

            # Initial notification for Super Admin
            admin_user = User.objects.filter(username="nesanet_admin").first()
            if admin_user:
                Notification.objects.create(
                    recipient=admin_user,
                    category=Notification.CATEGORY_NEW_ORDER,
                    title=f"New Order {pending_order.order_number}",
                    message=f"Selamawit Girma placed an order for {pending_order.total_etb} ETB in Kazanchis.",
                    related_order=pending_order,
                    link_path=f"/admin/orders/{pending_order.id}",
                )

        self.stdout.write(self.style.SUCCESS("Seed data created/verified successfully."))
