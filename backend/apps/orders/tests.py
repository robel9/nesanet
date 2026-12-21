from decimal import Decimal
from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models import Role, StaffProfile, User, DeliveryProfile
from apps.catalog.models import Category, Inventory, Product, ProductVariant
from apps.orders.models import Order


class OrderLifecycleIntegrationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        from django.core.management import call_command
        call_command("seed_data")
        self.admin = User.objects.get(username="nesanet_admin")
        self.worker = User.objects.get(username="store_worker")
        self.rider = User.objects.get(username="rider_abebe")
        self.other_rider = User.objects.get(username="rider_dawit")

    def test_full_order_lifecycle_and_security_boundaries(self):
        # 1. Create product & variant via Admin API
        self.client.force_authenticate(user=self.admin)
        cat = Category.objects.first()
        prod_resp = self.client.post(
            "/api/admin/products/",
            {
                "name": "Test Linen Shirt",
                "sku": "TST-SHIRT-01",
                "category": cat.id,
                "description": "Test shirt",
                "price_etb": "2500.00",
                "variants": [
                    {"size": "M", "color": "Ivory", "color_hex": "#FFFFFF", "quantity_on_hand": 5}
                ],
            },
            format="json",
        )
        self.assertEqual(prod_resp.status_code, 201)
        variant_id = prod_resp.data["variants"][0]["id"]

        # 2. Customer places order without account
        self.client.force_authenticate(user=None)
        order_resp = self.client.post(
            "/api/orders/",
            {
                "customer_name": "Abebech Tadesse",
                "customer_phone": "+251933112233",
                "city": "Addis Ababa",
                "sub_city": "Bole",
                "specific_address": "Bole Michael, Bldg 12",
                "payment_method": "cod",
                "items": [{"variant_id": variant_id, "quantity": 2}],
            },
            format="json",
        )
        self.assertEqual(order_resp.status_code, 201)
        order_id = order_resp.data["id"]
        order_number = order_resp.data["order_number"]

        # Verify stock reserved (5 on hand, 2 reserved => 3 available)
        inv = Inventory.objects.get(variant_id=variant_id)
        self.assertEqual(inv.available_quantity, 3)

        # 3. CRITICAL: Assigning delivery before confirmation MUST fail
        self.client.force_authenticate(user=self.admin)
        bad_assign = self.client.post(
            f"/api/admin/orders/{order_id}/assign-delivery/",
            {"delivery_worker_id": self.rider.id},
            format="json",
        )
        self.assertEqual(bad_assign.status_code, 400)

        # 4. Store worker confirms and prepares order
        self.client.force_authenticate(user=self.worker)
        r1 = self.client.post(f"/api/admin/orders/{order_id}/transition/", {"to_status": "customer_contacted"}, format="json")
        self.assertEqual(r1.status_code, 200)
        r2 = self.client.post(f"/api/admin/orders/{order_id}/transition/", {"to_status": "confirmed"}, format="json")
        self.assertEqual(r2.status_code, 200)
        r3 = self.client.post(f"/api/admin/orders/{order_id}/transition/", {"to_status": "ready_for_delivery"}, format="json")
        self.assertEqual(r3.status_code, 200)

        # 5. Admin assigns delivery worker
        self.client.force_authenticate(user=self.admin)
        good_assign = self.client.post(
            f"/api/admin/orders/{order_id}/assign-delivery/",
            {"delivery_worker_id": self.rider.id},
            format="json",
        )
        self.assertEqual(good_assign.status_code, 200)
        assignment_id = good_assign.data["delivery_assignment"]["id"]

        # 6. Other rider MUST NOT access this assignment or admin endpoints
        self.client.force_authenticate(user=self.other_rider)
        self.assertEqual(self.client.get(f"/api/delivery/assignments/{assignment_id}/").status_code, 404)
        self.assertEqual(self.client.get("/api/admin/orders/").status_code, 403)
        self.assertEqual(self.client.get("/api/admin/reports/").status_code, 403)

        # 7. Assigned rider accepts, starts, and delivers
        self.client.force_authenticate(user=self.rider)
        self.assertEqual(
            self.client.post(f"/api/delivery/assignments/{assignment_id}/action/", {"action": "accept"}, format="json").status_code,
            200,
        )
        self.assertEqual(
            self.client.post(f"/api/delivery/assignments/{assignment_id}/action/", {"action": "start_delivery"}, format="json").status_code,
            200,
        )
        deliv_resp = self.client.post(
            f"/api/delivery/assignments/{assignment_id}/action/",
            {"action": "mark_delivered", "recipient_name": "Abebech Tadesse"},
            format="json",
        )
        self.assertEqual(deliv_resp.status_code, 200)

        # 8. Inventory finalized (3 on hand, 0 reserved)
        inv.refresh_from_db()
        self.assertEqual(inv.quantity_on_hand, 3)
        self.assertEqual(inv.reserved_quantity, 0)

        # 9. Customer tracks delivered order
        self.client.force_authenticate(user=None)
        track = self.client.get(f"/api/orders/track/?order_number={order_number}&phone=%2B251933112233")
        self.assertEqual(track.status_code, 200)
        self.assertEqual(track.data["status"], "delivered")
