from decimal import Decimal
import re
from urllib.parse import quote
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.conf import settings
from django.db.models import Avg, Q
from django.utils import timezone
from rest_framework import serializers

from .combo_packs import (
    calculate_combo_pack_pricing,
    get_item_full_selling_price,
    user_has_combo_pack_access,
    user_owns_asset_or_pack,
)
from .early_access import get_cached_early_access_status
from .festival import calculate_festival_asset_price, get_live_festival_data
from .models import (
    AdminActivityLog,
    Asset,
    AssetFeatureAddon,
    AssetImage,
    BoardTemplate,
    Category,
    DownloadLog,
    EmailOTP,
    FestivalAssetPrice,
    FestivalSchedule,
    NotifyRequest,
    Order,
    Payment,
    Review,
    SiteSetting,
    SpecialAccessClaimRequest,
    SpecialAccessInviteLink,
    UpdateLog,
    UserAssetAddonUnlock,
    UserBoardUnlock,
    UserCustomBoard,
    UserProfile,
    UserSpecialAccess,
    Wishlist,
)
from .special_access import user_has_special_access


class UserSpecialAccessSerializer(serializers.ModelSerializer):
    granted_asset_titles = serializers.SerializerMethodField()
    granted_board_template_names = serializers.SerializerMethodField()

    class Meta:
        model = UserSpecialAccess
        fields = [
            "id",
            "is_all_access_free",
            "admin_note",
            "expires_at",
            "granted_assets",
            "granted_asset_titles",
            "granted_board_templates",
            "granted_board_template_names",
            "created_at",
            "updated_at",
        ]

    def get_granted_asset_titles(self, obj):
        try:
            return list(obj.granted_assets.values_list("title", flat=True))
        except Exception:
            return []

    def get_granted_board_template_names(self, obj):
        try:
            return list(obj.granted_board_templates.values_list("name", flat=True))
        except Exception:
            return []


class PublicUserSerializer(serializers.ModelSerializer):
    """Minimal user identity safe for public storefront payloads (no PII)."""

    class Meta:
        model = User
        fields = ["id", "username"]


class UserSerializer(serializers.ModelSerializer):
    date_joined = serializers.DateTimeField(read_only=True)
    paid_orders_count = serializers.IntegerField(read_only=True, default=0)
    special_access = serializers.SerializerMethodField()
    phone_number = serializers.CharField(required=False, allow_blank=True, max_length=20)
    new_password = serializers.CharField(required=False, allow_blank=True, write_only=True, min_length=8)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "phone_number",
            "is_staff",
            "is_active",
            "date_joined",
            "paid_orders_count",
            "special_access",
            "new_password",
        ]

    def validate_email(self, value):
        if value:
            norm_email = value.strip().lower()
            qs = User.objects.filter(email__iexact=norm_email)
            if self.instance:
                qs = qs.exclude(id=self.instance.id)
            if qs.exists():
                raise serializers.ValidationError("An account with this email address already exists.")
            return norm_email
        return value

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        phone = ""
        try:
            profile = getattr(instance, "profile", None) or UserProfile.objects.filter(user=instance).first()
            if profile and profile.phone_number:
                phone = profile.phone_number
        except Exception:
            pass
        if not phone:
            try:
                prev = instance.orders.exclude(customer_phone="").order_by("-id").first()
                if prev and prev.customer_phone:
                    phone = prev.customer_phone
            except Exception:
                pass
        ret["phone_number"] = phone
        return ret

    def update(self, instance, validated_data):
        phone_number = validated_data.pop("phone_number", None)
        new_password = validated_data.pop("new_password", None)

        user = super().update(instance, validated_data)

        if new_password:
            user.set_password(new_password)
            user.save(update_fields=["password"])

        if phone_number is not None:
            clean_digits = re.sub(r"\D", "", str(phone_number))
            clean_phone = clean_digits[-10:] if len(clean_digits) >= 10 else clean_digits
            profile, _ = UserProfile.objects.get_or_create(user=user)
            profile.phone_number = clean_phone
            profile.save(update_fields=["phone_number"])

        return user

    def get_special_access(self, obj):
        # Only staff administrators or the user themselves gets special_access in serialized output
        request = self.context.get("request")
        user = getattr(request, "user", None) if request else None
        if not user or not user.is_authenticated:
            return None
        if not user.is_staff and user.id != obj.id:
            return None
        try:
            access = getattr(obj, "special_access", None)
            if access:
                return UserSpecialAccessSerializer(access, context=self.context).data
        except Exception:
            pass
        return None


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    email = serializers.EmailField(required=True)
    phone_number = serializers.CharField(required=False, allow_blank=True, max_length=20)

    class Meta:
        model = User
        fields = ["id", "username", "email", "password", "phone_number", "first_name", "last_name"]

    def validate_email(self, value):
        norm_email = (value or "").strip().lower()
        if not norm_email:
            raise serializers.ValidationError("A valid email address is required.")
        if User.objects.filter(email__iexact=norm_email).exists():
            raise serializers.ValidationError("An account with this email address already exists.")
        return norm_email

    def validate_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages))
        return value

    def create(self, validated_data):
        password = validated_data.pop("password")
        phone_number = validated_data.pop("phone_number", "")
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        if phone_number:
            clean_digits = re.sub(r"\D", "", str(phone_number))
            clean_phone = clean_digits[-10:] if len(clean_digits) >= 10 else clean_digits
            profile, _ = UserProfile.objects.get_or_create(user=user)
            profile.phone_number = clean_phone
            profile.save(update_fields=["phone_number"])
        return user


OTP_PURPOSE_CHOICES = ("login", "signup", "reset", "profile_edit")


class SendOTPSerializer(serializers.Serializer):
    email = serializers.EmailField()
    purpose = serializers.ChoiceField(choices=OTP_PURPOSE_CHOICES, required=False, default="login")


class VerifyOTPSerializer(serializers.Serializer):
    email = serializers.EmailField()
    otp = serializers.RegexField(r"^\d{6}$", max_length=6, min_length=6)
    purpose = serializers.ChoiceField(choices=OTP_PURPOSE_CHOICES, required=False, default="login")
    username = serializers.CharField(max_length=150, required=False, allow_blank=True)
    password = serializers.CharField(min_length=8, required=False, allow_blank=True, write_only=True)
    phone_number = serializers.CharField(max_length=20, required=False, allow_blank=True)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)


class CategorySerializer(serializers.ModelSerializer):
    asset_count = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ["id", "name", "slug", "description", "icon", "is_active", "asset_count"]

    def get_asset_count(self, obj):
        base_count = int(getattr(obj, "asset_count", 0) or 0)
        if obj.slug == "nameboard":
            return base_count + BoardTemplate.objects.filter(published=True).count()
        return base_count


class AssetImageSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()

    class Meta:
        model = AssetImage
        fields = ["id", "image", "alt_text", "sort_order"]

    def get_image(self, obj):
        if not obj.image:
            return None
        try:
            url = obj.image.url
        except Exception:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(url) if request and not url.startswith(("http://", "https://")) else url


