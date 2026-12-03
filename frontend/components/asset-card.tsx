import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Download, Star, TrainFront } from "lucide-react";
import { AssetCardTimer } from "@/components/countdown-timer";
import { PriceDisplay } from "@/components/price-display";
import { WishlistButton } from "@/components/wishlist-button";
import { formatVersion, normalizeImageUrl, type Asset } from "@/lib/api";

export function AssetCard({
  asset,
  isTrending,
  rank
}: {
  asset: Asset;
  isTrending?: boolean;
  rank?: number;
}) {
  const showDeal = Boolean(asset.deal_is_open && !asset.is_upcoming);

  return (
    <Link
      href={`/assets/${asset.slug}`}
      className="card-shine group relative flex flex-col justify-between overflow-hidden rounded-xl border border-white/10 bg-gradient-to-b from-[#0c182b]/80 via-rail-navy/60 to-rail-black/95 p-0 shadow-lg transition-all duration-300 hover:-translate-y-1.5 hover:border-rail-red/40 hover:shadow-[0_16px_36px_rgba(0,0,0,0.5),0_0_24px_rgba(239,59,45,0.16)]"
    >
      {/* Rank Indicator for Trending Lists */}
      {rank !== undefined ? (
        <div className="absolute left-2.5 top-2.5 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-tr from-rail-red via-red-600 to-rail-amber text-[10px] font-black text-white shadow-lg ring-2 ring-black/80">
          #{rank}
        </div>
      ) : null}

      {/* Media & Badges */}
      <div>
        <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_center,#17385d,#05070b_80%)]">
          {asset.thumbnail ? (
            <Image
              src={normalizeImageUrl(asset.thumbnail)}
              alt={asset.title}
              fill
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-108 group-hover:brightness-105"
            />
          ) : (
            <TrainFront className="h-16 w-16 text-white/70 transition-transform duration-500 group-hover:scale-110 group-hover:text-white" />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30" />

          {/* Simulator Type Badge */}
          <span className={`absolute ${rank !== undefined ? "left-10" : "left-3"} top-3 rounded-full border border-white/15 bg-black/65 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-200 backdrop-blur-md transition-all`}>
            {asset.simulator_type.replace("_", " ")}
          </span>

          {/* Price / Status Badge & Quick Wishlist Heart */}
          <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-bold tracking-wide shadow-md backdrop-blur-md ${
                asset.distribution_stopped
                  ? "border border-rose-300/30 bg-gradient-to-r from-rose-600 to-red-700 text-white font-extrabold"
                  : asset.prebooking_enabled && asset.is_upcoming
                  ? "bg-gradient-to-r from-cyan-500 to-teal-500 text-white font-black animate-pulse"
                  : asset.is_upcoming
                  ? "bg-gradient-to-r from-amber-400 to-amber-500 text-black font-black"
                  : showDeal
                  ? "animate-deal-pulse bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-extrabold"
                  : asset.festival_offer_active
                  ? "bg-gradient-to-r from-fuchsia-600 to-rose-600 text-white font-extrabold shadow-glow"
                  : asset.is_free
                  ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-extrabold"
                  : asset.discount_percent
                  ? "bg-rail-red text-white font-extrabold shadow-glow"
                  : "border border-white/20 bg-rail-red text-white"
              }`}
            >
              {asset.distribution_stopped
                ? asset.distribution_stopped_reason || "Distribution Stopped"
                : asset.prebooking_enabled && asset.is_upcoming
                ? asset.prebooking_badge || "PRE-BOOKING"
                : asset.is_upcoming
                ? asset.coming_soon_badge || "COMING SOON"
                : showDeal
                ? asset.deal_title || "DEAL OPEN"
                : asset.is_free
                ? "FREE"
                : asset.festival_offer_active
                ? asset.discount_percent
                  ? `🎉 ${asset.discount_percent}% OFF`
                  : asset.festival_badge || "FESTIVAL OFFER"
                : asset.discount_percent
                ? `${asset.discount_percent}% OFF`
                : `₹${asset.price}`}
            </span>
            <WishlistButton assetId={asset.id} variant="icon" />
          </div>

          {/* Special Deal / Trending Sub-Badge */}
          {asset.is_combo_pack ? (
            <span className="absolute bottom-2.5 left-3 rounded-md bg-gradient-to-r from-indigo-600 to-purple-600 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-md flex items-center gap-1">
              <span>{asset.combo_pass_type === "PASS" ? "🎫" : "🎁"}</span>
              {asset.combo_pass_type === "PASS" ? "Season Pass" : "Combo Pack"}
              {asset.combo_items_summary?.length ? ` · ${asset.combo_items_summary.length} Items` : ""}
              {asset.combo_max_buyers && asset.combo_slots_remaining !== null && asset.combo_slots_remaining !== undefined
                ? asset.combo_slots_remaining === 0
                  ? " · SOLD OUT"
                  : ` · ${asset.combo_slots_remaining} Left`
                : ""}
            </span>
          ) : asset.prebooking_enabled && asset.is_upcoming ? (
            <span className="absolute bottom-2.5 left-3 rounded-md bg-gradient-to-r from-cyan-600 to-blue-600 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-md flex items-center gap-1">
              <span>🚀</span> Pre-Booking Open
            </span>
          ) : showDeal ? (
            <span className="absolute bottom-2.5 left-3 rounded-md bg-rail-amber px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-black shadow-md">
              {asset.deal_badge || "Limited Time"}
            </span>
          ) : asset.early_access_enabled ? (
            <span className="absolute bottom-2.5 left-3 rounded-md bg-gradient-to-r from-purple-600 to-indigo-600 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-md">
              {asset.early_access_badge || "VIP Early Access"}
            </span>
          ) : isTrending ? (
            <span className="absolute bottom-2.5 left-3 rounded-md bg-gradient-to-r from-red-600 to-amber-600 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-md flex items-center gap-1">
              <span>🔥</span> Trending
            </span>
          ) : asset.download_count && asset.download_count > 0 ? (
            <span className="absolute bottom-2.5 left-3 rounded-md bg-black/80 border border-rail-amber/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rail-amber shadow-md flex items-center gap-1 backdrop-blur-md">
              <span>🔥</span> {asset.download_count} {asset.download_count === 1 ? "Download" : "Downloads"}
            </span>
          ) : null}
        </div>

        {/* Content Body */}
        <div className="space-y-2.5 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-rail-amber">
              {asset.category?.name || "Asset"}
            </p>
            <span className="text-[11px] font-medium text-slate-400">{formatVersion(asset.version)}</span>
          </div>

          <h3 className="line-clamp-2 text-base font-bold text-white transition-colors duration-200 group-hover:text-rail-amber">
            {asset.title}
          </h3>

          <p className="line-clamp-2 text-xs leading-relaxed text-slate-400">
            {asset.short_description}
          </p>

          <div className="pt-0.5">
            <AssetCardTimer asset={asset} />
          </div>
        </div>
      </div>

      {/* Footer / Price & Metrics */}
      <div className="border-t border-white/[0.08] bg-black/25 px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="text-sm">
            {asset.distribution_stopped ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-xs font-bold text-rose-200">
                  Purchases Paused
                </span>
                {!asset.is_free ? <span className="text-xs text-slate-500 line-through">₹{asset.price}</span> : null}
              </div>
            ) : asset.is_upcoming ? (
              <span className="text-xs font-semibold text-rail-amber">
                {asset.coming_soon_status_text || "Release: TBA"}
              </span>
            ) : showDeal ? (
              <span className="text-xs font-bold text-emerald-400">
                {asset.deal_status_text || (asset.discount_percent ? `${asset.discount_percent}% OFF now` : "Special Deal")}
              </span>
            ) : (
              <PriceDisplay asset={asset} compact />
            )}
          </div>

          {Number(asset.average_rating) > 0 ? (
            <span className="flex items-center gap-1 rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] font-semibold text-slate-300">
              <Star size={12} className="fill-rail-amber text-rail-amber" />
              <span>{Number(asset.average_rating).toFixed(1)}</span>
              {asset.review_count && asset.review_count > 0 ? (
                <span className="text-slate-500 font-normal">({asset.review_count})</span>
              ) : null}
            </span>
          ) : (
            <span className="flex items-center gap-1 rounded-md bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-slate-400">
              <Star size={12} className="text-slate-500" />
              <span>New</span>
            </span>
          )}
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-400">
          {asset.is_combo_pack ? (
            <span className="text-indigo-300 font-medium">
              {asset.combo_items_summary?.length || asset.combo_items?.length || 0} items included
            </span>
          ) : (
            <span className="flex items-center gap-1">
              <Download size={13} className="text-slate-400 group-hover:text-rail-amber transition-colors" />
              <span>{asset.download_count} downloads</span>
            </span>
          )}

          <span className="inline-flex items-center gap-0.5 font-semibold text-slate-300 group-hover:text-white transition-colors">
            Details
            <ArrowUpRight size={13} className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

