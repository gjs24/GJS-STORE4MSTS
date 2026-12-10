from decimal import Decimal

from django.conf import settings
from django.core.validators import FileExtensionValidator, MinValueValidator, MaxValueValidator
from django.db import models
from django.db.models.signals import post_save
from django.dispatch import receiver
from django.utils.text import slugify
from django.utils import timezone

from .storage import RawAssetStorage


class Category(models.Model):
    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=140, unique=True, blank=True)
    description = models.TextField(blank=True)
    icon = models.CharField(max_length=80, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Asset(models.Model):
    class SimulatorType(models.TextChoices):
        MSTS = "MSTS", "MSTS"
        OPEN_RAILS = "OPEN_RAILS", "Open Rails"
        BOTH = "BOTH", "MSTS + Open Rails"

    title = models.CharField(max_length=180)
    slug = models.SlugField(max_length=200, unique=True, blank=True)
    category = models.ForeignKey(Category, related_name="assets", on_delete=models.PROTECT)
    description = models.TextField(blank=True, default="")
    short_description = models.CharField(max_length=260, blank=True, default="")
    simulator_type = models.CharField(max_length=20, choices=SimulatorType.choices, default=SimulatorType.BOTH)
    version = models.CharField(max_length=40, default="1.0.0", blank=True)
    file_size = models.CharField(max_length=40, blank=True, default="")
    original_price = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    price = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    deal_is_open = models.BooleanField(default=False)
    deal_title = models.CharField(max_length=120, default="Launch Offer", blank=True)
    deal_badge = models.CharField(max_length=60, default="Limited Time", blank=True)
    deal_status_text = models.CharField(max_length=160, blank=True)
    deal_starts_at = models.DateTimeField(blank=True, null=True)
    deal_ends_at = models.DateTimeField(blank=True, null=True)
    is_free = models.BooleanField(default=True)
    is_published = models.BooleanField(default=True)
    is_featured = models.BooleanField(default=False)
    is_upcoming = models.BooleanField(default=False)
    coming_soon_banner_title = models.CharField(max_length=180, blank=True)
    coming_soon_message = models.TextField(blank=True)
    coming_soon_button_text = models.CharField(max_length=60, default="Notify Me", blank=True)
    coming_soon_badge = models.CharField(max_length=40, default="COMING SOON", blank=True)
    coming_soon_status_text = models.CharField(max_length=120, default="Release Date: To Be Announced", blank=True)
    release_date = models.DateTimeField(blank=True, null=True)
    early_access_enabled = models.BooleanField(default=False)
    early_access_starts_at = models.DateTimeField(blank=True, null=True)
    early_access_ends_at = models.DateTimeField(blank=True, null=True)
    early_access_has_access = models.BooleanField(default=False)
    early_access_has_discount = models.BooleanField(default=False)
    early_access_discount_percent = models.PositiveIntegerField(
        default=0,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    early_access_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("0.00"),
        blank=True,
        null=True,
    )
    early_access_required_assets = models.ManyToManyField(
        "self",
        blank=True,
        symmetrical=False,
        related_name="early_access_unlocked_assets",
    )
    early_access_badge = models.CharField(max_length=60, default="VIP Early Access", blank=True)
    early_access_message = models.TextField(blank=True)
    prebooking_enabled = models.BooleanField(default=False)
    prebooking_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        default=None,
    )
    prebooking_badge = models.CharField(max_length=60, default="PRE-BOOKING OPEN", blank=True)
    prebooking_message = models.TextField(
        blank=True,
        default="Pre-book your copy now to lock in exclusive launch pricing and guarantee day-one access!",
    )
    prebooking_starts_at = models.DateTimeField(blank=True, null=True)
    prebooking_ends_at = models.DateTimeField(blank=True, null=True)
    prebooking_download_unlock_at = models.DateTimeField(blank=True, null=True)
    prebooking_downloads_unlocked = models.BooleanField(default=False)
    prebooking_slots = models.PositiveIntegerField(default=0, blank=True)
    thumbnail = models.ImageField(upload_to="assets/thumbnails/", blank=True, null=True)
    thumbnail_url = models.URLField(blank=True)
    gallery_image_urls = models.TextField(blank=True)
    preview_video_url = models.URLField(blank=True)
    media_gallery_urls = models.TextField(blank=True)
    requirements = models.TextField(blank=True)
    installation_steps = models.TextField(blank=True)
    changelog = models.TextField(blank=True)
    manual_url = models.URLField(
        blank=True,
        default="",
        help_text="Direct link to official PDF/online user manual or Google Drive guide",
    )
    manual_content = models.TextField(
        blank=True,
        default="",
        help_text="Markdown user manual, driving controls guide, and operations documentation",
    )
    download_file = models.FileField(
        upload_to="assets/files/",
        blank=True,
        null=True,
        storage=RawAssetStorage(),
        validators=[FileExtensionValidator(["zip", "rar", "7z"])],
    )
    external_download_url = models.URLField(blank=True)
    private_download_key = models.CharField(max_length=500, blank=True)
    google_drive_file_id = models.CharField(max_length=200, blank=True)
    board_template = models.ForeignKey(
        "BoardTemplate",
        related_name="assets",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        help_text="Associated Board Template for trainset",
    )
    bundle_board_template_free = models.BooleanField(
        default=False,
        help_text="Bundle associated board template for free when user purchases this asset at single price",
    )
    allow_separate_board_purchase = models.BooleanField(
        default=True,
        help_text="Allow customers to buy this board template separately or show the separate buy option on this asset",
    )
    has_paid_update = models.BooleanField(
        default=False,
        help_text="Require existing owners of previous versions to pay the update fee to download this updated version",
    )
    update_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("0.00"),
        help_text="Upgrade price for past purchasers (e.g. ₹10.00). New users pay the full Asset Price.",
    )
    paid_update_version = models.CharField(
        max_length=20,
        blank=True,
        default="",
        help_text="The version string of this paid update (e.g. 2.0.0). Defaults to the asset version if blank.",
    )
    update_notes = models.TextField(
        blank=True,
        default="",
        help_text="Changelog or features added in this paid update shown to existing owners",
    )
    update_released_at = models.DateTimeField(
        blank=True,
        null=True,
        help_text="Timestamp when this paid update was activated. Orders placed after this date get the update automatically.",
    )
    distribution_stopped = models.BooleanField(
        default=False,
        help_text="Stop new purchases and distribution for this product while keeping its catalog page visible.",
    )
    distribution_stopped_reason = models.CharField(
        max_length=120,
        blank=True,
        default="Distribution Stopped",
        help_text="Short status badge shown on cards and the product page when distribution is stopped.",
    )
    distribution_stopped_message = models.TextField(
        blank=True,
        default="New purchases for this product are temporarily paused by the creator.",
        help_text="Detailed customer notice shown on the product page when distribution is stopped.",
    )
    distribution_stop_downloads = models.BooleanField(
        default=False,
        help_text="Also pause downloads for existing owners while distribution is stopped.",
    )
    festival_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        blank=True,
        null=True,
        validators=[MinValueValidator(Decimal("0.00"))],
        help_text="Optional pre-defined festival selling price (INR) when a festival offer is active.",
    )
    is_combo_pack = models.BooleanField(
        default=False,
        db_index=True,
        help_text="Mark this product as a Combo Pack / Pass bundling multiple store products at a single price.",
    )
    combo_pass_type = models.CharField(
        max_length=20,
        choices=[("COMBO", "Combo Pack"), ("PASS", "Season / VIP Pass")],
        default="COMBO",
        help_text="Display style: Combo Pack or Season / VIP Pass.",
    )
    combo_items = models.ManyToManyField(
        "self",
        symmetrical=False,
        blank=True,
        related_name="included_in_packs",
        help_text="Products included in this Combo Pack / Pass (supports both released and upcoming products).",
    )
    combo_board_templates = models.ManyToManyField(
        "BoardTemplate",
        blank=True,
        related_name="included_in_packs",
        help_text="Optional extra Board Studio templates unlocked with this Combo Pack / Pass.",
    )
    combo_include_addons = models.BooleanField(
        default=True,
        help_text="Automatically unlock active feature add-ons for bundled products.",
    )
    combo_include_board_templates = models.BooleanField(
        default=True,
        help_text="Automatically unlock linked Board Studio templates of bundled products.",
    )
    combo_auto_grant_future_items = models.BooleanField(
        default=True,
        help_text="If enabled, existing buyers of this Pass automatically unlock new items added to it later.",
    )
    combo_prorate_owned = models.BooleanField(
        default=False,
        help_text="Automatically deduct a proportional loyalty credit for bundled items the user already owns.",
    )
    combo_proration_mode = models.CharField(
        max_length=30,
        choices=[
            ("NONE", "Fixed Pack Price"),
            ("REMAINING_VALUE_PERCENT", "Remaining Value - Admin Discount %"),
            ("COUNT_SPLIT", "Equal Count Split (Legacy)"),
        ],
        default="NONE",
        help_text="How pricing is adjusted when a customer already owns some items in this Combo Pack.",
    )
    combo_remaining_discount_percent = models.PositiveIntegerField(
        default=0,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
        help_text="Discount percentage (0-100%) applied to the remaining unowned items when proration mode is REMAINING_VALUE_PERCENT.",
    )
    combo_min_prorated_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(Decimal("0.00"))],
        help_text="Minimum payable price (INR) when smart proration is enabled.",
    )
    combo_max_buyers = models.PositiveIntegerField(
        default=0,
        help_text="Maximum number of buyers allowed for this Pass/Combo (0 = unlimited).",
    )
    combo_manual_remaining_enabled = models.BooleanField(
        default=False,
        help_text="Enable manual remaining slots display override without affecting real sales revenue.",
    )
    combo_manual_remaining_slots = models.PositiveIntegerField(
        blank=True,
        null=True,
        help_text="Manual remaining slots shown to buyers when override is enabled (e.g. 6 out of 10).",
    )
    combo_starts_at = models.DateTimeField(
        blank=True,
        null=True,
        help_text="Optional start date & time when this Pass/Combo opens for purchase.",
    )
    combo_ends_at = models.DateTimeField(
        blank=True,
        null=True,
        help_text="Optional end date & time when this Pass/Combo closes.",
    )
    combo_audience = models.CharField(
        max_length=20,
        choices=[
            ("ALL", "Everyone (New & Existing)"),
            ("EXISTING_ONLY", "Existing Buyers Only"),
            ("NEW_ONLY", "New Users Only"),
        ],
        default="ALL",
        help_text="Control whether this Pass/Combo is open to everyone, existing buyers only, or new users only.",
    )
    combo_existing_rule = models.CharField(
        max_length=25,
        choices=[
            ("ANY_PURCHASE", "Any Previous Store Purchase"),
            ("ANY_PACK_ITEM", "Owns At Least 1 Pack Item"),
            ("SPECIFIC_ASSETS", "Owns Specific Selected Products"),
        ],
        default="ANY_PACK_ITEM",
        help_text="How existing buyers are verified for access or special pricing.",
    )
    combo_required_assets = models.ManyToManyField(
        "self",
        symmetrical=False,
        blank=True,
        related_name="required_for_packs",
        help_text="Specific products required to qualify as an existing buyer when rule is SPECIFIC_ASSETS.",
    )
    combo_existing_user_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        blank=True,
        null=True,
        validators=[MinValueValidator(Decimal("0.00"))],
        help_text="Optional special selling price (INR) for qualifying existing buyers while new users pay the standard price.",
    )
    has_3d_preview = models.BooleanField(
        default=False,
        help_text="Enable interactive 3D / 360° preview for this product.",
    )
    preview_3d_models = models.JSONField(
        default=list,
        blank=True,
        help_text="List of 3D (.glb) or 360° turntable variants for interactive product exploration.",
    )
    download_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_featured", "-created_at"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.title)
        if not (self.file_size or "").strip():
            self.file_size = "Included Individually" if self.is_combo_pack else "Digital Download"
        if not (self.version or "").strip():
            self.version = "1.0.0"
        self.is_free = (self.price or Decimal("0.00")) <= Decimal("0.00")
        if self.has_paid_update:
            if not self.update_released_at:
                self.update_released_at = timezone.now()
            elif self.pk:
                orig = Asset.objects.filter(pk=self.pk).values("paid_update_version", "version").first()
                if orig:
                    if orig.get("paid_update_version") != self.paid_update_version or orig.get("version") != self.version:
                        self.update_released_at = timezone.now()
        else:
            self.update_released_at = None
        super().save(*args, **kwargs)

    def check_user_update_access(self, user):
        """
        Returns (has_access: bool, requires_update: bool)
        """
        if not user or not user.is_authenticated:
            return False, False

        # Explicit complimentary all-access granted via Special Access
        try:
            special_access = getattr(user, "special_access", None)
            if special_access and special_access.is_active() and special_access.is_all_access_free:
                return True, False
        except Exception:
            pass

        # Check if user owns base product (paid/approved non-blocked order, directly or via Combo Pack)
        has_paid_base = self.orders.filter(
            user=user,
            status__in=["PAID", "APPROVED"],
            download_enabled=True,
        ).exclude(status="BLOCKED").exists()

        if not has_paid_base:
            has_paid_pack = Order.objects.filter(
                user=user,
                asset__is_combo_pack=True,
                asset__combo_items=self,
                status__in=["PAID", "APPROVED"],
                download_enabled=True,
            ).exclude(status="BLOCKED").exists()
            if not has_paid_pack:
                return False, False

        # User owns the product. Does the product require a paid update?
        update_price = self.update_price or Decimal("0.00")
        if not self.has_paid_update or update_price <= Decimal("0.00"):
            return True, False

        effective_version = (self.paid_update_version or self.version or "").strip()
        if not effective_version:
            return True, False

        clean_v = effective_version.lstrip("vV")

        # Has the user unlocked this update version?
        unlock_qs = self.user_update_unlocks.filter(user=user)
        if unlock_qs.filter(
            models.Q(version=effective_version)
            | models.Q(version=f"v{clean_v}")
            | models.Q(version=clean_v)
        ).exists():
            return True, False

        # Did the user buy the asset (or a Combo Pack containing it) AFTER the update was released?
        if self.update_released_at and (
            self.orders.filter(
                user=user,
                status__in=["PAID", "APPROVED"],
                created_at__gte=self.update_released_at,
            ).exclude(order_type="UPGRADE").exclude(status="BLOCKED").exists()
            or Order.objects.filter(
                user=user,
                asset__is_combo_pack=True,
                asset__combo_items=self,
                status__in=["PAID", "APPROVED"],
                created_at__gte=self.update_released_at,
            ).exclude(status="BLOCKED").exists()
        ):
            # Auto-unlock for new buyers who purchased after update release
            self.user_update_unlocks.get_or_create(user=user, version=effective_version)
            return True, False

        # Combo Pack / Season Pass owners with auto-grant future items (or when no release cutoff is set) get updates unlocked
        if Order.objects.filter(
            user=user,
            asset__is_combo_pack=True,
            asset__combo_items=self,
            status__in=["PAID", "APPROVED"],
            download_enabled=True,
        ).filter(
            models.Q(asset__combo_auto_grant_future_items=True) | models.Q(created_at__gte=self.update_released_at)
            if self.update_released_at
            else models.Q()
        ).exclude(status="BLOCKED").exists():
            self.user_update_unlocks.get_or_create(user=user, version=effective_version)
            return True, False

        # Otherwise, this is an existing buyer who needs to pay the update fee!
        return False, True

    def __str__(self):
        return self.title


