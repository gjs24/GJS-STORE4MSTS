from datetime import timedelta
from decimal import Decimal
from django.contrib.auth.models import User
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .models import Asset, BoardTemplate, Category, Order
from .views import grant_board_unlock_if_applicable


class ComboPackTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(username="buyer", email="buyer@example.com", password="Password123!")
        self.category = Category.objects.create(name="Trains", slug="trains")

        self.board_tpl = BoardTemplate.objects.create(
            id="vb_board_test",
            name="VB Test Board",
            is_paid=True,
            price=Decimal("29.00"),
            published=True,
        )

        self.vb1 = Asset.objects.create(
            title="Vande Bharat Dual Livery",
            slug="vb-dual",
            category=self.category,
            short_description="VB Dual",
            description="VB Dual desc",
            price=Decimal("200.00"),
            original_price=Decimal("300.00"),
            board_template=self.board_tpl,
            bundle_board_template_free=True,
            is_published=True,
        )
        self.vb2 = Asset.objects.create(
            title="Vande Bharat Sleeper",
            slug="vb-sleeper",
            category=self.category,
            short_description="VB Sleeper",
            description="VB Sleeper desc",
            price=Decimal("300.00"),
            original_price=Decimal("400.00"),
            is_published=True,
        )
        self.vb_upcoming = Asset.objects.create(
            title="Vande Bharat V3 Upcoming",
            slug="vb-v3-upcoming",
            category=self.category,
            short_description="Upcoming VB V3",
            description="Upcoming desc",
            price=Decimal("400.00"),
            original_price=Decimal("500.00"),
            is_upcoming=True,
            release_date=timezone.now() + timedelta(days=7),
            is_published=True,
        )

        self.pack = Asset.objects.create(
            title="Vande Bharat Mega Pass",
            slug="vb-mega-pass",
            category=self.category,
            short_description="All 3 VB trains",
            description="Mega pass",
            price=Decimal("600.00"),
            original_price=Decimal("900.00"),
            is_combo_pack=True,
            combo_pass_type="PASS",
            combo_include_board_templates=True,
            is_published=True,
        )
        self.pack.combo_items.add(self.vb1, self.vb2, self.vb_upcoming)

    def test_combo_pack_unlocks_released_and_auto_unlocks_upcoming_on_release(self):
        order = Order.objects.create(
            user=self.user,
            asset=self.pack,
            amount=self.pack.price,
            status=Order.Status.PAID,
            download_enabled=True,
        )
        grant_board_unlock_if_applicable(order)

        self.client.force_authenticate(user=self.user)

        # Released items are immediately downloadable
        res1 = self.client.get(f"/api/assets/{self.vb1.slug}/")
        self.assertEqual(res1.status_code, 200)
        self.assertTrue(res1.data["can_download"])

        res2 = self.client.get(f"/api/assets/{self.vb2.slug}/")
        self.assertEqual(res2.status_code, 200)
        self.assertTrue(res2.data["can_download"])

        # Linked BoardTemplate is unlocked
        self.assertTrue(self.board_tpl.can_user_customize(self.user))

        # Upcoming item is marked pre-booked / owned via pass, but locked until release
        res_up = self.client.get(f"/api/assets/{self.vb_upcoming.slug}/")
        self.assertEqual(res_up.status_code, 200)
        self.assertTrue(res_up.data["user_has_prebooked"])
        self.assertFalse(res_up.data["can_download"])

        # Once release_date passes, upcoming item auto-unlocks with no new order
        self.vb_upcoming.release_date = timezone.now() - timedelta(minutes=1)
        self.vb_upcoming.save(update_fields=["release_date"])

        res_up_after = self.client.get(f"/api/assets/{self.vb_upcoming.slug}/")
        self.assertTrue(res_up_after.data["can_download"])

        # Blocking the pack order revokes access to bundled items
        order.status = Order.Status.BLOCKED
        order.download_enabled = False
        order.save(update_fields=["status", "download_enabled"])

        res1_blocked = self.client.get(f"/api/assets/{self.vb1.slug}/")
        self.assertFalse(res1_blocked.data["can_download"])

    def test_combo_pack_smart_proration_and_summary(self):
        self.pack.combo_prorate_owned = True
        self.pack.combo_min_prorated_price = Decimal("150.00")
        self.pack.save(update_fields=["combo_prorate_owned", "combo_min_prorated_price"])

        # User already owns 1 of the 3 items (vb1)
        Order.objects.create(
            user=self.user,
            asset=self.vb1,
            amount=self.vb1.price,
            status=Order.Status.PAID,
            download_enabled=True,
        )

        self.client.force_authenticate(user=self.user)
        res = self.client.get(f"/api/assets/{self.pack.slug}/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["combo_owned_count"], 1)
        self.assertEqual(res.data["combo_total_value"], "900.00")
        # 1/3 of 600.00 = 200.00 discount -> 400.00
        self.assertEqual(res.data["combo_proration_discount"], "200.00")
        self.assertEqual(res.data["user_effective_price"], "400.00")

    def test_combo_pack_limit_schedule_and_audience_controller(self):
        new_user = User.objects.create_user(username="newbie", email="newbie@example.com", password="Password123!")

        # Configure pass: max 1 buyer, existing_only, requires vb1, existing special price ₹250
        self.pack.combo_max_buyers = 1
        self.pack.combo_audience = "EXISTING_ONLY"
        self.pack.combo_existing_rule = "SPECIFIC_ASSETS"
        self.pack.combo_existing_user_price = Decimal("250.00")
        self.pack.combo_starts_at = timezone.now() - timedelta(hours=1)
        self.pack.combo_ends_at = timezone.now() + timedelta(hours=2)
        self.pack.save()
        self.pack.combo_required_assets.add(self.vb1)

        # New user is blocked from buying EXISTING_ONLY pass
        self.client.force_authenticate(user=new_user)
        res_new = self.client.get(f"/api/assets/{self.pack.slug}/")
        self.assertEqual(res_new.status_code, 200)
        self.assertIn("Existing Customers Only", res_new.data["combo_buy_blocked_reason"])
        order_new = self.client.post("/api/orders/create/", {"asset_id": self.pack.id}, format="json")
        self.assertEqual(order_new.status_code, 400)

        # Existing buyer who owns vb1 qualifies and sees ₹250.00 special price
        Order.objects.create(
            user=self.user,
            asset=self.vb1,
            amount=self.vb1.price,
            status=Order.Status.PAID,
            download_enabled=True,
        )
        self.client.force_authenticate(user=self.user)
        res_existing = self.client.get(f"/api/assets/{self.pack.slug}/")
        self.assertEqual(res_existing.data["combo_buy_blocked_reason"], "")
        self.assertTrue(res_existing.data["combo_existing_user_price_applied"])
        self.assertEqual(res_existing.data["user_effective_price"], "250.00")
        self.assertEqual(res_existing.data["combo_slots_remaining"], 1)

        # Once 1 buyer purchases, slots_remaining becomes 0 (Sold Out)
        Order.objects.create(
            user=self.user,
            asset=self.pack,
            amount=Decimal("250.00"),
            status=Order.Status.PAID,
            download_enabled=True,
        )
        other_existing = User.objects.create_user(username="other", email="other@example.com", password="Password123!")
        Order.objects.create(
            user=other_existing,
            asset=self.vb1,
            amount=self.vb1.price,
            status=Order.Status.PAID,
            download_enabled=True,
        )
        self.client.force_authenticate(user=other_existing)
        res_sold_out = self.client.get(f"/api/assets/{self.pack.slug}/")
        self.assertEqual(res_sold_out.data["combo_slots_remaining"], 0)
        self.assertIn("sold out", res_sold_out.data["combo_buy_blocked_reason"].lower())

        # Schedule ended check
        self.pack.combo_max_buyers = 0
        self.pack.combo_ends_at = timezone.now() - timedelta(minutes=1)
        self.pack.save()
        res_ended = self.client.get(f"/api/assets/{self.pack.slug}/")
        self.assertIn("ended", res_ended.data["combo_buy_blocked_reason"].lower())

    def test_remaining_value_percent_proration_for_differently_priced_items(self):
        item_199 = Asset.objects.create(
            title="VB CC 199",
            slug="vb-cc-199",
            category=self.category,
            price=Decimal("199.00"),
            original_price=Decimal("399.00"),
            is_published=True,
        )
        item_299 = Asset.objects.create(
            title="VB Sleeper 299",
            slug="vb-sleeper-299",
            category=self.category,
            price=Decimal("299.00"),
            original_price=Decimal("699.00"),
            is_published=True,
        )
        combo_449 = Asset.objects.create(
            title="VB Combo 449",
            slug="vb-combo-449",
            category=self.category,
            price=Decimal("449.00"),
            original_price=Decimal("498.00"),
            is_combo_pack=True,
            combo_proration_mode="REMAINING_VALUE_PERCENT",
            combo_remaining_discount_percent=15,
            is_published=True,
        )
        combo_449.combo_items.add(item_199, item_299)

        # User owns item_199 -> remaining is 299.00 -> 15% off 299.00 = 44.85 -> 254.15
        Order.objects.create(
            user=self.user,
            asset=item_199,
            amount=item_199.price,
            status=Order.Status.PAID,
            download_enabled=True,
        )
        self.client.force_authenticate(user=self.user)
        res = self.client.get(f"/api/assets/{combo_449.slug}/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["combo_owned_value"], "199.00")
        self.assertEqual(res.data["combo_unowned_value"], "299.00")
        self.assertEqual(res.data["combo_proration_discount"], "44.85")
        self.assertEqual(res.data["user_effective_price"], "254.15")