class AssetFeatureAddonSerializer(serializers.ModelSerializer):
    is_unlocked = serializers.SerializerMethodField()
    has_download_file = serializers.SerializerMethodField()

    class Meta:
        model = AssetFeatureAddon
        fields = [
            "id",
            "asset",
            "title",
            "slug",
            "version",
            "badge",
            "short_description",
            "description",
            "upgrade_price",
            "bundle_price_addition",
            "file_size",
            "is_active",
            "is_unlocked",
            "has_download_file",
            "created_at",
            "updated_at",
        ]

    def get_is_unlocked(self, obj):
        request = self.context.get("request")
        if not request or not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_staff or getattr(request.user, "is_superuser", False):
            return True
        return UserAssetAddonUnlock.objects.filter(user=request.user, addon=obj).exists()

    def get_has_download_file(self, obj):
        return bool(obj.download_file or obj.external_download_url or obj.google_drive_file_id or obj.private_download_key)


class UpdateLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = UpdateLog
        fields = ["id", "version", "changelog", "created_at"]


class ReviewSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    user_id = serializers.IntegerField(source="user.id", read_only=True)
    asset_title = serializers.CharField(source="asset.title", read_only=True)
    asset_slug = serializers.CharField(source="asset.slug", read_only=True)
    replied_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Review
        fields = [
            "id",
            "asset",
            "asset_title",
            "asset_slug",
            "user",
            "user_id",
            "rating",
            "comment",
            "is_approved",
            "admin_reply",
            "replied_at",
            "replied_by",
            "replied_by_name",
            "created_at",
        ]
        read_only_fields = ["user", "is_approved", "replied_at", "replied_by", "replied_by_name", "created_at"]

    def get_replied_by_name(self, obj):
        if obj.replied_by:
            return obj.replied_by.get_full_name() or obj.replied_by.username
        return None


class PublicReviewSerializer(ReviewSerializer):
    """Public review serializer stripping reviewer PII (email, phone, account flags)."""

    user = PublicUserSerializer(read_only=True)


class AssetListSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    average_rating = serializers.SerializerMethodField()
    discount_percent = serializers.SerializerMethodField()
    has_file = serializers.SerializerMethodField()
    savings_amount = serializers.SerializerMethodField()
    thumbnail = serializers.SerializerMethodField()
    review_count = serializers.SerializerMethodField()
    early_access_required_assets = serializers.SerializerMethodField()
    early_access_required_asset_titles = serializers.SerializerMethodField()
    user_is_eligible = serializers.SerializerMethodField()
    user_can_access_early = serializers.SerializerMethodField()
    user_has_early_discount = serializers.SerializerMethodField()
    user_effective_price = serializers.SerializerMethodField()
    user_discount_percent = serializers.SerializerMethodField()
    is_early_access_active = serializers.SerializerMethodField()
    user_early_access_pending = serializers.SerializerMethodField()
    prebooking_count = serializers.SerializerMethodField()
    user_has_prebooked = serializers.SerializerMethodField()
    prebooking_downloads_ready = serializers.SerializerMethodField()
    board_template = serializers.SerializerMethodField()
    user_owns_base = serializers.SerializerMethodField()
    user_requires_update = serializers.SerializerMethodField()
    combo_items = serializers.PrimaryKeyRelatedField(many=True, read_only=True)
    combo_board_templates = serializers.PrimaryKeyRelatedField(many=True, read_only=True)
    combo_required_assets = serializers.PrimaryKeyRelatedField(many=True, read_only=True)
    combo_required_asset_titles = serializers.SerializerMethodField()
    combo_items_summary = serializers.SerializerMethodField()
    combo_total_value = serializers.SerializerMethodField()
    combo_unowned_value = serializers.SerializerMethodField()
    combo_owned_value = serializers.SerializerMethodField()
    combo_savings_amount = serializers.SerializerMethodField()
    combo_proration_discount = serializers.SerializerMethodField()
    combo_owned_count = serializers.SerializerMethodField()
    combo_sold_count = serializers.SerializerMethodField()
    combo_slots_remaining = serializers.SerializerMethodField()
    combo_real_slots_remaining = serializers.SerializerMethodField()
    combo_user_qualifies_existing = serializers.SerializerMethodField()
    combo_existing_user_price_applied = serializers.SerializerMethodField()
    combo_buy_blocked_reason = serializers.SerializerMethodField()

    class Meta:
        model = Asset
        fields = [
            "id",
            "title",
            "slug",
            "category",
            "short_description",
            "simulator_type",
            "version",
            "file_size",
            "original_price",
            "price",
            "deal_is_open",
            "deal_title",
            "deal_badge",
            "deal_status_text",
            "deal_starts_at",
            "deal_ends_at",
            "discount_percent",
            "savings_amount",
            "is_free",
            "is_published",
            "is_featured",
            "is_upcoming",
            "coming_soon_banner_title",
            "coming_soon_message",
            "coming_soon_button_text",
            "coming_soon_badge",
            "coming_soon_status_text",
            "release_date",
            "early_access_enabled",
            "early_access_starts_at",
            "early_access_ends_at",
            "is_early_access_active",
            "early_access_has_access",
            "early_access_has_discount",
            "early_access_discount_percent",
            "early_access_price",
            "early_access_badge",
            "early_access_message",
            "early_access_required_assets",
            "early_access_required_asset_titles",
            "prebooking_enabled",
            "prebooking_price",
            "prebooking_badge",
            "prebooking_message",
            "prebooking_starts_at",
            "prebooking_ends_at",
            "prebooking_download_unlock_at",
            "prebooking_downloads_unlocked",
            "prebooking_slots",
            "prebooking_count",
            "user_has_prebooked",
            "prebooking_downloads_ready",
            "user_is_eligible",
            "user_can_access_early",
            "user_early_access_pending",
            "user_has_early_discount",
            "user_effective_price",
            "user_discount_percent",
            "thumbnail",
            "thumbnail_url",
            "gallery_image_urls",
            "media_gallery_urls",
            "has_file",
            "board_template",
            "board_template_id",
            "bundle_board_template_free",
            "allow_separate_board_purchase",
            "has_paid_update",
            "update_price",
            "paid_update_version",
            "update_notes",
            "distribution_stopped",
            "distribution_stopped_reason",
            "distribution_stopped_message",
            "distribution_stop_downloads",
            "festival_price",
            "festival_offer_enabled",
            "is_combo_pack",
            "combo_pass_type",
            "combo_items",
            "combo_board_templates",
            "combo_include_addons",
            "combo_include_board_templates",
            "combo_auto_grant_future_items",
            "combo_prorate_owned",
            "combo_proration_mode",
            "combo_remaining_discount_percent",
            "combo_min_prorated_price",
            "combo_max_buyers",
            "combo_manual_remaining_enabled",
            "combo_manual_remaining_slots",
            "combo_starts_at",
            "combo_ends_at",
            "combo_audience",
            "combo_existing_rule",
            "combo_required_assets",
            "combo_required_asset_titles",
            "combo_existing_user_price",
            "combo_sold_count",
            "combo_slots_remaining",
            "combo_real_slots_remaining",
            "combo_user_qualifies_existing",
            "combo_existing_user_price_applied",
            "combo_buy_blocked_reason",
            "combo_items_summary",
            "combo_total_value",
            "combo_unowned_value",
            "combo_owned_value",
            "combo_savings_amount",
            "combo_proration_discount",
            "combo_owned_count",
            "has_3d_preview",
            "preview_3d_models",
            "user_owns_base",
            "user_requires_update",
            "download_count",
            "average_rating",
            "review_count",
            "created_at",
        ]

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        admin_raw = bool(self.context.get("admin_raw"))
        update_price = getattr(instance, "update_price", None) or Decimal("0.00")
        has_update_fee = bool(getattr(instance, "has_paid_update", False) and update_price > Decimal("0.00"))
        regular_price = instance.price + (update_price if has_update_fee else Decimal("0.00"))

        if admin_raw:
            ret["price"] = f"{instance.price:.2f}"
            ret["base_price"] = f"{instance.price:.2f}"
            ret["regular_price"] = f"{regular_price:.2f}"
            ret["festival_offer_active"] = False
            ret["festival_badge"] = None
            ret["festival_ends_at"] = None
            ret["festival_discount_percent"] = 0
            ret["user_festival_offer_active"] = False
            return ret

        request = self.context.get("request")
        live_festival = get_live_festival_data(request=request)
        fest_price, fest_active, fest_meta = calculate_festival_asset_price(
            instance, regular_price, live_festival
        )

        if has_update_fee:
            ret["base_price"] = str(instance.price)
        ret["regular_price"] = f"{regular_price:.2f}"

        display_price = fest_price if fest_active else regular_price
        if fest_active or has_update_fee:
            ret["price"] = f"{display_price:.2f}"
            compare_price = (
                instance.original_price
                if (instance.original_price and instance.original_price > display_price)
                else regular_price
            )
            if fest_active and compare_price > display_price:
                ret["original_price"] = f"{compare_price:.2f}"
            if compare_price > display_price:
                ret["discount_percent"] = round(float((compare_price - display_price) / compare_price) * 100)
                ret["savings_amount"] = f"{compare_price - display_price:.2f}"
            else:
                ret["discount_percent"] = 0
                ret["savings_amount"] = "0.00"

        ea = get_cached_early_access_status(instance, request)
        ret["festival_offer_active"] = bool(fest_active)
        ret["festival_badge"] = fest_meta["festival_badge"] if fest_meta else None
        ret["festival_ends_at"] = fest_meta["festival_ends_at"] if fest_meta else None
        ret["festival_discount_percent"] = ret["discount_percent"] if fest_active else 0
        ret["user_festival_offer_active"] = bool(ea.get("festival_offer_active"))

        if getattr(instance, "is_combo_pack", False):
            user = getattr(request, "user", None) if request else None
            base_eff = Decimal(ea.get("effective_price") if ea else display_price)
            combo_info = calculate_combo_pack_pricing(instance, base_eff, user=user)
            ret["user_effective_price"] = f"{combo_info['effective_price']:.2f}"
            ret["combo_total_value"] = f"{combo_info['total_value']:.2f}"
            ret["combo_unowned_value"] = f"{combo_info['unowned_value']:.2f}"
            ret["combo_owned_value"] = f"{combo_info['owned_value']:.2f}"
            ret["combo_savings_amount"] = f"{combo_info['savings_vs_total']:.2f}"
            ret["combo_proration_discount"] = f"{combo_info['proration_discount']:.2f}"
            ret["combo_owned_count"] = len(combo_info["owned_ids"])
            ret["combo_sold_count"] = combo_info["sold_count"]
            ret["combo_slots_remaining"] = combo_info["slots_remaining"]
            is_staff_user = bool(user and user.is_authenticated and user.is_staff)
            if is_staff_user:
                ret["combo_real_slots_remaining"] = combo_info["real_slots_remaining"]
            else:
                ret.pop("combo_real_slots_remaining", None)
            ret["combo_user_qualifies_existing"] = combo_info["user_qualifies_existing"]
            ret["combo_existing_user_price_applied"] = combo_info["existing_user_price_applied"]
            ret["combo_buy_blocked_reason"] = combo_info["buy_blocked_reason"]

        return ret

    def _get_combo_pricing_cached(self, obj):
        cache = self.context.setdefault("_combo_pricing_cache", {})
        if obj.pk not in cache:
            request = self.context.get("request")
            user = getattr(request, "user", None) if request else None
            ea = get_cached_early_access_status(obj, request)
            cache[obj.pk] = calculate_combo_pack_pricing(obj, Decimal(ea.get("effective_price", obj.price)), user=user)
        return cache[obj.pk]

    def get_combo_items_summary(self, obj):
        if not getattr(obj, "is_combo_pack", False):
            return []
        request = self.context.get("request")
        user = getattr(request, "user", None) if request else None
        info = self._get_combo_pricing_cached(obj)
        owned_ids = info["owned_ids"]
        now = timezone.now()
        summary = []
        for item in info["items"]:
            thumb = item.thumbnail_url or ""
            if not thumb and item.thumbnail:
                try:
                    url = item.thumbnail.url
                    thumb = request.build_absolute_uri(url) if request and not url.startswith(("http://", "https://")) else url
                except Exception:
                    thumb = ""
            is_released_by_schedule = bool(item.release_date and now >= item.release_date)
            is_upcoming_effective = bool(item.is_upcoming and not is_released_by_schedule)
            summary.append({
                "id": item.id,
                "title": item.title,
                "slug": item.slug,
                "version": item.version,
                "price": f"{get_item_full_selling_price(item):.2f}",
                "thumbnail": thumb,
                "simulator_type": item.simulator_type,
                "is_upcoming": is_upcoming_effective,
                "release_date": item.release_date,
                "already_owned": item.id in owned_ids,
                "can_download": can_user_download_asset(request, item) if user and user.is_authenticated else False,
                "board_template": {
                    "id": item.board_template.id,
                    "name": item.board_template.name,
                } if item.board_template_id and getattr(item, "bundle_board_template_free", False) else None,
            })
        return summary

    def get_combo_total_value(self, obj):
        if not getattr(obj, "is_combo_pack", False):
            return "0.00"
        return f"{self._get_combo_pricing_cached(obj)['total_value']:.2f}"

    def get_combo_unowned_value(self, obj):
        if not getattr(obj, "is_combo_pack", False):
            return "0.00"
        return f"{self._get_combo_pricing_cached(obj)['unowned_value']:.2f}"

    def get_combo_owned_value(self, obj):
        if not getattr(obj, "is_combo_pack", False):
            return "0.00"
        return f"{self._get_combo_pricing_cached(obj)['owned_value']:.2f}"

    def get_combo_savings_amount(self, obj):
        if not getattr(obj, "is_combo_pack", False):
            return "0.00"
        return f"{self._get_combo_pricing_cached(obj)['savings_vs_total']:.2f}"

    def get_combo_proration_discount(self, obj):
        if not getattr(obj, "is_combo_pack", False):
            return "0.00"
        return f"{self._get_combo_pricing_cached(obj)['proration_discount']:.2f}"

    def get_combo_owned_count(self, obj):
        if not getattr(obj, "is_combo_pack", False):
            return 0
        return len(self._get_combo_pricing_cached(obj)["owned_ids"])

    def get_combo_required_asset_titles(self, obj):
        if not getattr(obj, "is_combo_pack", False):
            return []
        return [a.title for a in obj.combo_required_assets.all()]

    def get_combo_sold_count(self, obj):
        if not getattr(obj, "is_combo_pack", False):
            return 0
        return self._get_combo_pricing_cached(obj)["sold_count"]

    def get_combo_slots_remaining(self, obj):
        if not getattr(obj, "is_combo_pack", False):
            return None
        return self._get_combo_pricing_cached(obj)["slots_remaining"]

    def get_combo_real_slots_remaining(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None) if request else None
        if not (user and user.is_authenticated and user.is_staff):
            return None
        if not getattr(obj, "is_combo_pack", False):
            return None
        return self._get_combo_pricing_cached(obj)["real_slots_remaining"]

    def get_combo_user_qualifies_existing(self, obj):
        if not getattr(obj, "is_combo_pack", False):
            return False
        return self._get_combo_pricing_cached(obj)["user_qualifies_existing"]

    def get_combo_existing_user_price_applied(self, obj):
        if not getattr(obj, "is_combo_pack", False):
            return False
        return self._get_combo_pricing_cached(obj)["existing_user_price_applied"]

    def get_combo_buy_blocked_reason(self, obj):
        if not getattr(obj, "is_combo_pack", False):
            return ""
        return self._get_combo_pricing_cached(obj)["buy_blocked_reason"]

    def get_user_owns_base(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None) if request else None
        if not user or not user.is_authenticated:
            return False
        if obj.is_free:
            return True
        from .special_access import user_has_special_access
        if user_has_special_access(user, obj):
            return True
        if user_has_combo_pack_access(user, obj):
            return True
        return Order.objects.filter(
            user=user,
            asset=obj,
            status__in=[Order.Status.PAID, Order.Status.APPROVED],
        ).exclude(status=Order.Status.BLOCKED).exists()

    def get_user_requires_update(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None) if request else None
        if not user or not user.is_authenticated:
            return False
        has_access, requires_update = obj.check_user_update_access(user)
        return requires_update

    def get_average_rating(self, obj):
        if hasattr(obj, "avg_rating") and obj.avg_rating is not None:
            return round(float(obj.avg_rating), 1)
        rating = obj.reviews.filter(is_approved=True).aggregate(avg=Avg("rating"))["avg"]
        return round(float(rating), 1) if rating is not None else 0.0

    def get_review_count(self, obj):
        if hasattr(obj, "review_count") and obj.review_count is not None:
            return int(obj.review_count)
        return obj.reviews.filter(is_approved=True).count()

    def get_discount_percent(self, obj):
        if obj.is_free or not obj.original_price or obj.original_price <= obj.price:
            return 0
        return round(((obj.original_price - obj.price) / obj.original_price) * 100)

    def get_savings_amount(self, obj):
        if obj.is_free or not obj.original_price or obj.original_price <= obj.price:
            return "0.00"
        return f"{obj.original_price - obj.price:.2f}"

    def get_has_file(self, obj):
        return bool(obj.download_file or obj.external_download_url or obj.private_download_key or obj.google_drive_file_id)

    def get_thumbnail(self, obj):
        if obj.thumbnail_url:
            return obj.thumbnail_url
        if not obj.thumbnail:
            return None
        try:
            url = obj.thumbnail.url
        except Exception:
            return None
        if url.startswith("http://") or url.startswith("https://"):
            return url
        request = self.context.get("request")
        return request.build_absolute_uri(url) if request else url

    def get_early_access_required_assets(self, obj):
        try:
            return list(obj.early_access_required_assets.values_list("id", flat=True))
        except Exception:
            return []

    def get_early_access_required_asset_titles(self, obj):
        try:
            return list(obj.early_access_required_assets.values_list("title", flat=True))
        except Exception:
            return []

    def get_user_is_eligible(self, obj):
        ea = get_cached_early_access_status(obj, self.context.get("request"))
        return ea["is_eligible"]

    def get_user_can_access_early(self, obj):
        ea = get_cached_early_access_status(obj, self.context.get("request"))
        return ea["can_access_early"]

    def get_user_has_early_discount(self, obj):
        ea = get_cached_early_access_status(obj, self.context.get("request"))
        return ea["has_early_discount"]

    def get_user_effective_price(self, obj):
        ea = get_cached_early_access_status(obj, self.context.get("request"))
        return f"{ea['effective_price']:.2f}"

    def get_user_discount_percent(self, obj):
        ea = get_cached_early_access_status(obj, self.context.get("request"))
        return ea["discount_percent"]

    def get_is_early_access_active(self, obj):
        ea = get_cached_early_access_status(obj, self.context.get("request"))
        return ea["is_early_access_active"]

    def get_user_early_access_pending(self, obj):
        ea = get_cached_early_access_status(obj, self.context.get("request"))
        return ea["is_early_access_pending"]

    def get_prebooking_count(self, obj):
        if not getattr(obj, "prebooking_enabled", False):
            return 0
        return Order.objects.filter(
            asset=obj,
            status__in=[Order.Status.PAID, Order.Status.APPROVED],
        ).count()

    def get_user_has_prebooked(self, obj):
        if not getattr(obj, "is_upcoming", False):
            return False
        request = self.context.get("request")
        user = getattr(request, "user", None) if request else None
        if not user or not user.is_authenticated:
            return False
        if user_has_combo_pack_access(user, obj):
            return True
        return Order.objects.filter(
            user=user,
            asset=obj,
            status__in=[Order.Status.PAID, Order.Status.APPROVED],
            download_enabled=True,
        ).exists()

    def get_prebooking_downloads_ready(self, obj):
        if not getattr(obj, "is_upcoming", False):
            return True
        if getattr(obj, "prebooking_downloads_unlocked", False):
            return True
        now = timezone.now()
        unlock_at = getattr(obj, "prebooking_download_unlock_at", None)
        if unlock_at and now >= unlock_at:
            return True
        rel_date = getattr(obj, "release_date", None)
        if rel_date and now >= rel_date:
            return True
        return False

    def get_board_template(self, obj):
        if not getattr(obj, "board_template_id", None):
            return None
        bt = obj.board_template
        return {
            "id": bt.id,
            "name": bt.name,
            "category": bt.category,
            "price": str(bt.price),
            "is_paid": bt.is_paid,
            "target_texture_name": getattr(bt, "target_texture_name", "") or "",
            "is_bundled_free": getattr(obj, "bundle_board_template_free", False),
            "allow_separate_purchase": getattr(obj, "allow_separate_board_purchase", True),
        }


