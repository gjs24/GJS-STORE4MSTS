from decimal import Decimal
from django.db import models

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
        )
        .exclude(status=Order.Status.BLOCKED)
        .exists()
    )
    if has_pack_order:
        return True

    # Also check Special Access granted on any Combo Pack containing this asset
    for pack in asset.included_in_packs.filter(is_combo_pack=True, is_published=True):
        if user_has_special_access(user, asset=pack):
            return True

    return False


def user_owns_asset_or_pack(user, asset) -> bool:
    return user_owns_asset_directly(user, asset) or user_has_combo_pack_access(user, asset)


def calculate_combo_pack_pricing(pack_asset, base_effective_price: Decimal, user=None) -> dict:
    """
    Calculate total individual value, user's already-owned items, and optional smart proration
    for a Combo Pack / Pass asset.
    """
    items = list(pack_asset.combo_items.select_related("category", "board_template").all())
    total_value = sum((Decimal(item.price or 0) for item in items), Decimal("0.00"))

    owned_ids = set()
    if user and user.is_authenticated and items:
        for item in items:
            if user_owns_asset_or_pack(user, item):
                owned_ids.add(item.id)

    effective_price = Decimal(base_effective_price or 0)
    proration_discount = Decimal("0.00")

    if (
        getattr(pack_asset, "combo_prorate_owned", False)
        and items
        and owned_ids
        and effective_price > Decimal("0.00")
    ):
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
        "owned_ids": owned_ids,
        "effective_price": effective_price,
        "proration_discount": proration_discount,
        "savings_vs_total": savings_vs_total,
    }


def grant_combo_pack_unlocks(order):
    """Unlock bundled child updates, feature addons, and board templates when a Combo Pack order is fulfilled."""
    if not order or not order.user or not order.asset or not getattr(order.asset, "is_combo_pack", False):
        return

    pack = order.asset
    user = order.user

    # Extra board templates attached directly to the pack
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
