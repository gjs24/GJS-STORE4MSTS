from decimal import Decimal
from django.utils import timezone

from .models import (
    Order,
    UserAssetAddonUnlock,
    UserAssetUpdateUnlock,
    UserBoardUnlock,
)
from .special_access import user_has_special_access


def user_owns_asset_directly(user, asset) -> bool:
    """Return True if user owns `asset` via direct order, free flag, or direct special access."""
    if not user or not user.is_authenticated or not asset:
        return False
    if user_has_special_access(user, asset=asset):
        return True
    return (
        Order.objects.filter(
            user=user,
            asset=asset,
            status__in=[Order.Status.PAID, Order.Status.APPROVED],
            download_enabled=True,
        )
        .exclude(status=Order.Status.BLOCKED)
        .exists()
    )


def user_has_combo_pack_access(user, asset) -> bool:
    """Return True if user has access to `asset` via a paid/approved Combo Pack order or pack Special Access."""
    if not user or not user.is_authenticated or not asset:
        return False

    has_pack_order = (
        Order.objects.filter(
            user=user,
            asset__is_combo_pack=True,
            asset__combo_items=asset,
            status__in=[Order.Status.PAID, Order.Status.APPROVED],
            download_enabled=True,
        )
        .exclude(status=Order.Status.BLOCKED)
        .exists()
    )
    if has_pack_order:
        return True

    for pack in asset.included_in_packs.filter(is_combo_pack=True, is_published=True):
        if user_has_special_access(user, asset=pack):
            return True

    return False


def user_owns_asset_or_pack(user, asset) -> bool:
    return user_owns_asset_directly(user, asset) or user_has_combo_pack_access(user, asset)


def user_qualifies_as_existing_buyer(pack_asset, user, owned_item_ids: set) -> bool:
    """Check whether `user` qualifies as an existing buyer for `pack_asset` based on `combo_existing_rule`."""
    if not user or not user.is_authenticated:
        return False

    rule = getattr(pack_asset, "combo_existing_rule", "ANY_PACK_ITEM") or "ANY_PACK_ITEM"
    if rule == "ANY_PURCHASE":
        return (
            Order.objects.filter(
                user=user,
                asset__isnull=False,
                status__in=[Order.Status.PAID, Order.Status.APPROVED],
            )
            .exclude(status=Order.Status.BLOCKED)
            .exists()
        )
    if rule == "SPECIFIC_ASSETS":
        req_assets = list(pack_asset.combo_required_assets.all())
        return bool(req_assets) and any(user_owns_asset_or_pack(user, req) for req in req_assets)
    return len(owned_item_ids) > 0


def get_item_full_selling_price(item) -> Decimal:
    base = Decimal(getattr(item, "price", 0) or 0)
    update_fee = Decimal(getattr(item, "update_price", 0) or 0)
    if getattr(item, "has_paid_update", False) and update_fee > Decimal("0.00"):
        return base + update_fee
    return base