def can_user_download_asset(request, asset):
    """Return True if the request's authenticated user is eligible to download this asset."""
    user = getattr(request, "user", None) if request else None
    if not user or not user.is_authenticated:
        return False
    is_staff = bool(getattr(user, "is_staff", False) or getattr(user, "is_superuser", False))
    # Explicit BLOCKED order immediately revokes download access.
    if Order.objects.filter(user=user, asset=asset, status=Order.Status.BLOCKED).exists():
        return False

    if asset.distribution_stopped and asset.distribution_stop_downloads and not is_staff:
        return False

    update_price = asset.update_price or Decimal("0.00")
    if asset.has_paid_update and update_price > Decimal("0.00"):
        _has_access, requires_update = asset.check_user_update_access(user)
        if requires_update:
            return False

    if asset.is_free and (not asset.distribution_stopped or is_staff):
        return True
    from .special_access import user_has_special_access
    if user_has_special_access(user, asset):
        return True

    has_paid_order = Order.objects.filter(
        user=user,
        asset=asset,
        status__in=[Order.Status.PAID, Order.Status.APPROVED],
    ).exclude(status=Order.Status.BLOCKED).exists()

    if not has_paid_order and not user_has_combo_pack_access(user, asset):
        return False

    if asset.is_upcoming:
        now = timezone.now()
        downloads_ready = (
            asset.prebooking_downloads_unlocked
            or (asset.prebooking_download_unlock_at and now >= asset.prebooking_download_unlock_at)
            or (asset.release_date and now >= asset.release_date)
        )
        ea_status = get_cached_early_access_status(asset, request)
        if ea_status["can_access_early"]:
            downloads_ready = True
        return downloads_ready

    return True


