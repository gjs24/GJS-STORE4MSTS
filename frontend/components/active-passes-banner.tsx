"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Layers, Lock, Sparkles, Ticket } from "lucide-react";
import { CountdownTimer } from "@/components/countdown-timer";
import { API_URL, getAssets, type Asset } from "@/lib/api";
import { isLoggedIn, userGet } from "@/lib/store-api";

export function ActivePassesBanner() {
  const [passes, setPasses] = useState<Asset[]>([]);

  useEffect(() => {
    const loadPasses = async () => {
      try {
        const list = isLoggedIn()
          ? await userGet<Asset[]>("/assets/")
          : await getAssets("/assets/");
        const comboList = (Array.isArray(list) ? list : []).filter(
          (a) => a.is_combo_pack && !a.distribution_stopped
        );
        setPasses(comboList);
      } catch {
        // Silent fallback if offline
      }
    };
    loadPasses();
  }, []);

  if (passes.length === 0) return null;

  return (
    <div className="mb-8 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
          <Ticket size={18} className="text-rail-amber" />
          <span>Active &amp; Scheduled Combo Passes</span>
        </h2>
        <Link href="/assets" className="text-xs font-semibold text-rail-amber hover:underline">
          View all in store →
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {passes.map((pack) => {
          const maxBuyers = Number(pack.combo_max_buyers || 0);
          const slotsRemaining = pack.combo_slots_remaining;
          const isSoldOut = maxBuyers > 0 && slotsRemaining === 0;
          const userOwns = Boolean(pack.user_owns_base || pack.can_download);

          return (
            <div
              key={pack.id}
              className="rounded-xl border border-indigo-500/35 bg-gradient-to-br from-indigo-950/35 via-slate-900/75 to-black/60 p-4 space-y-3 shadow-lg"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded bg-indigo-500/20 border border-indigo-400/35 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-indigo-200">
                      <Layers size={11} />
                      {pack.combo_pass_type === "PASS" ? "Season Pass" : "Combo Pack"}
                    </span>
                    {maxBuyers > 0 && slotsRemaining !== null && slotsRemaining !== undefined && (
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          isSoldOut
                            ? "bg-rose-500/20 border border-rose-400/40 text-rose-200"
                            : "bg-amber-500/20 border border-amber-400/40 text-amber-200"
                        }`}
                      >
                        {isSoldOut ? "Sold Out" : `🎟️ ${slotsRemaining} / ${maxBuyers} Left`}
                      </span>
                    )}
                    {userOwns ? (
                      <span className="rounded bg-emerald-500/20 border border-emerald-400/35 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        ✅ Unlocked in Library
                      </span>
                    ) : pack.combo_existing_user_price_applied ? (
                      <span className="inline-flex items-center gap-1 rounded bg-purple-500/20 border border-purple-400/35 px-2 py-0.5 text-[10px] font-bold text-purple-200">
                        <Sparkles size={10} /> Existing Owner Price: ₹{pack.user_effective_price}
                      </span>
                    ) : pack.combo_audience === "EXISTING_ONLY" && !pack.combo_user_qualifies_existing ? (
                      <span className="inline-flex items-center gap-1 rounded bg-slate-800 border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                        <Lock size={10} /> Existing Buyers Only
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-white">{pack.title}</h3>
                </div>

                <Link
                  href={`/assets/${pack.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rail-red hover:bg-rail-red/90 px-3 py-1.5 text-xs font-bold text-white shrink-0 transition"
                >
                  <span>{userOwns ? "Open Pass" : `₹${pack.user_effective_price || pack.price}`}</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              {(pack.combo_starts_at || pack.combo_ends_at) && (
                <CountdownTimer
                  startDate={pack.combo_starts_at}
                  endDate={pack.combo_ends_at}
                  startLabel="Pass Opens In"
                  endLabel="Pass Sale Ends In"
                  completedLabel="Pass Sale Ended"
                  theme="amber"
                  icon="timer"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