class AssetImage(models.Model):
    asset = models.ForeignKey(Asset, related_name="images", on_delete=models.CASCADE)
    image = models.ImageField(upload_to="assets/screenshots/")
    alt_text = models.CharField(max_length=180, blank=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "id"]


class AssetFile(models.Model):
    asset = models.ForeignKey(Asset, related_name="files", on_delete=models.CASCADE)
    file = models.FileField(upload_to="assets/files/", storage=RawAssetStorage(), validators=[FileExtensionValidator(["zip", "rar", "7z"])])
    version = models.CharField(max_length=40)
    file_size = models.CharField(max_length=40)
    is_active = models.BooleanField(default=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.asset.title} v{self.version}"


class AssetFeatureAddon(models.Model):
    asset = models.ForeignKey(
        Asset,
        related_name="addons",
        on_delete=models.CASCADE,
        help_text="Parent asset this feature addon belongs to",
    )
    title = models.CharField(max_length=180, help_text="e.g. V2.0 Realistic Sound & 3D Interior Pack")
    slug = models.SlugField(max_length=200, blank=True)
    version = models.CharField(max_length=40, default="2.0.0")
    badge = models.CharField(max_length=60, default="NEW FEATURE", blank=True)
    short_description = models.CharField(max_length=260, blank=True)
    description = models.TextField(blank=True)

    # Pricing
    upgrade_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("10.00"),
        help_text="Price for customers who already own the base asset (e.g. ₹10.00)",
    )
    bundle_price_addition = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("10.00"),
        help_text="Amount added to base asset price for new customers buying the complete bundle",
    )

    # Files & Downloads
    download_file = models.FileField(
        upload_to="assets/addons/",
        blank=True,
        null=True,
        storage=RawAssetStorage(),
        validators=[FileExtensionValidator(["zip", "rar", "7z"])],
    )
    external_download_url = models.URLField(blank=True)
    google_drive_file_id = models.CharField(max_length=200, blank=True)
    private_download_key = models.CharField(max_length=500, blank=True)
    file_size = models.CharField(max_length=40, blank=True)

    is_active = models.BooleanField(default=True)
    download_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["created_at"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(f"{self.asset.slug}-{self.title}")
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.asset.title} - {self.title} (v{self.version})"