def calculate_combo_pack_pricing(pack_asset, base_effective_price: Decimal, user=None) -> dict:
    """
    Calculate total individual value, user's already-owned items, schedule/limit state,
    existing-buyer eligibility, and smart proration for a Combo Pack / Pass asset.
    """
    items = list(pack_asset.combo_items.select_related("category", "board_template").all())
    total_value = sum((get_item_full_selling_price(item) for item in items), Decimal("0.00"))

    owned_ids = set()
    if user and user.is_authenticated and items:
        for item in items:
            if user_owns_asset_or_pack(user, item):
                owned_ids.add(item.id)

    sold_count = (
        Order.objects.filter(
            asset=pack_asset,
            asset_addon__isnull=True,
            status__in=[Order.Status.PAID, Order.Status.APPROVED],
        )
        .exclude(status=Order.Status.BLOCKED)
        .count()
    )
    max_buyers = int(getattr(pack_asset, "combo_max_buyers", 0) or 0)
    real_sold_out = bool(max_buyers > 0 and sold_count >= max_buyers)
    manual_enabled = bool(getattr(pack_asset, "combo_manual_remaining_enabled", False))
    manual_slots = getattr(pack_asset, "combo_manual_remaining_slots", None)
    real_slots_remaining = max(0, max_buyers - sold_count) if max_buyers > 0 else None
    if max_buyers > 0:
        if manual_enabled and manual_slots is not None:
            slots_remaining = 0 if real_sold_out else min(max_buyers, max(0, int(manual_slots)))
        else:
            slots_remaining = real_slots_remaining
    else:
        slots_remaining = None
    is_sold_out = bool(real_sold_out or (max_buyers > 0 and slots_remaining == 0))

    now = timezone.now()
    starts_at = getattr(pack_asset, "combo_starts_at", None)
    ends_at = getattr(pack_asset, "combo_ends_at", None)
    is_before_start = bool(starts_at and now < starts_at)
    is_ended = bool(ends_at and now >= ends_at)

    user_qualifies_existing = user_qualifies_as_existing_buyer(pack_asset, user, owned_ids)
    combo_audience = getattr(pack_asset, "combo_audience", "ALL") or "ALL"

    buy_blocked_reason = ""
    if is_sold_out:
        buy_blocked_reason = "Pass limit reached — all slots are sold out."
    elif is_before_start:
        buy_blocked_reason = "This Pass/Combo has not opened for purchase yet."
    elif is_ended:
        buy_blocked_reason = "This limited-time Pass/Combo sale has ended."
    elif combo_audience == "EXISTING_ONLY":
        if not user or not user.is_authenticated:
            buy_blocked_reason = "Existing Customers Only — Please login to verify your previous purchases."
        elif not user_qualifies_existing:
            buy_blocked_reason = (
                "Existing Customers Only — This pass is exclusively for existing buyers. "
                "New users must purchase the individual products at regular price."
            )
    elif combo_audience == "NEW_ONLY" and user and user.is_authenticated:
        has_any_order = (
            Order.objects.filter(
                user=user,
                asset__isnull=False,
                status__in=[Order.Status.PAID, Order.Status.APPROVED],
            )
            .exclude(status=Order.Status.BLOCKED)
            .exists()
        )
        if has_any_order:
            buy_blocked_reason = "New Users Only — This welcome pack is exclusively for first-time buyers."

    effective_price = Decimal(base_effective_price or 0)
    existing_user_price_applied = False
    existing_special_price = getattr(pack_asset, "combo_existing_user_price", None)
    if user_qualifies_existing and existing_special_price is not None:
        effective_price = Decimal(existing_special_price)
        existing_user_price_applied = True

    proration_mode = getattr(pack_asset, "combo_proration_mode", "NONE") or "NONE"
    if proration_mode == "NONE" and getattr(pack_asset, "combo_prorate_owned", False):
        proration_mode = "COUNT_SPLIT"

    unowned_value = sum(
        (get_item_full_selling_price(item) for item in items if item.id not in owned_ids),
        Decimal("0.00"),
    )
    owned_value = max(Decimal("0.00"), total_value - unowned_value)

    proration_discount = Decimal("0.00")
    if proration_mode == "REMAINING_VALUE_PERCENT" and items and owned_ids:
        if len(owned_ids) >= len(items):
            proration_discount = effective_price
            effective_price = Decimal("0.00")
        else:
            rem_pct = min(100, max(0, int(getattr(pack_asset, "combo_remaining_discount_percent", 0) or 0)))
            raw_discount = (unowned_value * Decimal(rem_pct) / Decimal("100")).quantize(Decimal("0.01"))
            min_floor = Decimal(getattr(pack_asset, "combo_min_prorated_price", Decimal("0.00")) or 0)
            discounted = max(min_floor, unowned_value - raw_discount)
            discounted = min(unowned_value, discounted)
            proration_discount = (unowned_value - discounted).quantize(Decimal("0.01"))
            effective_price = discounted.quantize(Decimal("0.01"))
    elif proration_mode == "COUNT_SPLIT" and items and owned_ids and effective_price > Decimal("0.00"):
        owned_count = len(owned_ids)
        total_count = len(items)
        min_floor = Decimal(getattr(pack_asset, "combo_min_prorated_price", Decimal("0.00")) or 0)
        if owned_count >= total_count:
            proration_discount = effective_price
            effective_price = Decimal("0.00")
        else:
            raw_discount = (effective_price * Decimal(owned_count) / Decimal(total_count)).quantize(
                Decimal("0.01")
            )
            discounted = max(min_floor, effective_price - raw_discount)
            discounted = min(effective_price, discounted)
            proration_discount = (effective_price - discounted).quantize(Decimal("0.01"))
            effective_price = discounted.quantize(Decimal("0.01"))

    savings_vs_total = max(Decimal("0.00"), total_value - effective_price)

    return {
        "items": items,
        "total_value": total_value,
        "unowned_value": unowned_value,
        "owned_value": owned_value,
        "owned_ids": owned_ids,
        "effective_price": effective_price,
        "proration_mode": proration_mode,
        "proration_discount": proration_discount,
        "savings_vs_total": savings_vs_total,
        "sold_count": sold_count,
        "max_buyers": max_buyers,
        "slots_remaining": slots_remaining,
        "real_slots_remaining": real_slots_remaining,
        "is_sold_out": is_sold_out,
        "is_before_start": is_before_start,
        "is_ended": is_ended,
        "user_qualifies_existing": user_qualifies_existing,
        "existing_user_price_applied": existing_user_price_applied,
        "buy_blocked_reason": buy_blocked_reason,
    }


def grant_combo_pack_unlocks(order):
    """Unlock bundled child updates, feature addons, and board templates when a Combo Pack order is fulfilled."""
    if not order or not order.user or not order.asset or not getattr(order.asset, "is_combo_pack", False):
        return

    pack = order.asset
    user = order.user

    for tpl in pack.combo_board_templates.all():
        UserBoardUnlock.objects.get_or_create(
            user=user,
            template=tpl,
            defaults={"order": order},
        )

    for item in pack.combo_items.select_related("board_template").all():
        if getattr(pack, "combo_include_board_templates", True) and item.board_template and getattr(
            item, "bundle_board_template_free", False
        ):
            UserBoardUnlock.objects.get_or_create(
                user=user,
                template=item.board_template,
                defaults={"order": order},
            )

        if getattr(pack, "combo_include_addons", True):
            for addon in item.addons.filter(is_active=True):
                UserAssetAddonUnlock.objects.get_or_create(
                    user=user,
                    addon=addon,
                    defaults={"order": order},
                )

        if item.has_paid_update:
            effective_version = (item.paid_update_version or item.version or "").strip()
            if effective_version:
                UserAssetUpdateUnlock.objects.get_or_create(
                    user=user,
                    asset=item,
                    version=effective_version,
                    defaults={"order": order},
                )