class AssetDetailSerializer(AssetListSerializer):
    images = AssetImageSerializer(many=True, read_only=True)
    reviews = serializers.SerializerMethodField()
    updates = UpdateLogSerializer(many=True, read_only=True)
    can_download = serializers.SerializerMethodField()
    addons = serializers.SerializerMethodField()
    bundle_price = serializers.SerializerMethodField()

    class Meta(AssetListSerializer.Meta):
        fields = AssetListSerializer.Meta.fields + [
            "description",
            "preview_video_url",
            "requirements",
            "installation_steps",
            "changelog",
            "manual_url",
            "manual_content",
            "images",
            "reviews",
            "updates",
            "can_download",
            "addons",
            "bundle_price",
            "updated_at",
        ]

    def get_addons(self, obj):
        active_addons = obj.addons.filter(is_active=True).order_by("created_at")
        return AssetFeatureAddonSerializer(active_addons, many=True, context=self.context).data

    def get_bundle_price(self, obj):
        ea = get_cached_early_access_status(obj, self.context.get("request"))
        addons_total = sum(
            (addon.bundle_price_addition for addon in obj.addons.filter(is_active=True)),
            Decimal("0.00"),
        )
        return f"{ea['effective_price'] + addons_total:.2f}"

    def get_reviews(self, obj):
        approved = obj.reviews.filter(is_approved=True).select_related("user", "replied_by")
        return PublicReviewSerializer(approved, many=True, context=self.context).data

    def get_can_download(self, obj):
        return can_user_download_asset(self.context.get("request"), obj)


class AssetWriteSerializer(serializers.ModelSerializer):
    early_access_required_assets = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Asset.objects.all(),
        required=False,
    )
    combo_items = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Asset.objects.all(),
        required=False,
    )
    combo_required_assets = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Asset.objects.all(),
        required=False,
    )
    combo_board_templates = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=BoardTemplate.objects.all(),
        required=False,
    )

    class Meta:
        model = Asset
        fields = "__all__"

    @staticmethod
    def _parse_m2m_values(raw_items, numeric_only=True):
        import json
        cleaned = []
        for item in raw_items:
            if isinstance(item, str):
                val_str = item.strip()
                if val_str.startswith("[") and val_str.endswith("]"):
                    try:
                        parsed = json.loads(val_str)
                        if isinstance(parsed, list):
                            for x in parsed:
                                sx = str(x).strip()
                                if sx and (not numeric_only or sx.isdigit()):
                                    cleaned.append(sx)
                            continue
                    except Exception:
                        pass
                if "," in val_str:
                    for p in val_str.split(","):
                        sp = p.strip().strip("[]'\"")
                        if sp and (not numeric_only or sp.isdigit()):
                            cleaned.append(sp)
                else:
                    sp = val_str.strip("[]'\"")
                    if sp and (not numeric_only or sp.isdigit()):
                        cleaned.append(sp)
            elif isinstance(item, int):
                cleaned.append(str(item))
        return cleaned

    def to_internal_value(self, data):
        m2m_fields = (
            ("early_access_required_assets", True),
            ("combo_items", True),
            ("combo_required_assets", True),
            ("combo_board_templates", False),
        )
        if hasattr(data, "getlist"):
            copied = None
            for field_name, numeric_only in m2m_fields:
                if field_name in data:
                    cleaned = self._parse_m2m_values(data.getlist(field_name), numeric_only=numeric_only)
                    if copied is None:
                        copied = data.copy()
                    copied.setlist(field_name, cleaned)
            if copied is not None:
                data = copied
        elif isinstance(data, dict):
            copied = None
            for field_name, numeric_only in m2m_fields:
                if field_name in data and isinstance(data[field_name], str):
                    cleaned = self._parse_m2m_values([data[field_name]], numeric_only=numeric_only)
                    if copied is None:
                        copied = data.copy()
                    copied[field_name] = [int(x) for x in cleaned] if numeric_only else cleaned
            if copied is not None:
                data = copied

        # Parse JSON string for preview_3d_models if submitted via FormData
        if hasattr(data, "get") and "preview_3d_models" in data and isinstance(data.get("preview_3d_models"), str):
            import json
            raw_3d = data.get("preview_3d_models", "").strip()
            data = data.copy()
            try:
                parsed_3d = json.loads(raw_3d) if raw_3d else []
                data["preview_3d_models"] = json.dumps(parsed_3d) if hasattr(data, "setlist") else parsed_3d
            except Exception:
                pass

        # Convert empty strings for datetime fields to None
        for dt_field in (
            "release_date",
            "early_access_starts_at",
            "early_access_ends_at",
            "deal_starts_at",
            "deal_ends_at",
            "prebooking_starts_at",
            "prebooking_ends_at",
            "prebooking_download_unlock_at",
            "combo_starts_at",
            "combo_ends_at",
            "update_released_at",
        ):
            if dt_field in data:
                val = data.get(dt_field) if hasattr(data, "get") else data[dt_field]
                if not val or val == "" or str(val).lower() == "null":
                    if hasattr(data, "copy"):
                        data = data.copy()
                    data[dt_field] = None

        # Convert empty strings for optional decimal/numeric fields to None or 0
        for num_field in ("prebooking_price", "early_access_price", "update_price", "festival_price"):
            if num_field in data:
                val = data.get(num_field) if hasattr(data, "get") else data[num_field]
                if val == "" or val is None or str(val).lower() == "null":
                    if hasattr(data, "copy"):
                        data = data.copy()
                    data[num_field] = None

        if "prebooking_slots" in data:
            val = data.get("prebooking_slots") if hasattr(data, "get") else data["prebooking_slots"]
            if val == "" or val is None:
                if hasattr(data, "copy"):
                    data = data.copy()
                data["prebooking_slots"] = 0


        return super().to_internal_value(data)


class BoardTemplateSerializer(serializers.ModelSerializer):
    background_image_url = serializers.CharField(required=False, allow_blank=True)
    can_customize = serializers.SerializerMethodField()
    is_unlocked = serializers.SerializerMethodField()
    unlocked_via_asset = serializers.SerializerMethodField()
    bundled_with_assets = serializers.SerializerMethodField()
    allow_separate_purchase = serializers.SerializerMethodField()

    class Meta:
        model = BoardTemplate
        fields = [
            "id",
            "name",
            "category",
            "description",
            "base_width",
            "base_height",
            "background_image",
            "background_image_url",
            "target_texture_name",
            "allow_user_edit_texture_name",
            "is_paid",
            "price",
            "published",
            "fields",
            "fixed_graphics",
            "variations",
            "quick_presets",
            "can_customize",
            "is_unlocked",
            "unlocked_via_asset",
            "bundled_with_assets",
            "allow_separate_purchase",
            "created_at",
            "updated_at",
        ]

    def get_can_customize(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None) if request else None
        return obj.can_user_customize(user)

    def get_is_unlocked(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None) if request else None
        return obj.can_user_customize(user)

    def get_allow_separate_purchase(self, obj):
        if obj.assets.filter(is_published=True, allow_separate_board_purchase=False).exists():
            return False
        return True

    def get_unlocked_via_asset(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None) if request else None
        if not user or not user.is_authenticated or not obj.is_paid:
            return None
        from .models import Order
        order = Order.objects.filter(
            user=user,
            asset__board_template=obj,
            asset__bundle_board_template_free=True,
            status__in=[Order.Status.APPROVED, Order.Status.PAID],
            download_enabled=True,
        ).select_related("asset").first()
        if order and order.asset:
            return {
                "id": order.asset.id,
                "title": order.asset.title,
                "slug": order.asset.slug,
            }
        return None

    def get_bundled_with_assets(self, obj):
        assets = obj.assets.filter(is_published=True)
        return [
            {
                "id": a.id,
                "title": a.title,
                "slug": a.slug,
                "price": str(a.price),
                "bundle_free": a.bundle_board_template_free,
                "allow_separate_purchase": getattr(a, "allow_separate_board_purchase", True),
            }
            for a in assets
        ]


class UserCustomBoardSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    template_details = BoardTemplateSerializer(source="template", read_only=True)
    template = serializers.PrimaryKeyRelatedField(queryset=BoardTemplate.objects.all())

    class Meta:
        model = UserCustomBoard
        fields = [
            "id",
            "user",
            "template",
            "template_details",
            "title",
            "custom_field_values",
            "preview_image_url",
            "saved_at",
            "created_at",
        ]
        read_only_fields = ["id", "user", "saved_at", "created_at"]

    def validate_preview_image_url(self, value):
        url = (value or "").strip()
        if not url:
            return ""
        lower = url.lower()
        if lower.startswith(("https://", "http://", "data:image/")) or (lower.startswith("/") and not lower.startswith("//")):
            return url
        raise serializers.ValidationError("Unsupported preview image URL scheme.")


class OrderSerializer(serializers.ModelSerializer):
    asset = AssetListSerializer(read_only=True)
    asset_id = serializers.PrimaryKeyRelatedField(source="asset", queryset=Asset.objects.all(), write_only=True, required=False, allow_null=True)
    board_template = BoardTemplateSerializer(read_only=True)
    board_template_id = serializers.PrimaryKeyRelatedField(source="board_template", queryset=BoardTemplate.objects.all(), write_only=True, required=False, allow_null=True)
    asset_addon = AssetFeatureAddonSerializer(read_only=True)
    asset_addon_id = serializers.PrimaryKeyRelatedField(source="asset_addon", queryset=AssetFeatureAddon.objects.all(), write_only=True, required=False, allow_null=True)
    order_type = serializers.CharField(read_only=True)
    is_bundle = serializers.BooleanField(read_only=True)
    unlocked_addons = serializers.SerializerMethodField()
    user = UserSerializer(read_only=True)
    order_id = serializers.CharField(source="provider_order_id", read_only=True)
    download_enabled = serializers.SerializerMethodField()
    manual_payment = serializers.SerializerMethodField()
    payment_session_id = serializers.SerializerMethodField()
    payment_provider = serializers.SerializerMethodField()
    razorpay_order_id = serializers.SerializerMethodField()
    razorpay_key_id = serializers.SerializerMethodField()
    cashfree_mode = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_id",
            "order_type",
            "is_bundle",
            "user",
            "asset",
            "asset_id",
            "asset_addon",
            "asset_addon_id",
            "unlocked_addons",
            "board_template",
            "board_template_id",
            "amount",
            "currency",
            "status",
            "provider_order_id",
            "utr",
            "payer_name",
            "customer_phone",
            "payment_submitted_at",
            "download_enabled",
            "manual_payment",
            "payment_session_id",
            "payment_provider",
            "razorpay_order_id",
            "razorpay_key_id",
            "cashfree_mode",
            "created_at",
        ]
        read_only_fields = ["amount", "currency", "status", "provider_order_id", "utr", "payer_name", "payment_submitted_at", "download_enabled", "manual_payment", "payment_session_id", "payment_provider", "razorpay_order_id", "razorpay_key_id", "cashfree_mode", "created_at"]

    def get_download_enabled(self, obj):
        if obj.status == Order.Status.BLOCKED or not obj.download_enabled:
            return False
        if obj.asset_addon:
            return obj.status in [Order.Status.PAID, Order.Status.APPROVED]
        if obj.board_template:
            return obj.status in [Order.Status.PAID, Order.Status.APPROVED]
        return (obj.asset.is_free if obj.asset else False) or obj.status in [Order.Status.PAID, Order.Status.APPROVED]

    def get_unlocked_addons(self, obj):
        if not obj.asset:
            return []
        user = obj.user
        if not user or not user.is_authenticated:
            return []
        unlocked_ids = UserAssetAddonUnlock.objects.filter(
            user=user, addon__asset=obj.asset
        ).values_list("addon_id", flat=True)
        addons = obj.asset.addons.filter(id__in=unlocked_ids, is_active=True)
        return AssetFeatureAddonSerializer(addons, many=True, context=self.context).data

    def get_manual_payment(self, obj):
        payment = getattr(obj, "payment", None)
        if payment and payment.provider == Payment.Provider.CASHFREE:
            return None
        if self.get_download_enabled(obj):
            return None
        upi_id = getattr(settings, "MANUAL_UPI_ID", "")
        if not upi_id:
            return None
        payee_name = getattr(settings, "MANUAL_UPI_PAYEE_NAME", "MSTS-GJS Production Store")
        note = f"Order {obj.provider_order_id or obj.id}"
        return {
            "upi_id": upi_id,
            "payee_vpa": upi_id,
            "payee_name": payee_name,
            "transaction_note": note,
            "amount": str(obj.amount),
            "currency": obj.currency,
            "qr_data": f"upi://pay?pa={quote(upi_id)}&pn={quote(payee_name)}&am={obj.amount}&cu={quote(obj.currency)}&tn={quote(note)}",
            "upi_uri": f"upi://pay?pa={quote(upi_id)}&pn={quote(payee_name)}&am={obj.amount}&cu={quote(obj.currency)}&tn={quote(note)}",
            "instructions": "Pay the exact amount by UPI, then submit the UTR / transaction ID for admin verification.",
        }

    def get_payment_session_id(self, obj):
        payment = getattr(obj, "payment", None)
        if not payment or payment.provider != Payment.Provider.CASHFREE:
            return ""
        return payment.raw_response.get("payment_session_id", "")

    def get_payment_provider(self, obj):
        payment = getattr(obj, "payment", None)
        return payment.provider if payment else ""

    def get_razorpay_order_id(self, obj):
        payment = getattr(obj, "payment", None)
        if not payment or payment.provider != Payment.Provider.RAZORPAY:
            return ""
        return payment.raw_response.get("id", "") or payment.provider_payment_id

    def get_razorpay_key_id(self, obj):
        payment = getattr(obj, "payment", None)
        if not payment or payment.provider != Payment.Provider.RAZORPAY:
            return ""
        return getattr(settings, "RAZORPAY_KEY_ID", "")

    def get_cashfree_mode(self, obj):
        return getattr(settings, "CASHFREE_ENVIRONMENT", "sandbox").lower()