class BoardTemplate(models.Model):
    id = models.CharField(max_length=100, primary_key=True, help_text="Unique slug ID e.g. amrit-bharat-led-1024")
    name = models.CharField(max_length=180)
    category = models.CharField(max_length=80, default="LED_MATRIX")
    description = models.TextField(blank=True)
    base_width = models.PositiveIntegerField(default=1024)
    base_height = models.PositiveIntegerField(default=1024)
    background_image = models.ImageField(upload_to="assets/board_templates/", blank=True, null=True)
    background_image_url = models.TextField(blank=True, default="", help_text="Background image URL or data URI")
    target_texture_name = models.CharField(
        max_length=120,
        blank=True,
        default="",
        help_text="Target texture filename required by MSTS/Open Rails 3D model, e.g. VB_NAME.dds",
    )
    allow_user_edit_texture_name = models.BooleanField(
        default=False,
        help_text="Allow regular users to customize/rename the export texture filename in editor",
    )
    is_paid = models.BooleanField(default=False)
    price = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    published = models.BooleanField(default=True)
    fields = models.JSONField(default=list, blank=True, help_text="LED text slot definitions")
    fixed_graphics = models.JSONField(default=list, blank=True, help_text="Fixed graphics, borders, bolts, IR crests")
    variations = models.JSONField(default=list, blank=True, help_text="Style variations for this template designed by admin")
    quick_presets = models.JSONField(default=list, blank=True, help_text="Quick preset train names and values designed by admin")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["is_paid", "name"]

    def __str__(self):
        return f"{self.name} ({'Paid: ₹' + str(self.price) if self.is_paid else 'Free'})"

    def can_user_customize(self, user):
        if not self.is_paid:
            return True
        if not user or not user.is_authenticated:
            return False
        if user.is_staff or user.is_superuser:
            return True
        from .special_access import user_has_special_access
        if user_has_special_access(user, board_template=self):
            return True
        if UserBoardUnlock.objects.filter(user=user, template=self).exists():
            return True
        from .models import Order
        if Order.objects.filter(
            user=user,
            asset__board_template=self,
            asset__bundle_board_template_free=True,
            status__in=[Order.Status.APPROVED, Order.Status.PAID],
            download_enabled=True,
        ).exists():
            return True
        return Order.objects.filter(
            user=user,
            asset__is_combo_pack=True,
            status__in=[Order.Status.APPROVED, Order.Status.PAID],
            download_enabled=True,
        ).filter(
            models.Q(asset__combo_board_templates=self)
            | models.Q(
                asset__combo_include_board_templates=True,
                asset__combo_items__board_template=self,
                asset__combo_items__bundle_board_template_free=True,
            )
        ).exists()


