from datetime import timedelta
from decimal import Decimal
from django.contrib.auth.models import User
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .early_access import calculate_early_access_status
from .models import Asset, Category, SiteSetting, UserSpecialAccess
from .serializers import AssetDetailSerializer, AssetWriteSerializer
from .views import send_special_access_email


class StoreTimersAndSpecialAccessTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="railfan",
            email="railfan@example.com",
            password="password123",
        )
        self.category = Category.objects.create(
            name="Trains",
            slug="trains",
            description="Train packs",
        )

    def test_asset_timer_fields_serialization_and_sanitization(self):
        now = timezone.now()
        asset = Asset.objects.create(
            title="Vande Bharat Express",
            slug="vande-bharat-express",
            category=self.category,
            short_description="VB Pack",
            description="Full VB Pack",
            is_free=False,
            original_price=Decimal("499.00"),
            price=Decimal("349.00"),
            is_upcoming=True,
            release_date=now + timedelta(days=5),
            deal_is_open=True,
            deal_starts_at=now + timedelta(hours=2),
            deal_ends_at=now + timedelta(days=3),
            prebooking_enabled=True,
            prebooking_price=Decimal("249.00"),
            prebooking_starts_at=now - timedelta(hours=1),
            prebooking_ends_at=now + timedelta(days=2),
            prebooking_download_unlock_at=now + timedelta(days=4),
        )

        serialized = AssetDetailSerializer(asset).data
        self.assertIsNotNone(serialized["deal_starts_at"])
        self.assertIsNotNone(serialized["deal_ends_at"])
        self.assertIsNotNone(serialized["prebooking_starts_at"])
        self.assertIsNotNone(serialized["prebooking_ends_at"])
        self.assertIsNotNone(serialized["release_date"])

        # Verify active prebooking window applies prebooking_price
        ea_active = calculate_early_access_status(asset, self.user)
        self.assertTrue(ea_active["is_prebooking"])
        self.assertEqual(ea_active["effective_price"], Decimal("249.00"))

        # Verify future prebooking_starts_at keeps prebooking closed until start time
        asset.prebooking_starts_at = now + timedelta(hours=5)
        asset.save()
        ea_pending = calculate_early_access_status(asset, self.user)
        self.assertFalse(ea_pending["is_prebooking"])
        self.assertEqual(ea_pending["effective_price"], Decimal("349.00"))

        # Verify past prebooking_ends_at closes prebooking
        asset.prebooking_starts_at = now - timedelta(days=2)
        asset.prebooking_ends_at = now - timedelta(hours=1)
        asset.save()
        ea_closed = calculate_early_access_status(asset, self.user)
        self.assertFalse(ea_closed["is_prebooking"])
        self.assertEqual(ea_closed["effective_price"], Decimal("349.00"))

        # Verify AssetWriteSerializer cleans empty strings to None for new timer fields
        write_ser = AssetWriteSerializer(
            instance=asset,
            data={
                "deal_starts_at": "",
                "deal_ends_at": "",
                "prebooking_starts_at": "",
                "prebooking_ends_at": "",
            },
            partial=True,
        )
        self.assertTrue(write_ser.is_valid(), write_ser.errors)
        updated = write_ser.save()
        self.assertIsNone(updated.deal_starts_at)
        self.assertIsNone(updated.deal_ends_at)
        self.assertIsNone(updated.prebooking_starts_at)
        self.assertIsNone(updated.prebooking_ends_at)

    def test_special_access_email_template_rendering(self):
        setting = SiteSetting.load()
        setting.special_access_email_subject = "VIP Access for {username}"
        setting.special_access_email_body = "Hello {username}, unlocked: {granted_items} ({access_type})"
        setting.save()

        access = UserSpecialAccess.objects.create(
            user=self.user,
            is_all_access_free=True,
        )
        ok, err = send_special_access_email(self.user, access)
        self.assertTrue(ok, err)

    def test_special_access_invite_link_request_and_approval(self):
        from rest_framework.test import APIClient
        from .models import SpecialAccessInviteLink

        admin = User.objects.create_superuser(
            username="admin_link_tester",
            email="admin@example.com",
            password="password123",
        )
        client = APIClient()

        client.force_authenticate(user=admin)
        create_res = client.post(
            "/api/admin/special-access-links/",
            {
                "title": "Vande Bharat Friend Access",
                "mode": "APPROVAL",
                "is_all_access_free": True,
                "max_uses": 2,
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, 201, create_res.data)
        token = create_res.data["token"]
        self.assertTrue(token.startswith("gjs-vip-"))

        client.force_authenticate(user=self.user)
        detail_res = client.get(f"/api/special-access/link/{token}/")
        self.assertEqual(detail_res.status_code, 200)
        self.assertTrue(detail_res.data["is_valid"])

        claim_res = client.post(
            f"/api/special-access/link/{token}/claim/",
            {"user_note": "Hi, I am your friend from WhatsApp"},
            format="json",
        )
        self.assertEqual(claim_res.status_code, 200)
        self.assertEqual(claim_res.data["status"], "PENDING")
        req_id = claim_res.data["my_request"]["id"]

        client.force_authenticate(user=admin)
        approve_res = client.post(
            f"/api/admin/special-access-requests/{req_id}/approve/",
            {"send_email_notification": True},
            format="json",
        )
        self.assertEqual(approve_res.status_code, 200, approve_res.data)
        self.assertEqual(approve_res.data["status"], "APPROVED")

        self.user.refresh_from_db()
        self.assertTrue(self.user.special_access.is_all_access_free)
        link_obj = SpecialAccessInviteLink.objects.get(token=token)
        self.assertEqual(link_obj.uses_count, 1)

    def test_special_access_link_update_and_rotate_token(self):
        from .models import SpecialAccessInviteLink

        admin = User.objects.create_superuser(
            username="admin_rotator",
            email="rotator@example.com",
            password="password123",
        )
        client = APIClient()
        client.force_authenticate(user=admin)

        link = SpecialAccessInviteLink.objects.create(
            title="Initial Title",
            mode="APPROVAL",
            is_all_access_free=True,
            max_uses=5,
            uses_count=2,
        )
        old_token = link.token

        # 1. Update link details
        patch_res = client.patch(
            f"/api/admin/special-access-links/{link.id}/",
            {"title": "Updated Title", "uses_count": 0, "max_uses": 10},
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200, patch_res.data)
        link.refresh_from_db()
        self.assertEqual(link.title, "Updated Title")
        self.assertEqual(link.uses_count, 0)
        self.assertEqual(link.max_uses, 10)

        # 2. Rotate token
        rotate_res = client.post(f"/api/admin/special-access-links/{link.id}/rotate_token/")
        self.assertEqual(rotate_res.status_code, 200, rotate_res.data)
        new_token = rotate_res.data["token"]
        self.assertNotEqual(old_token, new_token)
        self.assertTrue(new_token.startswith("gjs-vip-"))

    def test_special_access_disapprove_all_and_approve_disapproving_others(self):
        from .models import SpecialAccessInviteLink, SpecialAccessClaimRequest

        admin = User.objects.create_superuser(
            username="admin_disapprover",
            email="disapprover@example.com",
            password="password123",
        )
        user1 = User.objects.create_user(username="candidate1", password="password123")
        user2 = User.objects.create_user(username="candidate2", password="password123")
        user3 = User.objects.create_user(username="candidate3", password="password123")

        link = SpecialAccessInviteLink.objects.create(
            title="Exclusive Link",
            mode="APPROVAL",
            is_all_access_free=True,
            max_uses=1,
        )

        req1 = SpecialAccessClaimRequest.objects.create(invite_link=link, user=user1, status="PENDING")
        req2 = SpecialAccessClaimRequest.objects.create(invite_link=link, user=user2, status="PENDING")
        req3 = SpecialAccessClaimRequest.objects.create(invite_link=link, user=user3, status="PENDING")

        client = APIClient()
        client.force_authenticate(user=admin)

        # Approve user1 and auto-disapprove all others
        approve_res = client.post(
            f"/api/admin/special-access-requests/{req1.id}/approve/",
            {"disapprove_all_others": True, "send_email_notification": False},
            format="json",
        )
        self.assertEqual(approve_res.status_code, 200)
        req1.refresh_from_db()
        req2.refresh_from_db()
        req3.refresh_from_db()

        self.assertEqual(req1.status, "APPROVED")
        self.assertEqual(req2.status, "REJECTED")
        self.assertEqual(req3.status, "REJECTED")

        # Test revoking user1's approved claim
        revoke_res = client.post(
            f"/api/admin/special-access-requests/{req1.id}/reject/",
            {"admin_note": "Revoked due to policy violation"},
            format="json",
        )
        self.assertEqual(revoke_res.status_code, 200)
        req1.refresh_from_db()
        self.assertEqual(req1.status, "REJECTED")
        user1.refresh_from_db()
        self.assertFalse(user1.special_access.is_all_access_free)


