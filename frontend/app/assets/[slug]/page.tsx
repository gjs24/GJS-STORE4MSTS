import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CheckCircle2, HardDriveDownload, ShieldCheck, Star, TrainFront } from "lucide-react";
import { AssetActions } from "@/components/asset-actions";
import { ComboPackContents } from "@/components/combo-pack-contents";
import { CountdownTimer } from "@/components/countdown-timer";
import { PriceDisplay } from "@/components/price-display";
import { ProductGallery } from "@/components/product-gallery";
import { ProductSpecifications } from "@/components/product-specifications";
import { ReviewSection } from "@/components/review-section";
import { API_URL, Asset, fallbackAssets, formatVersion, getSiteSettings } from "@/lib/api";

async function getAsset(slug: string): Promise<Asset> {
  try {
    const res = await fetch(`${API_URL}/assets/${slug}/`, { cache: "no-store" });
    if (!res.ok) throw new Error("not found");
    return res.json();
  } catch {
    const fallback = fallbackAssets.find((asset) => asset.slug === slug);
    if (fallback) return fallback;
    notFound();
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const asset = await getAsset(slug);
  return {
    title: `${asset.title} | MSTS-GJS Production Store`,
    description: asset.short_description || asset.description || "MSTS and Open Rails digital asset download.",
    openGraph: {
      title: asset.title,
      description: asset.short_description,
      images: asset.thumbnail ? [asset.thumbnail] : []
    }
  };
}

export default async function AssetDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [asset, siteSettings] = await Promise.all([getAsset(slug), getSiteSettings()]);
  const showDeal = Boolean(
    asset.deal_is_open &&
      !asset.is_upcoming &&
      !asset.is_free &&
      (Number(asset.discount_percent || 0) > 0 || asset.deal_starts_at || asset.deal_ends_at)
  );
  const galleryUrlImages = (asset.gallery_image_urls || "")
    .split(/\r?\n/)
    .map((url, index) => ({ id: index + 1000, image: url.trim(), alt_text: `${asset.title} screenshot ${index + 1}`, sort_order: index + 1 }))
    .filter((image) => image.image);
  const galleryImages = [
    asset.thumbnail ? { id: 0, image: asset.thumbnail, alt_text: asset.title, sort_order: 0 } : null,
    ...(asset.images || []),
    ...galleryUrlImages
  ].filter((image): image is { id: number; image?: string | null; alt_text: string; sort_order: number } => Boolean(image?.image));

  return (
    <section className="rail-grid min-h-screen px-4 py-10">
      <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-start">
        <div className="w-full min-w-0">
          <ProductGallery asset={asset} enable3dViewer={Boolean(siteSettings.enable_3d_viewer)} />
        </div>
        <div className="w-full min-w-0">
          <p className="text-sm font-semibold uppercase tracking-wide text-rail-amber">
            {asset.category?.name} / {formatVersion(asset.version)}
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-black leading-tight tracking-tight text-white">{asset.title}</h1>
          <div className="mt-4 text-xl">
            <PriceDisplay asset={asset} />
            {!asset.is_free ? <p className="mt-1 text-sm text-slate-400">Currency: Indian Rupees (INR ₹)</p> : null}
            {asset.distribution_stopped ? (
              <p className="mt-1 text-sm font-medium text-rose-300">
                {asset.distribution_stopped_reason || "Distribution Stopped"} — New purchases are currently paused.
              </p>
            ) : (
              <>
                {asset.festival_offer_active && Number(asset.savings_amount || 0) > 0 ? (
                  <p className="mt-1 text-sm font-semibold text-fuchsia-300">
                    🎉 {asset.festival_badge || "Festival Offer"} — You save ₹{asset.savings_amount} ({asset.festival_discount_percent || asset.discount_percent}% OFF)
                  </p>
                ) : null}
                {showDeal && Number(asset.savings_amount || 0) > 0 ? (
                  <p className="mt-1 text-sm text-emerald-300">{asset.deal_title || "Launch Offer"} - You save ₹{asset.savings_amount}</p>
                ) : null}
              </>
            )}
          </div>
          {/* Clean Short Description */}
          <p className="mt-4 text-base text-slate-300 leading-relaxed font-normal">
            {asset.short_description || "High-quality MSTS and Open Rails digital simulation add-on by GJS Production."}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <a
              href="#specifications"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-rail-amber hover:text-rail-yellow hover:underline transition-colors"
            >
              <span>Features & Specifications</span>
            </a>
            <span className="text-white/25" aria-hidden="true">•</span>
            <a
              href="#manual"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 hover:underline transition-colors"
            >
              <span>📘 Operations Manual & Controls</span>
              <span>↓</span>
            </a>
          </div>
          <div className="mt-5 flex flex-wrap gap-3 text-sm">
            <span className="rounded border border-white/10 px-3 py-2">{asset.simulator_type.replace("_", " ")}</span>
            {!asset.is_combo_pack && asset.file_size ? (
              <span className="rounded border border-white/10 px-3 py-2">{asset.file_size}</span>
            ) : null}
            {Number(asset.average_rating) > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded border border-white/10 px-3 py-2 text-white">
                <Star className="fill-rail-amber text-rail-amber" size={16} />
                <span>{Number(asset.average_rating).toFixed(1)} / 5</span>
                {asset.review_count ? (
                  <span className="text-slate-400 font-normal">({asset.review_count} {asset.review_count === 1 ? "review" : "reviews"})</span>
                ) : null}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded border border-white/10 px-3 py-2 text-slate-400">
                <Star className="text-slate-500" size={16} />
                <span>No reviews yet</span>
              </span>
            )}
            {!asset.is_combo_pack ? (
              <span className="rounded border border-white/10 px-3 py-2"><HardDriveDownload className="inline text-rail-amber" size={16} /> {asset.download_count} downloads</span>
            ) : (
              <span className="rounded border border-indigo-400/30 bg-indigo-500/10 px-3 py-2 text-indigo-200 font-medium">
                {asset.combo_items_summary?.length || asset.combo_items?.length || 0} products included
              </span>
            )}
          </div>
          {asset.is_upcoming ? (
            asset.prebooking_enabled ? (
              <div className="mt-6 rounded-lg border border-cyan-500/40 bg-gradient-to-br from-cyan-950/40 via-cyan-950/20 to-black/40 p-5 shadow-lg space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded bg-cyan-500/20 border border-cyan-400/40 px-2.5 py-1 text-xs font-black uppercase tracking-wide text-cyan-300 flex items-center gap-1.5">
                    <span>🚀</span> {asset.prebooking_badge || "PRE-BOOKING OPEN"}
                  </span>
                  {asset.prebooking_slots && asset.prebooking_slots > 0 ? (
                    <span className="rounded bg-cyan-500/20 border border-cyan-400/30 px-2.5 py-1 text-xs font-semibold text-cyan-200">
                      {Math.max(0, asset.prebooking_slots - (asset.prebooking_count || 0))} Slots Remaining
                    </span>
                  ) : null}
                </div>
                <div>
                  <h2 className="text-2xl font-black text-white">
                    {asset.coming_soon_banner_title || asset.title}
                  </h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-200">
                    {asset.prebooking_message ||
                      asset.coming_soon_message ||
                      "Pre-book your copy now to lock in exclusive launch pricing and guarantee day-one access!"}
                  </p>
                </div>

                {/* Live Pre-Booking Start / Close Countdown Timer */}
                {asset.prebooking_starts_at || asset.prebooking_ends_at ? (
                  <CountdownTimer
                    startDate={asset.prebooking_starts_at}
                    endDate={asset.prebooking_ends_at}
                    startLabel="Pre-Booking Opens In"
                    endLabel="Pre-Booking Closes In"
                    completedLabel="Pre-Booking Window Closed"
                    theme="cyan"
                    icon="timer"
                  />
                ) : null}

                {/* Live Pre-Booking Early Download Unlock Timer */}
                {asset.prebooking_download_unlock_at ? (
                  <CountdownTimer
                    endDate={asset.prebooking_download_unlock_at}
                    endLabel="Pre-Bookers Early Download Unlocks In"
                    completedLabel="Pre-Booker Early Downloads Unlocked!"
                    theme="cyan"
                    icon="clock"
                  />
                ) : null}

                {/* Live Scheduled Public Release Countdown Timer */}
                {asset.release_date ? (
                  <CountdownTimer
                    endDate={asset.release_date}
                    endLabel="Official Public Release In"
                    completedLabel="Officially Released!"
                    theme="amber"
                    icon="rocket"
                  />
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  {asset.prebooking_price ? (
                    <div className="rounded border border-cyan-500/20 bg-black/40 p-3">
                      <p className="text-xs text-slate-400">Pre-Booking Offer Price</p>
                      <p className="text-lg font-black text-cyan-300">
                        ₹{asset.prebooking_price}{" "}
                        <span className="text-xs font-normal text-slate-400 line-through">
                          ₹{asset.price}
                        </span>
                      </p>
                      <p className="text-[11px] text-emerald-300 mt-0.5">
                        🌟 VIP loyalty discounts automatically stack on top!
                      </p>
                    </div>
                  ) : null}

                  {asset.prebooking_download_unlock_at ? (
                    <div className="rounded border border-cyan-500/20 bg-black/40 p-3">
                      <p className="text-xs text-slate-400">Pre-Bookers Early Download Unlock</p>
                      <p className="text-sm font-bold text-white mt-0.5" suppressHydrationWarning>
                        ⏰{" "}
                        {new Date(asset.prebooking_download_unlock_at).toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                      <p className="text-[11px] text-cyan-400 mt-0.5">
                        Early download access before general public!
                      </p>
                    </div>
                  ) : asset.release_date ? (
                    <div className="rounded border border-cyan-500/20 bg-black/40 p-3">
                      <p className="text-xs text-slate-400">General Public Release</p>
                      <p className="text-sm font-bold text-white mt-0.5" suppressHydrationWarning>
                        🚀{" "}
                        {new Date(asset.release_date).toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-lg border border-rail-amber/30 bg-rail-amber/10 p-5 space-y-4">
                <div>
                  <p className="text-sm font-black uppercase tracking-wide text-rail-amber">
                    {asset.coming_soon_badge || "COMING SOON"}
                  </p>
                  <h2 className="mt-2 text-2xl font-black text-white">
                    {asset.coming_soon_banner_title || asset.title}
                  </h2>
                  <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-200">
                    {asset.coming_soon_message || asset.short_description}
                  </p>
                </div>

                {asset.release_date ? (
                  <CountdownTimer
                    endDate={asset.release_date}
                    endLabel="Official Release Countdown"
                    completedLabel="Officially Released!"
                    theme="amber"
                    icon="rocket"
                  />
                ) : null}

                <div className="flex flex-wrap items-center gap-2">
                  <p className="inline-flex rounded bg-black/40 px-3 py-2 text-sm font-semibold text-rail-amber">
                    {asset.coming_soon_status_text || "Release Date: To Be Announced"}
                  </p>
                  {asset.release_date ? (
                    <p className="inline-flex items-center gap-1.5 rounded bg-black/40 border border-rail-amber/30 px-3 py-2 text-sm font-medium text-white">
                      <span>🚀 Official Release:</span>
                      <strong className="text-rail-amber" suppressHydrationWarning>
                        {new Date(asset.release_date).toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </strong>
                    </p>
                  ) : null}
                </div>
              </div>
            )
          ) : asset.release_date ? (
            <div className="mt-6">
              <CountdownTimer
                endDate={asset.release_date}
                endLabel="Scheduled Release Countdown"
                completedLabel="Officially Released!"
                theme="amber"
                icon="rocket"
                hideWhenCompleted
              />
            </div>
          ) : null}
          {asset.distribution_stopped ? (
            <div className="mt-6 rounded-lg border border-rose-500/40 bg-rose-950/30 p-5 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-rose-500/25 border border-rose-400/40 px-2.5 py-1 text-xs font-black uppercase tracking-wide text-rose-200">
                  🛑 {asset.distribution_stopped_reason || "Distribution Stopped"}
                </span>
              </div>
              <h2 className="text-xl font-bold text-white">New Purchases Temporarily Stopped</h2>
              <p className="text-sm leading-relaxed text-rose-100/90">
                {asset.distribution_stopped_message ||
                  "Distribution and new purchases for this product are temporarily paused by GJS Production."}
              </p>
              {!asset.distribution_stop_downloads ? (
                <p className="text-xs text-slate-300">
                  Existing customers who already own this product can still download it from their account or below.
                </p>
              ) : (
                <p className="text-xs text-rose-200">
                  Downloads are also temporarily paused while this notice is active.
                </p>
              )}
            </div>
          ) : null}
          {asset.festival_offer_active && !asset.distribution_stopped ? (
            <div className="mt-6 rounded-lg border border-fuchsia-400/35 bg-gradient-to-br from-fuchsia-950/35 via-purple-950/25 to-slate-900/60 p-5 space-y-4">
              <div>
                <p className="inline-flex items-center gap-1.5 rounded bg-fuchsia-500/20 border border-fuchsia-400/30 px-2.5 py-1 text-xs font-black uppercase tracking-wide text-fuchsia-200">
                  🎉 {asset.festival_badge || "Festival Special Offer"}
                </p>
                <h2 className="mt-2 text-2xl font-black text-white">
                  {Number(asset.price) === 0 && !asset.is_free
                    ? "Special ₹0.00 Festival Offer Unlocked!"
                    : `Festival Price: ₹${asset.price}${asset.regular_price && Number(asset.regular_price) > Number(asset.price) ? ` (Regular ₹${asset.regular_price})` : ""}`}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-200">
                  Limited-time scheduled festival pricing is active now{asset.festival_discount_percent ? ` — save ${asset.festival_discount_percent}%` : ""}!
                </p>
              </div>
              {asset.festival_ends_at ? (
                <CountdownTimer
                  endDate={asset.festival_ends_at}
                  endLabel="Festival Offer Ends In"
                  completedLabel="Festival Offer Ended"
                  theme="purple"
                  icon="sparkles"
                />
              ) : null}
            </div>
          ) : null}
          {showDeal && !asset.distribution_stopped ? (
            <div className="mt-6 rounded-lg border border-emerald-400/30 bg-emerald-400/10 p-5 space-y-4">
              <div>
                <p className="text-sm font-black uppercase tracking-wide text-emerald-300">{asset.deal_badge || "Limited Time"}</p>
                <h2 className="mt-2 text-2xl font-black text-white">{asset.deal_title || "Launch Offer"}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-200">
                  {asset.deal_status_text || "Special launch pricing is currently open for this product."}
                </p>
              </div>
              {asset.deal_starts_at || asset.deal_ends_at ? (
                <CountdownTimer
                  startDate={asset.deal_starts_at}
                  endDate={asset.deal_ends_at}
                  startLabel="Special Offer Starts In"
                  endLabel="Special Offer Ends In"
                  completedLabel="Special Offer Has Ended"
                  theme="emerald"
                  icon="flame"
                />
              ) : null}
            </div>
          ) : null}
          {asset.early_access_enabled ? (
            <div className="mt-6 rounded-lg border border-purple-500/40 bg-purple-950/20 p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-purple-500/20 border border-purple-400/40 px-2.5 py-1 text-xs font-black uppercase tracking-wide text-purple-300">
                  {asset.early_access_badge || "VIP Early Access"}
                </span>
                {asset.early_access_has_discount && asset.early_access_discount_percent ? (
                  <span className="rounded bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 text-xs font-bold text-emerald-300">
                    {asset.early_access_discount_percent}% Loyalty Discount
                  </span>
                ) : null}
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">
                  {asset.early_access_has_access && asset.early_access_has_discount
                    ? "Early Access & Exclusive Discount Available"
                    : asset.early_access_has_access
                    ? "Early Access Available Before Release"
                    : "Exclusive Customer Loyalty Discount Available"}
                </h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  {asset.early_access_message ||
                    `Special perks unlocked for customers who purchased ${
                      asset.early_access_required_asset_titles && asset.early_access_required_asset_titles.length > 0
                        ? asset.early_access_required_asset_titles.join(", ")
                        : "any previously purchased store product"
                    }.`}
                </p>
              </div>
              {asset.early_access_starts_at || asset.early_access_ends_at ? (
                <CountdownTimer
                  startDate={asset.early_access_starts_at}
                  endDate={asset.early_access_ends_at}
                  startLabel="VIP Early Access Opens In"
                  endLabel="VIP Early Access Ends In"
                  completedLabel="VIP Early Access Window Ended"
                  theme="purple"
                  icon="sparkles"
                />
              ) : null}
              {asset.early_access_required_asset_titles && asset.early_access_required_asset_titles.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 text-xs text-purple-300">
                  <span className="font-semibold text-slate-400">Qualifying products:</span>
                  {asset.early_access_required_asset_titles.map((title) => (
                    <span key={title} className="rounded bg-purple-900/40 border border-purple-500/30 px-2 py-0.5 font-medium text-purple-200">
                      {title}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
          {asset.board_template && (() => {
            const showSeparateBuy =
              asset.allow_separate_board_purchase !== false &&
              asset.board_template?.allow_separate_purchase !== false;

            return (
              <div
                className={`viewer-dark-surface mt-6 rounded-xl border p-5 shadow-lg ${
                  asset.bundle_board_template_free
                    ? "border-emerald-500/50 bg-gradient-to-r from-emerald-950/40 via-slate-900/80 to-slate-900/90"
                    : "border-rail-amber/40 bg-gradient-to-r from-rail-amber/15 via-slate-900/70 to-slate-900/90"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {asset.bundle_board_template_free ? (
                        <span className="rounded bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-0.5 text-xs font-black uppercase tracking-wide text-emerald-300 flex items-center gap-1">
                          <span>🎁</span> {showSeparateBuy ? "FREE WITH THIS ASSET" : "INCLUDED WITH WHOLE PACK"}
                        </span>
                      ) : (
                        <span className="rounded bg-rail-amber/20 border border-rail-amber/40 px-2.5 py-0.5 text-xs font-black uppercase tracking-wide text-rail-yellow">
                          OFFICIAL NAME BOARD / LED TEXTURE
                        </span>
                      )}
                      {asset.board_template.target_texture_name && (
                        <span className="rounded bg-black/50 border border-white/10 px-2 py-0.5 text-[11px] font-mono text-cyan-300">
                          Texture: {asset.board_template.target_texture_name}.dds
                        </span>
                      )}
                      {showSeparateBuy && asset.board_template.price && Number(asset.board_template.price) > 0 && (
                        <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-slate-300">
                          Standalone: ₹{asset.board_template.price}
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <span>{asset.board_template.name}</span>
                      {asset.bundle_board_template_free && (
                        <span className="text-xs font-normal text-emerald-400 bg-emerald-950/60 border border-emerald-800/50 px-2 py-0.5 rounded-full">
                          Included in Asset Price
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
                      {asset.can_download && asset.bundle_board_template_free
                        ? "✓ UNLOCKED FOR FREE: You own this trainset! This official nameboard template is unlocked in your Board Studio library. Customize destination text, coach numbers, and download matching textures now."
                        : !showSeparateBuy
                        ? (asset.bundle_board_template_free
                            ? "Get this official Name Board template completely FREE as part of this trainset pack! Once purchased, customize destination text, coach numbers, route codes, and download matching textures directly in Board Studio."
                            : "This official Name Board template is designed specifically for this trainset. Customize destination text, coach numbers, route codes, and download matching textures directly in Board Studio after purchasing this pack.")
                        : asset.bundle_board_template_free
                        ? `Get this official Name Board template completely FREE when you buy this trainset at the single price! You can also purchase this nameboard template separately in the Board Studio for ₹${asset.board_template.price || "0"}.`
                        : `Customize destination nameboards, coach numbers, route codes, or LED dot-matrix textures matching this trainset in our live Board Studio (available separately for ₹${asset.board_template.price || "0"}).`}
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    {asset.can_download ? (
                      <Link
                        href={`/board-studio?template=${asset.board_template.id}`}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white shadow-md transition-all"
                      >
                        <span>Customize in Board Studio</span>
                        <span>→</span>
                      </Link>
                    ) : showSeparateBuy ? (
                      <Link
                        href={`/board-studio?template=${asset.board_template.id}`}
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/5 hover:bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition-colors"
                      >
                        <span>Buy Board Separately (₹{asset.board_template.price})</span>
                        <span>→</span>
                      </Link>
                    ) : (
                      <Link
                        href={`/board-studio?template=${asset.board_template.id}`}
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 px-3.5 py-2.5 text-xs font-semibold text-emerald-300 transition-colors"
                      >
                        <span>Preview Board in Studio</span>
                        <span>→</span>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
          <ComboPackContents asset={asset} />
          <AssetActions asset={asset} />
          <div className="mt-6 grid gap-3 text-sm text-slate-300 sm:grid-cols-2">
            <span className="flex items-center gap-2 rounded border border-white/10 bg-white/[0.03] p-3">
              <ShieldCheck className="shrink-0 text-rail-amber" size={16} />
              <span>Account protected access</span>
            </span>
            <span className="flex items-center gap-2 rounded border border-white/10 bg-white/[0.03] p-3">
              <CheckCircle2 className="shrink-0 text-rail-amber" size={16} />
              <span>Version updates tracked</span>
            </span>
          </div>
        </div>
      </div>
      <div id="specifications">
        <ProductSpecifications asset={asset} />
      </div>

      <ReviewSection assetId={asset.id} initialReviews={asset.reviews} />
      <div className="mx-auto mt-12 max-w-7xl">
        <Link href="/assets" className="text-sm text-rail-amber hover:underline">← Back to marketplace</Link>
      </div>
    </section>
  );
}