class UserBoardUnlock(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="board_unlocks", on_delete=models.CASCADE)
    template = models.ForeignKey(BoardTemplate, related_name="unlocks", on_delete=models.CASCADE)
    order = models.ForeignKey("Order", related_name="board_unlocks", on_delete=models.SET_NULL, null=True, blank=True)
    unlocked_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ["user", "template"]
        ordering = ["-unlocked_at"]

    def __str__(self):
        return f"{self.user.username} unlocked {self.template.name}"


class UserCustomBoard(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="custom_boards", on_delete=models.CASCADE)
    template = models.ForeignKey(BoardTemplate, related_name="custom_boards", on_delete=models.CASCADE)
    title = models.CharField(max_length=180, default="My Custom Board")
    custom_field_values = models.JSONField(default=dict, blank=True)
    preview_image_url = models.TextField(blank=True, default="")
    saved_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-saved_at"]

    def __str__(self):
        return f"{self.title} ({self.user.username} - {self.template.id})"


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        VERIFICATION_PENDING = "VERIFICATION_PENDING", "Verification Pending"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"
        PAID = "PAID", "Paid"
        FAILED = "FAILED", "Failed"
        EXPIRED = "EXPIRED", "Expired"
        REFUNDED = "REFUNDED", "Refunded"
        BLOCKED = "BLOCKED", "Blocked / Revoked"

    class OrderType(models.TextChoices):
        BASE = "BASE", "Base Asset"
        UPGRADE = "UPGRADE", "Feature Add-on Upgrade"
        BUNDLE = "BUNDLE", "Complete Bundle"

    order_type = models.CharField(max_length=20, choices=OrderType.choices, default=OrderType.BASE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="orders", on_delete=models.CASCADE)
    asset = models.ForeignKey(Asset, related_name="orders", on_delete=models.PROTECT, null=True, blank=True)
    asset_addon = models.ForeignKey(
        AssetFeatureAddon,
        related_name="orders",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        help_text="Associated feature add-on or upgrade pack",
    )
    board_template = models.ForeignKey(BoardTemplate, related_name="orders", on_delete=models.SET_NULL, null=True, blank=True)
    is_bundle = models.BooleanField(default=False, help_text="True if this order bundles base asset with its feature add-ons")
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=8, default="INR")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    provider_order_id = models.CharField(max_length=160, blank=True)
    utr = models.CharField(max_length=80, blank=True, null=True, unique=True)
    payer_name = models.CharField(max_length=160, blank=True)
    customer_phone = models.CharField(
        max_length=20,
        blank=True,
        default="",
        help_text="Customer 10-digit mobile number for Cashfree payment gateway & invoice"
    )
    payment_submitted_at = models.DateTimeField(blank=True, null=True)
    download_enabled = models.BooleanField(default=False)
    block_reason = models.CharField(max_length=255, blank=True, default="")
    admin_notes = models.TextField(blank=True, default="")
    blocked_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "asset"],
                condition=models.Q(status="PAID", asset__isnull=False, asset_addon__isnull=True, order_type="BASE"),
                name="one_paid_order_per_user_asset",
            ),
            models.UniqueConstraint(
                fields=["user", "asset", "order_type"],
                condition=models.Q(status="PAID", asset__isnull=False, order_type="UPGRADE"),
                name="one_paid_upgrade_order_per_user_asset",
            ),
            models.UniqueConstraint(
                fields=["user", "asset_addon"],
                condition=models.Q(status="PAID", asset_addon__isnull=False),
                name="one_paid_order_per_user_asset_addon",
            ),
            models.UniqueConstraint(
                fields=["user", "board_template"],
                condition=models.Q(status="PAID", board_template__isnull=False),
                name="one_paid_order_per_user_board_template",
            ),
        ]

    def __str__(self):
        item_title = (
            f"{self.asset.title} [{self.asset_addon.title}]"
            if self.asset and self.asset_addon
            else (
                self.asset_addon.title
                if self.asset_addon
                else (self.asset.title if self.asset else (self.board_template.name if self.board_template else f"Order #{self.id}"))
            )
        )
        return f"Order #{self.id} - {item_title} ({self.status})"


