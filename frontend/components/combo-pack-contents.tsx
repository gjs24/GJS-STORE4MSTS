"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Clock, Download, Layers, Loader2, Lock, Sparkles, Ticket, TrainFront } from "lucide-react";
import { CountdownTimer } from "@/components/countdown-timer";
import { formatVersion, normalizeImageUrl, type Asset } from "@/lib/api";
import { downloadAsset } from "@/lib/store-api";

export function ComboPackContents({ asset }: { asset: Asset }) {
  const [busyId, setBusyId] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState("");

  if (!asset.is_combo_pack || !asset.combo_items_summary || asset.combo_items_summary.length === 0) {
    return null;
  }

  const items = asset.combo_items_summary;
  const totalValue = Number(asset.combo_total_value || 0);
  const savings = Number(asset.combo_savings_amount || 0);
  const prorationDiscount = Number(asset.combo_proration_discount || 0);
  const userOwnsPack = Boolean(asset.user_owns_base || asset.can_download);
  const maxBuyers = Number(asset.combo_max_buyers || 0);
  const slotsRemaining = asset.combo_slots_remaining;
  const isSoldOut = maxBuyers > 0 && slotsRemaining === 0;

  async function handleDownloadItem(itemId: number, title: string) {
    setBusyId(itemId);
    setStatusMessage("");
    try {
      const result = await downloadAsset(itemId);
      const link = document.createElement("a");
      link.href = result.url;
      if (result.filename) {
        link.download = result.filename;
      } else {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      document.body.appendChild(link);
      link.click();
      link.remove();
      if (result.revoke) {
        window.setTimeout(result.revoke, 60000);
      }
      setStatusMessage(`Download started for ${title}.`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : `Could not download ${title}.`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div
      id="combo-pack-items"
      className="mt-6 rounded-2xl border border-indigo-500/35 bg-gradient-to-br from-indigo-950/35 via-slate-900/75 to-black/70 p-5 shadow-xl space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/40 bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-indigo-200">
              <Layers size={12} />
              {asset.combo_pass_type === "PASS" ? "Season / VIP Pass" : "Combo Pack"}
            </span>
            <span className="text-xs font-semibold text-slate-300">{items.length} Products Included</span>
            {maxBuyers > 0 && slotsRemaining !== null && slotsRemaining !== undefined && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  isSoldOut
                    ? "border-rose-400/40 bg-rose-500/20 text-rose-200"
                    : "border-amber-400/40 bg-amber-500/20 text-amber-200"
                }`}
              >
                <Ticket size={11} />
                {isSoldOut ? "Sold Out" : `${slotsRemaining} / ${maxBuyers} Passes Left`}
              </span>
            )}
          </div>
          <h2 className="mt-1.5 text-lg font-extrabold text-white">
            {userOwnsPack ? "Your Unlocked Pack Library" : "What's Included in This Pack"}
          </h2>
        </div>

        {totalValue > 0 && (
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Combined Value</p>
            <p className="text-sm font-bold text-slate-300 line-through">₹{totalValue.toFixed(2)}</p>
            {savings > 0 && (
              <p className="text-xs font-extrabold text-emerald-400">Save ₹{savings.toFixed(2)}</p>
            )}
          </div>
        )}
      </div>

      {(asset.combo_starts_at || asset.combo_ends_at) && !userOwnsPack && (
        <CountdownTimer
          startDate={asset.combo_starts_at}
          endDate={asset.combo_ends_at}
          startLabel="Pass Sale Opens In"
          endLabel="Limited Pass Ends In"
          completedLabel="Pass Sale Ended"
          theme="amber"
          icon="timer"
        />
      )}

      {asset.combo_existing_user_price_applied && !userOwnsPack && (
        <div className="flex items-center gap-2 rounded-lg border border-purple-500/35 bg-purple-950/35 px-3.5 py-2.5 text-xs text-purple-200">
          <Sparkles size={15} className="shrink-0 text-purple-400" />
          <span>
            <strong>Existing Customer Loyalty Price Unlocked:</strong> You pay{" "}
            <strong>₹{asset.user_effective_price}</strong> instead of the regular ₹{asset.price} new-user price!
          </span>
        </div>
      )}

      {asset.combo_buy_blocked_reason && !userOwnsPack && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-950/35 px-3.5 py-2.5 text-xs text-rose-200">
          <Lock size={15} className="mt-0.5 shrink-0 text-rose-400" />
          <span>{asset.combo_buy_blocked_reason}</span>
        </div>
      )}

      {(prorationDiscount > 0 || (asset.combo_owned_count || 0) > 0) && !userOwnsPack && (
        <div className="rounded-lg border border-emerald-500/35 bg-emerald-950/35 p-3.5 text-xs text-emerald-100 space-y-2">
          <div className="flex items-center gap-2 font-bold text-emerald-200">
            <Sparkles size={15} className="shrink-0 text-emerald-400" />
            <span>Your Personalized Combo Price Breakdown</span>
          </div>
          <div className="grid gap-1 text-slate-200 border-t border-emerald-500/20 pt-2">
            <div className="flex justify-between">
              <span>Already Owned ({asset.combo_owned_count} {asset.combo_owned_count === 1 ? "item" : "items"}):</span>
              <span className="font-semibold text-emerald-300">-₹{Number(asset.combo_owned_value || 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Remaining Unowned Items Value:</span>
              <span className="font-semibold text-white">₹{Number(asset.combo_unowned_value || 0).toFixed(2)}</span>
            </div>
            {prorationDiscount > 0 && (
              <div className="flex justify-between">
                <span>
                  Existing-Owner Loyalty Discount
                  {asset.combo_proration_mode === "REMAINING_VALUE_PERCENT" && asset.combo_remaining_discount_percent
                    ? ` (${asset.combo_remaining_discount_percent}% OFF)`
                    : ""}:
                </span>
                <span className="font-bold text-emerald-300">-₹{prorationDiscount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-emerald-500/20 pt-1 text-sm font-black text-white">
              <span>Final Price to Complete Pack:</span>
              <span className="text-emerald-300">₹{asset.user_effective_price || asset.price}</span>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-2.5">
        {items.map((item) => {
          const thumb = normalizeImageUrl(item.thumbnail);
          return (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/40 p-3 transition hover:border-white/20"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-slate-900 flex items-center justify-center">
                  {thumb ? (
                    <Image src={thumb} alt={item.title} fill sizes="96px" className="object-cover" />
                  ) : (
                    <TrainFront size={22} className="text-slate-500" />
                  )}
                </div>

                <div className="min-w-0">
                  <Link
                    href={`/assets/${item.slug}`}
                    className="block truncate text-sm font-bold text-white hover:text-rail-amber transition-colors"
                  >
                    {item.title}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="text-slate-400">{formatVersion(item.version)}</span>
                    <span className="text-white/20">•</span>
                    <span className="text-slate-300 font-semibold">
                      Value: {Number(item.price) > 0 ? `₹${item.price}` : "Free"}
                    </span>
                    {item.is_upcoming ? (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 border border-amber-400/30 px-1.5 py-0.5 font-semibold text-amber-300">
                        <Clock size={11} />
                        {item.release_date
                          ? `Releases ${new Date(item.release_date).toLocaleDateString("en-IN", { dateStyle: "medium" })}`
                          : "Upcoming (Auto-Unlocks)"}
                      </span>
                    ) : item.already_owned && !userOwnsPack ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 border border-emerald-400/30 px-1.5 py-0.5 font-semibold text-emerald-300">
                        <CheckCircle2 size={11} /> Already Owned
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {item.can_download ? (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleDownloadItem(item.id, item.title)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rail-red hover:bg-rail-red/90 px-3 py-2 text-xs font-bold text-white transition disabled:opacity-60"
                  >
                    {busyId === item.id ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                    <span>{busyId === item.id ? "Preparing..." : "Download"}</span>
                  </button>
                ) : userOwnsPack && item.is_upcoming ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-950/40 px-3 py-1.5 text-xs font-semibold text-cyan-200">
                    <CheckCircle2 size={13} /> Unlocked on Release
                  </span>
                ) : (
                  <Link
                    href={`/assets/${item.slug}`}
                    className="inline-flex items-center rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 transition"
                  >
                    View Item
                  </Link>
                )}

                {userOwnsPack && item.board_template && (
                  <Link
                    href={`/board-studio?template=${item.board_template.id}`}
                    className="inline-flex items-center rounded-lg border border-emerald-500/35 bg-emerald-950/35 hover:bg-emerald-900/50 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 transition"
                  >
                    Board Studio
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {statusMessage && (
        <p className="text-xs font-medium text-rail-amber">{statusMessage}</p>
      )}
    </div>
  );
}
