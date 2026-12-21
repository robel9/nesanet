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

        # 3. Store Settings & Hero Image
        store = StoreSettings.get_solo()
        hero_path = Path(settings.MEDIA_ROOT) / "seed" / "influencer-hero.jpg"
        if hero_path.exists() and not store.influencer_image:
            with open(hero_path, "rb") as f:
                store.influencer_image.save("influencer-hero.jpg", File(f), save=True)

        # 4. Categories
        categories_data = [
            ("outerwear", "Outerwear", "Tailored trench coats, blazers, and structured layers.", 1),
            ("linen-sets", "Linen & Sets", "Breathable two-piece tailored linen ensembles.", 2),
            ("essentials", "Heavyweight Essentials", "Boxy fleece hoodies and elevated everyday staples.", 3),
            ("dresses", "Evening & Dresses", "Fluid satin slip dresses and occasion silhouettes.", 4),
            ("denim", "Denim & Street", "Washed raw denim jackets and studio streetwear.", 5),
        ]
        cat_map = {}
        for slug, name, desc, order in categories_data:
            cat, _ = Category.objects.get_or_create(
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

        # 6. Products, Variants & Inventory
        products_spec = [
            {
                "sku": "NS-TRENCH-01",
                "slug": "addis-camel-trench-coat",
                "name": "Addis Tailored Camel Trench Coat",
                "category": cat_map["outerwear"],
                "short_description": "Double-breasted water-resistant gabardine trench with horn buttons and storm flap.",
                "description": "Our signature statement coat worn by Nesanet in Drop 04. Crafted from heavyweight brushed cotton gabardine with an effortless oversized drape, adjustable waist belt, and full satin lining.",
                "price_etb": Decimal("6800.00"),
                "discount_price_etb": Decimal("5950.00"),
                "is_featured": True,
                "is_new_arrival": True,
                "is_trending": True,
                "is_best_seller": True,
                "image": trench_img if trench_img.exists() else linen_img,
                "variants": [
                    ("S", "Camel Sand", "#C8A986", 12),
                    ("M", "Camel Sand", "#C8A986", 18),
                    ("L", "Camel Sand", "#C8A986", 10),
                    ("M", "Espresso", "#4A3628", 8),
                ],
            },
            {
                "sku": "NS-LINEN-02",
                "slug": "boho-ivory-linen-two-piece",
                "name": "Ivory Relaxed Linen Two-Piece Set",
                "category": cat_map["linen-sets"],
                "short_description": "Crisp breathable Ethiopian-cotton & linen blend camp shirt with wide-leg trousers.",
                "description": "Designed for Addis sun and effortless travel. Features a relaxed structured collar shirt paired with high-rise wide-leg pleated trousers.",
                "price_etb": Decimal("4900.00"),
                "discount_price_etb": None,
                "is_featured": True,
                "is_new_arrival": True,
                "is_trending": True,
                "is_best_seller": True,
                "image": linen_img,
                "variants": [
                    ("S", "Ivory", "#F4EFE6", 15),
                    ("M", "Ivory", "#F4EFE6", 20),
                    ("L", "Ivory", "#F4EFE6", 12),
                    ("M", "Warm Sand", "#D6C5B3", 9),
                ],
            },
            {
                "sku": "NS-HOOD-03",
                "slug": "obsidian-heavyweight-boxy-hoodie",
                "name": "Obsidian 480gsm Boxy Studio Hoodie",
                "category": cat_map["essentials"],
                "short_description": "480gsm combed French terry drop-shoulder cropped boxy hoodie with double-lined hood.",
                "description": "Ultra-dense 100% combed cotton fleece washed for a vintage matte finish. Structured rib cuffs and zero-twist kangaroo pocket.",
                "price_etb": Decimal("3400.00"),
                "discount_price_etb": Decimal("2950.00"),
                "is_featured": True,
                "is_new_arrival": False,
                "is_trending": True,
                "is_best_seller": True,
                "image": hoodie_img,
                "variants": [
                    ("S", "Obsidian Black", "#161616", 14),
                    ("M", "Obsidian Black", "#161616", 25),
                    ("L", "Obsidian Black", "#161616", 16),
                    ("XL", "Obsidian Black", "#161616", 8),
                    ("M", "Stone Gray", "#9E9B95", 10),
                ],
            },
            {
                "sku": "NS-DRESS-04",
                "slug": "emerald-olive-satin-slip-dress",
                "name": "Olive Satin Bias-Cut Slip Dress",
                "category": cat_map["dresses"],
                "short_description": "Bias-cut liquid satin midi dress with delicate adjustable straps.",
                "description": "Cut on the bias for a fluid drape that flatters every silhouette. Transition seamlessly from daytime blazer layering to evening dinners.",
                "price_etb": Decimal("4200.00"),
                "discount_price_etb": None,
                "is_featured": True,
                "is_new_arrival": True,
                "is_trending": False,
                "is_best_seller": False,
                "image": dress_img,
                "variants": [
                    ("XS", "Emerald Olive", "#3D4F41", 7),
                    ("S", "Emerald Olive", "#3D4F41", 12),
                    ("M", "Emerald Olive", "#3D4F41", 14),
                    ("L", "Emerald Olive", "#3D4F41", 6),
                ],
            },
            {
                "sku": "NS-DENIM-05",
                "slug": "charcoal-washed-raw-denim-jacket",
                "name": "Washed Charcoal Cropped Denim Jacket",
                "category": cat_map["denim"],
                "short_description": "14oz Japanese-mill washed charcoal denim with contrast ecru topstitching.",
                "description": "Boxy cropped trucker silhouette featuring custom brushed-nickel hardware, twin chest flap pockets, and subtle enzyme wash.",
                "price_etb": Decimal("5200.00"),
                "discount_price_etb": Decimal("4600.00"),
                "is_featured": False,
                "is_new_arrival": True,
                "is_trending": True,
                "is_best_seller": False,
                "image": denim_img,
                "variants": [
                    ("S", "Washed Charcoal", "#373A40", 9),
                    ("M", "Washed Charcoal", "#373A40", 13),
                    ("L", "Washed Charcoal", "#373A40", 11),
                ],
            },
            {
                "sku": "NS-BLAZER-06",
                "slug": "nesanet-editorial-cream-blazer",
                "name": "Editorial Oversized Cream Linen Blazer",
                "category": cat_map["outerwear"],
                "short_description": "Single-breasted architectural blazer as featured in Nesanet's brand campaign.",
                "description": "Relaxed padded shoulder profile with breathable viscose-linen weave and interior welt pocket.",
                "price_etb": Decimal("5800.00"),
                "discount_price_etb": None,
                "is_featured": True,
                "is_new_arrival": True,
                "is_trending": True,
                "is_best_seller": True,
                "image": hero_path if hero_path.exists() else linen_img,
                "variants": [
                    ("S", "Warm Cream", "#EAE3D5", 10),
                    ("M", "Warm Cream", "#EAE3D5", 15),
                    ("L", "Warm Cream", "#EAE3D5", 8),
                ],
            },
            {
                "sku": "NS-TEE-07",
                "slug": "addis-heavy-cotton-box-tee-sand",
                "name": "Heavyweight 280gsm Studio Box Tee",
                "category": cat_map["essentials"],
                "short_description": "Relaxed drop-shoulder combed cotton jersey tee with high-rib crew collar.",
                "description": "Cut for a clean boxy drape from 280gsm Ethiopian combed cotton. Pre-shrunk and garment-washed for softness.",
                "price_etb": Decimal("1850.00"),
                "discount_price_etb": Decimal("1550.00"),
                "is_featured": False,
                "is_new_arrival": True,
                "is_trending": True,
                "is_best_seller": True,
                "image": tee_sand_img,
                "variants": [
                    ("S", "Warm Sand", "#D9CBB8", 18),
                    ("M", "Warm Sand", "#D9CBB8", 24),
                    ("L", "Warm Sand", "#D9CBB8", 16),
                    ("XL", "Warm Sand", "#D9CBB8", 10),
                    ("M", "Espresso", "#3F2E23", 14),
                ],
            },
            {
                "sku": "NS-TEE-08",
                "slug": "espresso-ribbed-signature-tee",
                "name": "Espresso Minimalist Signature Tee",
                "category": cat_map["essentials"],
                "short_description": "Deep espresso 280gsm relaxed tee with tonal embroidered Nesanet crest.",
                "description": "Pairs effortlessly under linen blazers and raw denim jackets. Dense collar rib retains shape wash after wash.",
                "price_etb": Decimal("1950.00"),
                "discount_price_etb": None,
                "is_featured": False,
                "is_new_arrival": True,
                "is_trending": False,
                "is_best_seller": True,
                "image": tee_espresso_img,
                "variants": [
                    ("S", "Espresso", "#3F2E23", 12),
                    ("M", "Espresso", "#3F2E23", 20),
                    ("L", "Espresso", "#3F2E23", 14),
                ],
            },
            {
                "sku": "NS-TROUSER-09",
                "slug": "kazanchis-double-pleat-tailored-trousers",
                "name": "Kazanchis Double-Pleat Tailored Trousers",
                "category": cat_map["linen-sets"],
                "short_description": "High-waisted wide-leg wool-blend tailored trousers with crisp front pleats.",
                "description": "Designed for day-to-night versatility with side-tab waist adjusters, belt loops, and full-length drape.",
                "price_etb": Decimal("3900.00"),
                "discount_price_etb": Decimal("3450.00"),
                "is_featured": True,
                "is_new_arrival": True,
                "is_trending": True,
                "is_best_seller": False,
                "image": trouser_charcoal_img,
                "variants": [
                    ("S", "Charcoal", "#2E2F33", 10),
                    ("M", "Charcoal", "#2E2F33", 16),
                    ("L", "Charcoal", "#2E2F33", 12),
                    ("M", "Ivory", "#FBF9F4", 9),
                ],
            },
            {
                "sku": "NS-TROUSER-10",
                "slug": "bole-ivory-resort-linen-pant",
                "name": "Bole Wide-Leg Resort Linen Trousers",
                "category": cat_map["linen-sets"],
                "short_description": "Airy ivory linen trousers with concealed side zip and relaxed fluid leg.",
                "description": "Breathable summer tailoring woven for warm afternoons and elevated casual styling.",
                "price_etb": Decimal("3600.00"),
                "discount_price_etb": None,
                "is_featured": False,
                "is_new_arrival": True,
                "is_trending": False,
                "is_best_seller": True,
                "image": trouser_ivory_img,
                "variants": [
                    ("XS", "Ivory", "#FBF9F4", 8),
                    ("S", "Ivory", "#FBF9F4", 14),
                    ("M", "Ivory", "#FBF9F4", 18),
                    ("L", "Ivory", "#FBF9F4", 10),
                ],
            },
            {
                "sku": "NS-SKIRT-11",
                "slug": "amber-bronze-satin-midi-skirt",
                "name": "Bronze Liquid Satin Bias Midi Skirt",
                "category": cat_map["dresses"],
                "short_description": "Bias-cut warm bronze satin midi skirt with concealed elastic waistband.",
                "description": "Catches warm light with subtle sheen. Style with our Studio Box Tee or Ivory Linen Shirt.",
                "price_etb": Decimal("3200.00"),
                "discount_price_etb": Decimal("2800.00"),
                "is_featured": True,
                "is_new_arrival": True,
                "is_trending": True,
                "is_best_seller": False,
                "image": skirt_bronze_img,
                "variants": [
                    ("XS", "Warm Bronze", "#9C6D46", 9),
                    ("S", "Warm Bronze", "#9C6D46", 14),
                    ("M", "Warm Bronze", "#9C6D46", 12),
                    ("L", "Warm Bronze", "#9C6D46", 7),
                ],
            },
            {
                "sku": "NS-HOOD-12",
                "slug": "oatmeal-melange-studio-hoodie",
                "name": "Oatmeal Melange Heavyweight Hoodie",
                "category": cat_map["essentials"],
                "short_description": "Warm oatmeal 480gsm French terry hoodie with structured boxy fit.",
                "description": "Soft brushed interior with tonal stitching and oversized double-layer hood.",
                "price_etb": Decimal("3500.00"),
                "discount_price_etb": None,
                "is_featured": False,
                "is_new_arrival": True,
                "is_trending": True,
                "is_best_seller": True,
                "image": hoodie_oat_img,
                "variants": [
                    ("S", "Oatmeal", "#DFD7C8", 11),
                    ("M", "Oatmeal", "#DFD7C8", 19),
                    ("L", "Oatmeal", "#DFD7C8", 15),
                    ("XL", "Oatmeal", "#DFD7C8", 7),
                ],
            },
            {
                "sku": "NS-DRESS-13",
                "slug": "onyx-sleeveless-column-maxi-dress",
                "name": "Onyx Sculpted Column Midi Dress",
                "category": cat_map["dresses"],
                "short_description": "Minimalist black crepe column dress with clean square neckline and back slit.",
                "description": "Evening elegance with structured ponte-crepe drape that moves comfortably from dinner to gallery nights.",
                "price_etb": Decimal("4800.00"),
                "discount_price_etb": Decimal("4350.00"),
                "is_featured": True,
                "is_new_arrival": False,
                "is_trending": True,
                "is_best_seller": True,
                "image": dress_onyx_img,
                "variants": [
                    ("XS", "Onyx Black", "#1B1B1A", 6),
                    ("S", "Onyx Black", "#1B1B1A", 12),
                    ("M", "Onyx Black", "#1B1B1A", 15),
                    ("L", "Onyx Black", "#1B1B1A", 9),
                ],
            },
            {
                "sku": "NS-JACKET-14",
                "slug": "camel-cropped-brushed-wool-jacket",
                "name": "Camel Cropped Brushed Wool Jacket",
                "category": cat_map["outerwear"],
                "short_description": "Short boxy tailored jacket in camel brushed wool blend with concealed placket.",
                "description": "Ideal for cool Addis evenings. Features patch chest pockets, relaxed sleeves, and satin lining.",
                "price_etb": Decimal("6200.00"),
                "discount_price_etb": Decimal("5600.00"),
                "is_featured": True,
                "is_new_arrival": True,
                "is_trending": False,
                "is_best_seller": False,
                "image": jacket_camel_img,
                "variants": [
                    ("S", "Camel", "#B88B5E", 8),
                    ("M", "Camel", "#B88B5E", 12),
                    ("L", "Camel", "#B88B5E", 7),
                    ("M", "Charcoal", "#373A40", 6),
                ],
            },
        ]

        created_variants = []
        for spec in products_spec:
            img_path = spec.pop("image")
            variants = spec.pop("variants")
            product, created = Product.objects.get_or_create(sku=spec["sku"], defaults=spec)
            if not product.images.exists() and img_path and Path(img_path).exists():
                with open(img_path, "rb") as f:
                    p_img = ProductImage(product=product, alt_text=product.name, is_primary=True, display_order=0)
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