class UserAssetAddonUnlock(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="addon_unlocks", on_delete=models.CASCADE)
    addon = models.ForeignKey(AssetFeatureAddon, related_name="user_unlocks", on_delete=models.CASCADE)
    order = models.ForeignKey(Order, related_name="addon_unlocks", on_delete=models.SET_NULL, null=True, blank=True)
    unlocked_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-unlocked_at"]
        constraints = [
            models.UniqueConstraint(fields=["user", "addon"], name="unique_user_addon_unlock")
        ]

    def __str__(self):
        return f"{self.user.username} - {self.addon.title}"


class UserAssetUpdateUnlock(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="asset_update_unlocks", on_delete=models.CASCADE)
    asset = models.ForeignKey(Asset, related_name="user_update_unlocks", on_delete=models.CASCADE)
    version = models.CharField(max_length=40, blank=True, default="")
    order = models.ForeignKey(Order, related_name="update_unlocks", on_delete=models.SET_NULL, null=True, blank=True)
    unlocked_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-unlocked_at"]
        constraints = [
            models.UniqueConstraint(fields=["user", "asset", "version"], name="unique_user_asset_update_unlock")
        ]

    def __str__(self):
        return f"{self.user.username} unlocked {self.asset.title} v{self.version}"


class Payment(models.Model):
    class Provider(models.TextChoices):
        MANUAL = "MANUAL", "Manual"
        CASHFREE = "CASHFREE", "Cashfree"
        RAZORPAY = "RAZORPAY", "Razorpay"

    order = models.OneToOneField(Order, related_name="payment", on_delete=models.CASCADE)
    provider = models.CharField(max_length=20, choices=Provider.choices, default=Provider.MANUAL)
    provider_payment_id = models.CharField(max_length=180, blank=True)
    provider_signature = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=40, default="created")
    raw_response = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class DownloadLog(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="download_logs", on_delete=models.CASCADE)
    asset = models.ForeignKey(Asset, related_name="download_logs", on_delete=models.CASCADE)
    ip_address = models.GenericIPAddressField(blank=True, null=True)
    user_agent = models.CharField(max_length=255, blank=True)
    downloaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-downloaded_at"]