class AdminOrderSerializer(serializers.ModelSerializer):
    asset = AssetListSerializer(read_only=True)
    board_template = BoardTemplateSerializer(read_only=True)
    user = UserSerializer(read_only=True)
    order_id = serializers.CharField(source="provider_order_id", read_only=True)
    download_enabled = serializers.BooleanField(required=False)
    status = serializers.ChoiceField(choices=Order.Status.choices, required=False)
    block_reason = serializers.CharField(max_length=255, required=False, allow_blank=True)
    admin_notes = serializers.CharField(required=False, allow_blank=True)
    blocked_at = serializers.DateTimeField(read_only=True)
    payment_provider = serializers.SerializerMethodField()
    payment_details = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_id",
            "user",
            "asset",
            "board_template",
            "amount",
            "currency",
            "status",
            "provider_order_id",
            "payment_provider",
            "payment_details",
            "utr",
            "payer_name",
            "customer_phone",
            "payment_submitted_at",
            "download_enabled",
            "block_reason",
            "admin_notes",
            "blocked_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "order_id",
            "user",
            "asset",
            "amount",
            "currency",
            "provider_order_id",
            "payment_provider",
            "payment_details",
            "utr",
            "payer_name",
            "payment_submitted_at",
            "blocked_at",
            "created_at",
            "updated_at",
        ]

    def get_payment_provider(self, obj):
        payment = getattr(obj, "payment", None)
        return payment.provider if payment else ""

    def get_payment_details(self, obj):
        payment = getattr(obj, "payment", None)
        if not payment:
            return None
        return {
            "provider": payment.provider,
            "provider_payment_id": payment.provider_payment_id,
            "status": payment.status,
        }


class PaymentVerifySerializer(serializers.Serializer):
    order_id = serializers.CharField(max_length=64)
    utr = serializers.CharField(required=False, allow_blank=True, min_length=6, max_length=80)
    payer_name = serializers.CharField(required=False, allow_blank=True, max_length=160)
    razorpay_payment_id = serializers.CharField(required=False, allow_blank=True, max_length=120)
    razorpay_order_id = serializers.CharField(required=False, allow_blank=True, max_length=120)
    razorpay_signature = serializers.CharField(required=False, allow_blank=True, max_length=255)


class DownloadLogSerializer(serializers.ModelSerializer):
    asset = AssetListSerializer(read_only=True)
    user = UserSerializer(read_only=True)

    class Meta:
        model = DownloadLog
        fields = ["id", "asset", "user", "ip_address", "downloaded_at"]


class WishlistSerializer(serializers.ModelSerializer):
    asset = AssetListSerializer(read_only=True)
    asset_id = serializers.PrimaryKeyRelatedField(source="asset", queryset=Asset.objects.all(), write_only=True)
    download_enabled = serializers.SerializerMethodField()

    class Meta:
        model = Wishlist
        fields = ["id", "asset", "asset_id", "download_enabled", "created_at"]
        read_only_fields = ["created_at"]

    def get_download_enabled(self, obj):
        return can_user_download_asset(self.context.get("request"), obj.asset)


class NotifyRequestSerializer(serializers.ModelSerializer):
    asset = AssetListSerializer(read_only=True)
    user = UserSerializer(read_only=True)

    class Meta:
        model = NotifyRequest
        fields = ["id", "asset", "user", "email", "created_at"]
        read_only_fields = ["asset", "user", "email", "created_at"]


class AdminActivityLogSerializer(serializers.ModelSerializer):
    actor = UserSerializer(read_only=True)

    class Meta:
        model = AdminActivityLog
        fields = ["id", "actor", "action", "target_type", "target_id", "message", "created_at"]


class SiteSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteSetting
        fields = [
            "hero_image_url",
            "hero_slideshow_urls",
            "hero_image_alt",
            "popup_enabled",
            "popup_title",
            "popup_message",
            "popup_button_text",
            "popup_button_url",
            "scroller_enabled",
            "scroller_message",
            "maintenance_mode",
            "maintenance_title",
            "maintenance_message",
            "maintenance_estimated_end",
            "maintenance_bypass_token",
            "desktop_app_download_url",
            "desktop_app_version",
            "desktop_app_enabled",
            "board_studio_enabled",
            "enable_3d_viewer",
            "festival_theme_enabled",
            "festival_theme_type",
            "festival_title",
            "festival_subtitle",
            "festival_badge",
            "festival_button_text",
            "festival_button_url",
            "festival_effect",
            "festival_banner_image",
            "festival_discount_percent",
            "festival_announcement_bar",
            "festival_popup_card",
            "festival_schedule_enabled",
            "festival_starts_at",
            "festival_ends_at",
            "festival_apply_discount_to_prices",
            "special_access_email_subject",
            "special_access_email_heading",
            "special_access_email_body",
            "special_access_email_footer",
            "updated_at",
        ]
        read_only_fields = ["updated_at"]

    def to_internal_value(self, data):
        for dt_field in ("festival_starts_at", "festival_ends_at"):
            if dt_field in data:
                val = data.get(dt_field) if hasattr(data, "get") else data[dt_field]
                if not val or val == "" or str(val).lower() == "null":
                    if hasattr(data, "copy"):
                        data = data.copy()
                    data[dt_field] = None
        return super().to_internal_value(data)

    def validate(self, attrs):
        starts_at = attrs.get("festival_starts_at", getattr(self.instance, "festival_starts_at", None))
        ends_at = attrs.get("festival_ends_at", getattr(self.instance, "festival_ends_at", None))
        schedule_enabled = attrs.get(
            "festival_schedule_enabled",
            getattr(self.instance, "festival_schedule_enabled", False),
        )
        if schedule_enabled and starts_at and ends_at and ends_at <= starts_at:
            raise serializers.ValidationError(
                {"festival_ends_at": "Festival end date & time must be after the start date & time."}
            )
        return attrs