class FestivalSchedule(models.Model):
    name = models.CharField(max_length=160)
    is_active = models.BooleanField(default=True)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    priority = models.PositiveSmallIntegerField(
        default=10,
        help_text="Higher priority wins when multiple schedules overlap.",
    )
    theme_type = models.CharField(max_length=40, default="diwali")
    title = models.CharField(max_length=200, blank=True, default="")
    subtitle = models.CharField(max_length=320, blank=True, default="")
    badge = models.CharField(max_length=80, blank=True, default="FESTIVAL SPECIAL")
    button_text = models.CharField(max_length=80, blank=True, default="Explore Store")
    button_url = models.CharField(max_length=240, blank=True, default="/store")
    effect = models.CharField(max_length=40, default="none")
    banner_image = models.URLField(blank=True, default="")
    discount_percent = models.PositiveSmallIntegerField(
        default=0,
        validators=[MinValueValidator(0), MaxValueValidator(95)],
    )
    apply_discount_to_prices = models.BooleanField(default=True)
    announcement_bar = models.BooleanField(default=True)
    popup_card = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-priority", "starts_at", "-created_at"]

    def __str__(self):
        return f"{self.name} ({self.starts_at:%Y-%m-%d %H:%M} - {self.ends_at:%Y-%m-%d %H:%M})"


class FestivalAssetPrice(models.Model):
    festival = models.ForeignKey(FestivalSchedule, related_name="asset_prices", on_delete=models.CASCADE)
    asset = models.ForeignKey(Asset, related_name="festival_prices", on_delete=models.CASCADE)
    festival_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        blank=True,
        null=True,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    is_included = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ["festival", "asset"]
        ordering = ["asset__title"]

    def __str__(self):
        return f"{self.festival.name} -> {self.asset.title} ({self.festival_price})"


class Review(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="reviews", on_delete=models.CASCADE)
    asset = models.ForeignKey(Asset, related_name="reviews", on_delete=models.CASCADE)
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    comment = models.TextField()
    is_approved = models.BooleanField(default=True)
    admin_reply = models.TextField(blank=True, default="")
    replied_at = models.DateTimeField(blank=True, null=True)
    replied_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        blank=True,
        null=True,
        related_name="review_replies",
        on_delete=models.SET_NULL,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        unique_together = ["user", "asset"]


class Wishlist(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="wishlist_items", on_delete=models.CASCADE)
    asset = models.ForeignKey(Asset, related_name="wishlisted_by", on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ["user", "asset"]
        ordering = ["-created_at"]


class NotifyRequest(models.Model):
    asset = models.ForeignKey(Asset, related_name="notify_requests", on_delete=models.CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="notify_requests", on_delete=models.CASCADE)
    email = models.EmailField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ["asset", "user"]
        ordering = ["-created_at"]


class AdminActivityLog(models.Model):
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, blank=True, null=True, on_delete=models.SET_NULL)
    action = models.CharField(max_length=120)
    target_type = models.CharField(max_length=80, blank=True)
    target_id = models.CharField(max_length=80, blank=True)
    message = models.CharField(max_length=260)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class UpdateLog(models.Model):
    asset = models.ForeignKey(Asset, related_name="updates", on_delete=models.CASCADE)
    version = models.CharField(max_length=40)
    changelog = models.TextField()
    file = models.FileField(
        upload_to="assets/updates/",
        blank=True,
        null=True,
        storage=RawAssetStorage(),
        validators=[FileExtensionValidator(["zip", "rar", "7z"])],
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class SiteSetting(models.Model):
    hero_image_url = models.URLField(blank=True)
    hero_slideshow_urls = models.TextField(blank=True)
    hero_image_alt = models.CharField(max_length=180, default="MSTS-GJS Production Store railway asset preview")
    popup_enabled = models.BooleanField(default=False)
    popup_title = models.CharField(max_length=120, default="Welcome to MSTS-GJS Production Store")
    popup_message = models.TextField(blank=True)
    popup_button_text = models.CharField(max_length=60, default="Browse assets")
    popup_button_url = models.CharField(max_length=200, default="/assets")
    scroller_enabled = models.BooleanField(default=False)
    scroller_message = models.CharField(max_length=500, blank=True)
    maintenance_mode = models.BooleanField(default=False)
    maintenance_title = models.CharField(max_length=200, default="System Under Scheduled Maintenance")
    maintenance_message = models.TextField(default="We are currently upgrading server systems and performing essential depot maintenance. We'll be back online shortly!")
    maintenance_estimated_end = models.CharField(max_length=100, blank=True, default="Expected to return shortly")
    maintenance_bypass_token = models.CharField(max_length=64, blank=True, default="")
    desktop_app_download_url = models.URLField(
        blank=True,
        default="https://github.com/gjs24/msts-gjs-desktop-releases/releases/download/v1.0.0/MSTS-GJS.Production.Store.Setup.1.0.0.exe",
        help_text="Direct link or host URL (e.g. Google Drive, GitHub Releases) for downloading Windows desktop installer"
    )
    desktop_app_version = models.CharField(
        max_length=50,
        blank=True,
        default="1.0.0",
        help_text="Current desktop app release version string"
    )
    desktop_app_enabled = models.BooleanField(
        default=False,
        help_text="Toggle public visibility of desktop app download links and page"
    )
    board_studio_enabled = models.BooleanField(
        default=True,
        help_text="Toggle public visibility of Railway Board Studio on the website"
    )
    enable_3d_viewer = models.BooleanField(
        default=False,
        help_text="Global switch to show interactive 3D / 360° previews to public visitors."
    )
    # Festival & Anniversary Theme Settings
    festival_theme_enabled = models.BooleanField(default=False)
    festival_theme_type = models.CharField(
        max_length=40,
        default="ANNIVERSARY",
        choices=[
            ("ANNIVERSARY", "1st Year Anniversary"),
            ("DIWALI", "Diwali Festival of Lights"),
            ("PONGAL", "Pongal / Sankranti Harvest"),
            ("CHRISTMAS", "Christmas Holiday Season"),
            ("NEW_YEAR", "New Year Celebration"),
            ("INDEPENDENCE_DAY", "Independence / Republic Day"),
            ("CUSTOM", "Custom Celebration"),
        ],
    )
    festival_title = models.CharField(
        max_length=160,
        default="🎉 Celebrating 1 Year of MSTS-GJS Production Store!",
    )
    festival_subtitle = models.TextField(
        default="Thank you to our Indian Railways simulation community for 1 year of amazing support! Explore exclusive anniversary addons & special offers.",
    )
    festival_badge = models.CharField(max_length=60, default="1st Year Anniversary")
    festival_button_text = models.CharField(max_length=60, default="Explore Anniversary Specials")
    festival_button_url = models.CharField(max_length=200, default="/assets")
    festival_effect = models.CharField(
        max_length=40,
        default="confetti",
        choices=[
            ("skyshots", "Sky Shots & Crackers"),
            ("fireworks", "Celebratory Fireworks & Crackers"),
            ("confetti", "Confetti Streamers"),
            ("sparkles", "Golden Sparkles"),
            ("snow", "Winter Snowfall"),
            ("diyas", "Glowing Festive Diyas"),
            ("none", "No Effects (Banner Only)"),
        ],
    )
    festival_banner_image = models.URLField(blank=True, default="")
    festival_discount_percent = models.PositiveSmallIntegerField(default=0)
    festival_announcement_bar = models.BooleanField(default=True)
    festival_popup_card = models.BooleanField(default=False)
    festival_schedule_enabled = models.BooleanField(default=False)
    festival_starts_at = models.DateTimeField(blank=True, null=True)
    festival_ends_at = models.DateTimeField(blank=True, null=True)
    festival_apply_discount_to_prices = models.BooleanField(
        default=True,
        help_text="Apply the active festival discount percentage or pre-defined festival prices to product selling prices and checkout orders.",
    )
    # Special Access Announcement Email (Common Template)
    special_access_email_subject = models.CharField(
        max_length=200,
        default="🎉 You've Received VIP Special Access - MSTS-GJS Production Store",
        help_text="Default subject for special access email announcements",
    )
    special_access_email_heading = models.CharField(
        max_length=200,
        default="VIP Special Access Granted",
        help_text="Header title inside the special access announcement email",
    )
    special_access_email_body = models.TextField(
        default="Great news! You have been granted exclusive Special Access on MSTS-GJS Production Store. You now have complimentary access to download premium Indian Railways train packs and simulator addons with VIP privileges. Log in to your account and explore the depot!",
        help_text="Common message body for special access announcement emails. Supports placeholders: {username}, {access_type}, {granted_items}, {expiry_info}, {store_url}",
    )
    special_access_email_footer = models.CharField(
        max_length=255,
        default="Happy Simulating! — MSTS-GJS Production Team",
        help_text="Sign-off note at the bottom of the announcement email",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Site setting"
        verbose_name_plural = "Site settings"

    def __str__(self):
        return "Site settings"

    @classmethod
    def load(cls):
        setting, _ = cls.objects.get_or_create(pk=1)
        return setting


class EmailOTP(models.Model):
    class Purpose(models.TextChoices):
        SIGNUP = "signup", "Signup"
        LOGIN = "login", "Login"
        RESET = "reset", "Password Reset"
        PROFILE_EDIT = "profile_edit", "Profile Edit"

    email = models.EmailField(db_index=True)
    otp_code = models.CharField(max_length=6)
    purpose = models.CharField(max_length=20, choices=Purpose.choices, default=Purpose.LOGIN)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    is_used = models.BooleanField(default=False)
    attempts = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["email", "purpose", "is_used"]),
        ]

    def __str__(self):
        return f"OTP for {self.email} ({self.purpose}) - Used: {self.is_used}"

    def is_valid(self):
        from django.utils import timezone
        return not self.is_used and self.attempts < 5 and timezone.now() <= self.expires_at