class SpecialAccessInviteLinkSerializer(serializers.ModelSerializer):
    granted_asset_titles = serializers.SerializerMethodField()
    granted_asset_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        required=False,
    )
    granted_board_template_names = serializers.SerializerMethodField()
    granted_board_template_ids = serializers.ListField(
        child=serializers.CharField(),
        write_only=True,
        required=False,
    )
    is_valid = serializers.SerializerMethodField()
    is_expired = serializers.SerializerMethodField()
    is_exhausted = serializers.SerializerMethodField()
    pending_requests_count = serializers.SerializerMethodField()
    approved_requests_count = serializers.SerializerMethodField()

    class Meta:
        model = SpecialAccessInviteLink
        fields = [
            "id",
            "token",
            "title",
            "mode",
            "is_all_access_free",
            "granted_assets",
            "granted_asset_ids",
            "granted_asset_titles",
            "granted_board_templates",
            "granted_board_template_ids",
            "granted_board_template_names",
            "max_uses",
            "uses_count",
            "access_expires_at",
            "link_expires_at",
            "admin_note",
            "is_active",
            "is_valid",
            "is_expired",
            "is_exhausted",
            "pending_requests_count",
            "approved_requests_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["token", "created_at", "updated_at"]
        extra_kwargs = {
            "uses_count": {"required": False},
        }

    def get_granted_asset_titles(self, obj):
        try:
            return list(obj.granted_assets.values_list("title", flat=True))
        except Exception:
            return []

    def get_granted_board_template_names(self, obj):
        try:
            return list(obj.granted_board_templates.values_list("name", flat=True))
        except Exception:
            return []

    def get_is_valid(self, obj):
        return obj.is_valid()

    def get_is_expired(self, obj):
        return obj.is_expired()

    def get_is_exhausted(self, obj):
        return obj.is_exhausted()

    def get_pending_requests_count(self, obj):
        try:
            return obj.requests.filter(status="PENDING").count()
        except Exception:
            return 0

    def get_approved_requests_count(self, obj):
        try:
            return obj.requests.filter(status="APPROVED").count()
        except Exception:
            return 0

    def create(self, validated_data):
        asset_ids = validated_data.pop("granted_asset_ids", None)
        board_ids = validated_data.pop("granted_board_template_ids", None)
        validated_data.pop("granted_assets", None)
        validated_data.pop("granted_board_templates", None)
        link = SpecialAccessInviteLink.objects.create(**validated_data)
        if asset_ids is not None:
            link.granted_assets.set(Asset.objects.filter(id__in=asset_ids))
        if board_ids is not None:
            link.granted_board_templates.set(BoardTemplate.objects.filter(id__in=board_ids))
        return link

    def update(self, instance, validated_data):
        asset_ids = validated_data.pop("granted_asset_ids", None)
        board_ids = validated_data.pop("granted_board_template_ids", None)
        validated_data.pop("granted_assets", None)
        validated_data.pop("granted_board_templates", None)
        instance = super().update(instance, validated_data)
        if asset_ids is not None:
            instance.granted_assets.set(Asset.objects.filter(id__in=asset_ids))
        if board_ids is not None:
            instance.granted_board_templates.set(BoardTemplate.objects.filter(id__in=board_ids))
        return instance


class SpecialAccessClaimRequestSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    invite_link_title = serializers.CharField(source="invite_link.title", read_only=True)
    invite_link_token = serializers.CharField(source="invite_link.token", read_only=True)
    invite_link_mode = serializers.CharField(source="invite_link.mode", read_only=True)
    invite_is_all_access = serializers.BooleanField(source="invite_link.is_all_access_free", read_only=True)
    invite_granted_asset_ids = serializers.SerializerMethodField()
    invite_granted_asset_titles = serializers.SerializerMethodField()
    invite_granted_board_template_ids = serializers.SerializerMethodField()
    invite_granted_board_template_names = serializers.SerializerMethodField()
    invite_access_expires_at = serializers.DateTimeField(source="invite_link.access_expires_at", read_only=True)

    class Meta:
        model = SpecialAccessClaimRequest
        fields = [
            "id",
            "invite_link",
            "invite_link_title",
            "invite_link_token",
            "invite_link_mode",
            "invite_is_all_access",
            "invite_granted_asset_ids",
            "invite_granted_asset_titles",
            "invite_granted_board_template_ids",
            "invite_granted_board_template_names",
            "invite_access_expires_at",
            "user",
            "user_note",
            "status",
            "admin_note",
            "reviewed_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["invite_link", "user", "status", "reviewed_at", "created_at", "updated_at"]

    def get_invite_granted_asset_ids(self, obj):
        try:
            return list(obj.invite_link.granted_assets.values_list("id", flat=True))
        except Exception:
            return []

    def get_invite_granted_asset_titles(self, obj):
        try:
            return list(obj.invite_link.granted_assets.values_list("title", flat=True))
        except Exception:
            return []

    def get_invite_granted_board_template_ids(self, obj):
        try:
            return list(obj.invite_link.granted_board_templates.values_list("id", flat=True))
        except Exception:
            return []

    def get_invite_granted_board_template_names(self, obj):
        try:
            return list(obj.invite_link.granted_board_templates.values_list("name", flat=True))
        except Exception:
            return []


class FestivalAssetPriceSerializer(serializers.ModelSerializer):
    asset_title = serializers.CharField(source="asset.title", read_only=True)
    asset_slug = serializers.CharField(source="asset.slug", read_only=True)
    asset_regular_price = serializers.DecimalField(source="asset.price", max_digits=10, decimal_places=2, read_only=True)
    asset_original_price = serializers.DecimalField(source="asset.original_price", max_digits=10, decimal_places=2, read_only=True)
    asset_is_free = serializers.BooleanField(source="asset.is_free", read_only=True)

    class Meta:
        model = FestivalAssetPrice
        fields = [
            "id",
            "asset",
            "asset_title",
            "asset_slug",
            "asset_regular_price",
            "asset_original_price",
            "asset_is_free",
            "festival_price",
            "is_included",
        ]


class FestivalScheduleSerializer(serializers.ModelSerializer):
    asset_prices = FestivalAssetPriceSerializer(many=True, read_only=True)
    status_label = serializers.SerializerMethodField()

    class Meta:
        model = FestivalSchedule
        fields = [
            "id",
            "name",
            "is_active",
            "starts_at",
            "ends_at",
            "priority",
            "theme_type",
            "title",
            "subtitle",
            "badge",
            "button_text",
            "button_url",
            "effect",
            "banner_image",
            "discount_percent",
            "apply_discount_to_prices",
            "announcement_bar",
            "popup_card",
            "status_label",
            "asset_prices",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at", "status_label", "asset_prices"]

    def get_status_label(self, obj):
        if not obj.is_active:
            return "paused"
        now = timezone.now()
        if now < obj.starts_at:
            return "upcoming"
        if now >= obj.ends_at:
            return "ended"
        return "live"

    def validate(self, attrs):
        starts_at = attrs.get("starts_at", getattr(self.instance, "starts_at", None))
        ends_at = attrs.get("ends_at", getattr(self.instance, "ends_at", None))
        if starts_at and ends_at and ends_at <= starts_at:
            raise serializers.ValidationError({"ends_at": "End date & time must be later than Start date & time."})

        raw_items = None
        if isinstance(self.initial_data, dict) and "asset_prices" in self.initial_data:
            raw_items = self.initial_data.get("asset_prices")
            if raw_items is not None and not isinstance(raw_items, list):
                raise serializers.ValidationError({"asset_prices": "asset_prices must be a list."})
            cleaned_items = []
            for entry in raw_items or []:
                if not isinstance(entry, dict) or entry.get("asset") in (None, ""):
                    continue
                try:
                    asset_id = int(entry["asset"])
                except (TypeError, ValueError):
                    raise serializers.ValidationError({"asset_prices": "Each item must specify a valid asset id."})
                raw_fp = entry.get("festival_price")
                if raw_fp in ("", None) or str(raw_fp).lower() == "null":
                    fp_val = None
                else:
                    try:
                        fp_val = Decimal(str(raw_fp))
                    except Exception:
                        raise serializers.ValidationError({"asset_prices": f"Invalid festival_price for asset {asset_id}."})
                    if fp_val < Decimal("0.00"):
                        raise serializers.ValidationError({"asset_prices": "Festival price cannot be negative."})
                cleaned_items.append(
                    {
                        "asset_id": asset_id,
                        "festival_price": fp_val,
                        "is_included": bool(entry.get("is_included", True)),
                    }
                )
            self._validated_asset_prices = cleaned_items
        return attrs

    def _sync_asset_prices(self, schedule):
        items = getattr(self, "_validated_asset_prices", None)
        if items is None:
            return
        valid_asset_ids = set(Asset.objects.filter(id__in=[i["asset_id"] for i in items]).values_list("id", flat=True))
        for item in items:
            aid = item["asset_id"]
            if aid not in valid_asset_ids:
                continue
            FestivalAssetPrice.objects.update_or_create(
                festival=schedule,
                asset_id=aid,
                defaults={
                    "festival_price": item["festival_price"],
                    "is_included": item["is_included"],
                },
            )

    def create(self, validated_data):
        schedule = super().create(validated_data)
        self._sync_asset_prices(schedule)
        return schedule

    def update(self, instance, validated_data):
        schedule = super().update(instance, validated_data)
        self._sync_asset_prices(schedule)
        return schedule