class UserSpecialAccess(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        related_name="special_access",
        on_delete=models.CASCADE,
    )
    is_all_access_free = models.BooleanField(
        default=False,
        help_text="When true, this user can download any product for free like normal."
    )
    granted_assets = models.ManyToManyField(
        Asset,
        blank=True,
        related_name="special_access_users",
        help_text="Specific assets granted for free if all-access is false.",
    )
    granted_board_templates = models.ManyToManyField(
        BoardTemplate,
        blank=True,
        related_name="special_access_users",
        help_text="Specific nameboard templates granted for free if all-access is false.",
    )
    admin_note = models.CharField(
        max_length=255,
        blank=True,
        default="",
        help_text="Internal reason or friendship note (visible to admins only)."
    )
    expires_at = models.DateTimeField(
        blank=True,
        null=True,
        help_text="Optional expiration date. Null means permanent."
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "User special access"
        verbose_name_plural = "User special accesses"

    def __str__(self):
        return f"Special Access for {self.user.username} (All-Access: {self.is_all_access_free})"

    def is_active(self):
        if (
            not self.is_all_access_free
            and not self.granted_assets.exists()
            and not self.granted_board_templates.exists()
        ):
            return False
        if self.expires_at:
            from django.utils import timezone
            if timezone.now() > self.expires_at:
                return False
        return True


class UserProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        related_name="profile",
        on_delete=models.CASCADE,
    )
    phone_number = models.CharField(
        max_length=20,
        blank=True,
        default="",
        help_text="10-digit mobile number for order delivery, SMS notifications, and Cashfree gateway.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "User Profile"
        verbose_name_plural = "User Profiles"

    def __str__(self):
        return f"{self.user.username} Profile ({self.phone_number or 'No Phone'})"


@receiver(post_save, sender=settings.AUTH_USER_MODEL)
def ensure_user_profile(sender, instance, created, **kwargs):
    UserProfile.objects.get_or_create(user=instance)


class SpecialAccessInviteLink(models.Model):
    class Mode(models.TextChoices):
        APPROVAL = "APPROVAL", "Request Mode (Admin Approves)"
        AUTO_GRANT = "AUTO_GRANT", "Instant Claim (Auto-Grant Access)"

    token = models.CharField(max_length=64, unique=True, db_index=True, blank=True)
    title = models.CharField(max_length=160, default="VIP Special Access Invite")
    mode = models.CharField(
        max_length=24,
        choices=Mode.choices,
        default=Mode.APPROVAL,
    )
    is_all_access_free = models.BooleanField(
        default=True,
        help_text="When true, grants Storewide Free All-Access Pass.",
    )
    granted_assets = models.ManyToManyField(
        Asset,
        blank=True,
        related_name="special_access_invite_links",
        help_text="Specific assets granted if all-access is false.",
    )
    granted_board_templates = models.ManyToManyField(
        BoardTemplate,
        blank=True,
        related_name="special_access_invite_links",
        help_text="Specific nameboard templates granted if all-access is false.",
    )
    max_uses = models.PositiveIntegerField(
        default=1,
        help_text="Maximum number of approved claims allowed (0 = unlimited).",
    )
    uses_count = models.PositiveIntegerField(default=0)
    access_expires_at = models.DateTimeField(
        blank=True,
        null=True,
        help_text="Optional expiration date for the user's granted special access.",
    )
    link_expires_at = models.DateTimeField(
        blank=True,
        null=True,
        help_text="Optional expiration date for this invite link itself.",
    )
    admin_note = models.CharField(
        max_length=255,
        blank=True,
        default="",
        help_text="Internal note for admins.",
    )
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="created_special_access_links",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Special access invite link"
        verbose_name_plural = "Special access invite links"

    def save(self, *args, **kwargs):
        if not self.token:
            import secrets
            self.token = f"gjs-vip-{secrets.token_urlsafe(12)}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.title} ({self.token})"

    def is_expired(self):
        if self.link_expires_at:
            from django.utils import timezone
            return timezone.now() > self.link_expires_at
        return False

    def is_exhausted(self):
        return self.max_uses > 0 and self.uses_count >= self.max_uses

    def is_valid(self):
        return self.is_active and not self.is_expired() and not self.is_exhausted()


class SpecialAccessClaimRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending Approval"
        APPROVED = "APPROVED", "Approved & Granted"
        REJECTED = "REJECTED", "Rejected"

    invite_link = models.ForeignKey(
        SpecialAccessInviteLink,
        related_name="requests",
        on_delete=models.CASCADE,
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        related_name="special_access_requests",
        on_delete=models.CASCADE,
    )
    user_note = models.CharField(
        max_length=300,
        blank=True,
        default="",
        help_text="Message or note submitted by the requester.",
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    admin_note = models.CharField(max_length=255, blank=True, default="")
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="reviewed_special_access_requests",
    )
    reviewed_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        unique_together = [("invite_link", "user")]
        verbose_name = "Special access claim request"
        verbose_name_plural = "Special access claim requests"

    def __str__(self):
        return f"{self.user.username} -> {self.invite_link.title} ({self.status})"


