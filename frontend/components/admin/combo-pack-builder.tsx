"use client";

import { useMemo, useState } from "react";
import { Layers, PackageCheck, Search, Sparkles } from "lucide-react";
import { formatDateTimeLocal, toIsoDateTimeOrEmpty } from "@/lib/admin-api";
import type { Asset } from "@/lib/api";

export type ComboPackConfig = {
  is_combo_pack: boolean;
  combo_pass_type: "COMBO" | "PASS";
  combo_items: number[];
  combo_board_templates: string[];
  combo_include_addons: boolean;
  combo_include_board_templates: boolean;
  combo_auto_grant_future_items: boolean;
  combo_prorate_owned: boolean;
  combo_proration_mode: "NONE" | "REMAINING_VALUE_PERCENT" | "COUNT_SPLIT";
  combo_remaining_discount_percent: number;
  combo_min_prorated_price: string;
  combo_max_buyers: number;
  combo_manual_remaining_enabled: boolean;
  combo_manual_remaining_slots: string;
  combo_starts_at: string;
  combo_ends_at: string;
  combo_audience: "ALL" | "EXISTING_ONLY" | "NEW_ONLY";
  combo_existing_rule: "ANY_PURCHASE" | "ANY_PACK_ITEM" | "SPECIFIC_ASSETS";
  combo_required_assets: number[];
  combo_existing_user_price: string;
};

export const DEFAULT_COMBO_PACK_CONFIG: ComboPackConfig = {
  is_combo_pack: false,
  combo_pass_type: "COMBO",
  combo_items: [],
  combo_board_templates: [],
  combo_include_addons: true,
  combo_include_board_templates: true,
  combo_auto_grant_future_items: true,
  combo_prorate_owned: false,
  combo_proration_mode: "NONE",
  combo_remaining_discount_percent: 15,
  combo_min_prorated_price: "0.00",
  combo_max_buyers: 0,
  combo_manual_remaining_enabled: false,
  combo_manual_remaining_slots: "",
  combo_starts_at: "",
  combo_ends_at: "",
  combo_audience: "ALL",
  combo_existing_rule: "ANY_PACK_ITEM",
  combo_required_assets: [],
  combo_existing_user_price: "",
};

export function comboConfigFromAsset(data: Asset): ComboPackConfig {
  return {
    is_combo_pack: Boolean(data.is_combo_pack),
    combo_pass_type: (data.combo_pass_type as "COMBO" | "PASS") || "COMBO",
    combo_items: Array.isArray(data.combo_items) ? data.combo_items : [],
    combo_board_templates: Array.isArray(data.combo_board_templates) ? data.combo_board_templates : [],
    combo_include_addons: data.combo_include_addons !== false,
    combo_include_board_templates: data.combo_include_board_templates !== false,
    combo_auto_grant_future_items: data.combo_auto_grant_future_items !== false,
    combo_prorate_owned: Boolean(data.combo_prorate_owned),
    combo_proration_mode:
      data.combo_proration_mode || (data.combo_prorate_owned ? "COUNT_SPLIT" : "NONE"),
    combo_remaining_discount_percent: Number(data.combo_remaining_discount_percent ?? 15),
    combo_min_prorated_price: data.combo_min_prorated_price ? String(data.combo_min_prorated_price) : "0.00",
    combo_max_buyers: Number(data.combo_max_buyers || 0),
    combo_manual_remaining_enabled: Boolean(data.combo_manual_remaining_enabled),
    combo_manual_remaining_slots:
      data.combo_manual_remaining_slots !== null && data.combo_manual_remaining_slots !== undefined
        ? String(data.combo_manual_remaining_slots)
        : "",
    combo_starts_at: data.combo_starts_at ? formatDateTimeLocal(data.combo_starts_at) : "",
    combo_ends_at: data.combo_ends_at ? formatDateTimeLocal(data.combo_ends_at) : "",
    combo_audience: data.combo_audience || "ALL",
    combo_existing_rule: data.combo_existing_rule || "ANY_PACK_ITEM",
    combo_required_assets: Array.isArray(data.combo_required_assets) ? data.combo_required_assets : [],
    combo_existing_user_price:
      data.combo_existing_user_price !== null && data.combo_existing_user_price !== undefined
        ? String(data.combo_existing_user_price)
        : "",
  };
}

export function appendComboPackFormData(formData: FormData, config: ComboPackConfig) {
  formData.set("is_combo_pack", String(config.is_combo_pack));
  formData.set("combo_pass_type", config.combo_pass_type);
  formData.set("combo_include_addons", String(config.combo_include_addons));
  formData.set("combo_include_board_templates", String(config.combo_include_board_templates));
  formData.set("combo_auto_grant_future_items", String(config.combo_auto_grant_future_items));
  formData.set("combo_prorate_owned", String(config.combo_proration_mode !== "NONE"));
  formData.set("combo_proration_mode", config.combo_proration_mode);
  formData.set(
    "combo_remaining_discount_percent",
    String(Math.min(100, Math.max(0, Number(config.combo_remaining_discount_percent) || 0)))
  );
  formData.set("combo_min_prorated_price", config.combo_min_prorated_price.trim() || "0.00");
  formData.set("combo_max_buyers", String(Math.max(0, Number(config.combo_max_buyers) || 0)));
  formData.set("combo_manual_remaining_enabled", String(Boolean(config.combo_manual_remaining_enabled)));
  formData.set(
    "combo_manual_remaining_slots",
    config.combo_manual_remaining_slots.trim() !== ""
      ? String(Math.max(0, Math.floor(Number(config.combo_manual_remaining_slots) || 0)))
      : ""
  );
  formData.set("combo_starts_at", config.combo_starts_at ? toIsoDateTimeOrEmpty(config.combo_starts_at) : "");
  formData.set("combo_ends_at", config.combo_ends_at ? toIsoDateTimeOrEmpty(config.combo_ends_at) : "");
  formData.set("combo_audience", config.combo_audience);
  formData.set("combo_existing_rule", config.combo_existing_rule);
  formData.set(
    "combo_existing_user_price",
    config.combo_existing_user_price.trim() !== "" ? config.combo_existing_user_price.trim() : ""
  );

  formData.delete("combo_items");
  if (config.is_combo_pack && config.combo_items.length > 0) {
    config.combo_items.forEach((id) => formData.append("combo_items", String(id)));
  } else {
    formData.set("combo_items", "[]");
  }

  formData.delete("combo_required_assets");
  if (config.is_combo_pack && config.combo_existing_rule === "SPECIFIC_ASSETS" && config.combo_required_assets.length > 0) {
    config.combo_required_assets.forEach((id) => formData.append("combo_required_assets", String(id)));
  } else {
    formData.set("combo_required_assets", "[]");
  }

  formData.delete("combo_board_templates");
  if (config.is_combo_pack && config.combo_board_templates.length > 0) {
    config.combo_board_templates.forEach((id) => formData.append("combo_board_templates", id));
  } else {
    formData.set("combo_board_templates", "[]");
  }
}

interface ComboPackBuilderProps {
  config: ComboPackConfig;
  onChange: (next: ComboPackConfig) => void;
  availableAssets: Asset[];
  boardTemplates: Array<{ id: string; name: string; price?: string | number; is_paid?: boolean }>;
  currentAssetId?: number;
  sellingPrice?: number;
  realSoldCount?: number;
  realSlotsRemaining?: number | null;
}

export function ComboPackBuilder({
  config,
  onChange,
  availableAssets,
  boardTemplates,
  currentAssetId,
  sellingPrice = 0,
  realSoldCount,
  realSlotsRemaining,
}: ComboPackBuilderProps) {
  const [assetSearch, setAssetSearch] = useState("");

  const selectableAssets = useMemo(
    () =>
      availableAssets.filter(
        (a) => a.id !== currentAssetId && !a.is_combo_pack
      ),
    [availableAssets, currentAssetId]
  );

  const filteredAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    if (!q) return selectableAssets;
    return selectableAssets.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        (a.category?.name || "").toLowerCase().includes(q)
    );
  }, [selectableAssets, assetSearch]);

  const selectedAssets = useMemo(
    () => selectableAssets.filter((a) => config.combo_items.includes(a.id)),
    [selectableAssets, config.combo_items]
  );

  const getItemValue = (a: Asset) => {
    const base = Number(a.price || 0);
    const updateFee = a.has_paid_update ? Number(a.update_price || 0) : 0;
    const computed = base + (updateFee > 0 ? updateFee : 0);
    return a.regular_price ? Math.max(computed, Number(a.regular_price)) : computed;
  };

  const totalValue = useMemo(
    () => selectedAssets.reduce((sum, a) => sum + getItemValue(a), 0),
    [selectedAssets]
  );

  const savings = Math.max(0, totalValue - sellingPrice);
  const savingsPct = totalValue > 0 ? Math.round((savings / totalValue) * 100) : 0;

  const toggleAsset = (id: number) => {
    const exists = config.combo_items.includes(id);
    onChange({
      ...config,
      combo_items: exists
        ? config.combo_items.filter((x) => x !== id)
        : [...config.combo_items, id],
    });
  };

  const toggleBoard = (id: string) => {
    const exists = config.combo_board_templates.includes(id);
    onChange({
      ...config,
      combo_board_templates: exists
        ? config.combo_board_templates.filter((x) => x !== id)
        : [...config.combo_board_templates, id],
    });
  };

  const toggleRequiredAsset = (id: number) => {
    const exists = config.combo_required_assets.includes(id);
    onChange({
      ...config,
      combo_required_assets: exists
        ? config.combo_required_assets.filter((x) => x !== id)
        : [...config.combo_required_assets, id],
    });
  };

  return (
    <div className="md:col-span-2 rounded-xl border border-indigo-500/35 bg-gradient-to-br from-indigo-950/35 via-slate-900/60 to-black/50 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-base font-bold text-indigo-200">
            <Layers size={18} className="text-indigo-400" />
            <span>Combo Pack / Season Pass Builder</span>
          </p>
          <p className="text-xs text-slate-400 mt-0.5">
            Bundle multiple released or upcoming products (and optional Nameboards) as a single purchasable pack at one price.
          </p>
        </div>
        <label className="flex items-center gap-2.5 rounded-lg border border-indigo-400/30 bg-black/40 px-3.5 py-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={config.is_combo_pack}
            onChange={(e) => onChange({ ...config, is_combo_pack: e.target.checked })}
            className="h-4 w-4 accent-indigo-500"
          />
          <span className="text-sm font-semibold text-white">Enable Combo Pack / Pass</span>
        </label>
      </div>

      {config.is_combo_pack && (
        <div className="space-y-5 pt-3 border-t border-white/10">
          {/* Live Value Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-lg border border-white/10 bg-black/40 p-3">
              <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Included Products</p>
              <p className="text-lg font-black text-white mt-0.5">{selectedAssets.length} Items</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-black/40 p-3">
              <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Combined Individual Value</p>
              <p className="text-lg font-black text-cyan-300 mt-0.5">₹{totalValue.toFixed(2)}</p>
            </div>
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 p-3">
              <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">Customer Savings</p>
              <p className="text-lg font-black text-emerald-300 mt-0.5">
                ₹{savings.toFixed(2)} {savingsPct > 0 ? `(${savingsPct}% OFF)` : ""}
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold text-slate-300">Pack Display Style</span>
              <select
                value={config.combo_pass_type}
                onChange={(e) =>
                  onChange({ ...config, combo_pass_type: e.target.value as "COMBO" | "PASS" })
                }
                className="mt-1.5 w-full rounded border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white"
              >
                <option value="COMBO">Combo Pack (Bundle Deal)</option>
                <option value="PASS">Season / VIP Pass (All-Access Style)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-300">
                Existing-Owner Proration Mode
              </span>
              <select
                value={config.combo_proration_mode}
                onChange={(e) => {
                  const mode = e.target.value as "NONE" | "REMAINING_VALUE_PERCENT" | "COUNT_SPLIT";
                  onChange({
                    ...config,
                    combo_proration_mode: mode,
                    combo_prorate_owned: mode !== "NONE",
                  });
                }}
                className="mt-1.5 w-full rounded border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white"
              >
                <option value="NONE">Fixed Pack Price (No Proration)</option>
                <option value="REMAINING_VALUE_PERCENT">Remaining Value − Admin Discount % (Recommended)</option>
                <option value="COUNT_SPLIT">Equal Count Split (Legacy)</option>
              </select>
            </label>
          </div>

          {config.combo_proration_mode !== "NONE" && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                🧮 Existing-Owner Discount % &amp; Live Price Simulation
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {config.combo_proration_mode === "REMAINING_VALUE_PERCENT" && (
                  <label className="block">
                    <span className="text-xs text-slate-300">Admin Discount % on Remaining Items (0–100%)</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={config.combo_remaining_discount_percent}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          combo_remaining_discount_percent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                        })
                      }
                      className="mt-1 w-full rounded border border-emerald-400/30 bg-black/50 px-3 py-2 text-sm text-emerald-200"
                    />
                  </label>
                )}
                <label className="block">
                  <span className="text-xs text-slate-300">Minimum Price Floor in ₹ (Optional)</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={config.combo_min_prorated_price}
                    onChange={(e) => onChange({ ...config, combo_min_prorated_price: e.target.value })}
                    className="mt-1 w-full rounded border border-white/10 bg-black/50 px-3 py-2 text-sm text-white"
                  />
                </label>
              </div>

              {selectedAssets.length >= 2 && config.combo_proration_mode === "REMAINING_VALUE_PERCENT" && (
                <div className="rounded border border-white/10 bg-black/40 p-3 text-xs space-y-1.5">
                  <p className="font-semibold text-slate-200">Live Price Preview for Customers:</p>
                  <div className="flex justify-between text-slate-300">
                    <span>New User (owns 0 items):</span>
                    <span className="font-bold text-white">₹{sellingPrice.toFixed(2)} (saves ₹{savings.toFixed(2)})</span>
                  </div>
                  {selectedAssets.map((ownedItem) => {
                    const ownedVal = getItemValue(ownedItem);
                    const remVal = Math.max(0, totalValue - ownedVal);
                    const pct = Math.min(100, Math.max(0, Number(config.combo_remaining_discount_percent) || 0));
                    const disc = (remVal * pct) / 100;
                    const floor = Number(config.combo_min_prorated_price || 0);
                    const finalP = Math.min(remVal, Math.max(floor, remVal - disc));
                    return (
                      <div key={ownedItem.id} className="flex justify-between text-emerald-200">
                        <span className="truncate pr-2">
                          Already owns <strong>{ownedItem.title}</strong> (₹{ownedVal.toFixed(0)}):
                        </span>
                        <span className="shrink-0 font-bold">
                          Pays ₹{finalP.toFixed(2)} ({pct}% off ₹{remVal.toFixed(0)})
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Schedule & Buyer Limit */}
          <div className="rounded-lg border border-amber-500/25 bg-amber-950/15 p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
              ⏱️ Pass Schedule &amp; Buyer Purchase Limit
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="text-xs text-slate-300">Max Buyers Limit (0 = Unlimited)</span>
                <input
                  type="number"
                  min="0"
                  value={config.combo_max_buyers || ""}
                  placeholder="0 (Unlimited)"
                  onChange={(e) =>
                    onChange({ ...config, combo_max_buyers: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="mt-1 w-full rounded border border-white/10 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-300">Pass Opens At (Start Timer)</span>
                <input
                  type="datetime-local"
                  value={config.combo_starts_at}
                  onChange={(e) => onChange({ ...config, combo_starts_at: e.target.value })}
                  className="mt-1 w-full rounded border border-white/10 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-300">Pass Ends At (Expiry Timer)</span>
                <input
                  type="datetime-local"
                  value={config.combo_ends_at}
                  onChange={(e) => onChange({ ...config, combo_ends_at: e.target.value })}
                  className="mt-1 w-full rounded border border-white/10 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </label>
            </div>

            {/* Optional Manual Remaining Slots Display Override */}
            <div className="rounded-lg border border-white/10 bg-black/35 p-3 space-y-2.5">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.combo_manual_remaining_enabled}
                  onChange={(e) =>
                    onChange({ ...config, combo_manual_remaining_enabled: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 accent-amber-500"
                />
                <div>
                  <span className="text-xs font-semibold text-amber-200 block">
                    Manual Remaining Slots Override (Urgency Display)
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Manually display fewer remaining slots (e.g. 6/10 instead of 10/10) without affecting real sales or Total Sale Revenue. Disable anytime to show real remaining slots.
                  </span>
                </div>
              </label>

              {config.combo_max_buyers > 0 && (
                <div className="rounded border border-emerald-500/30 bg-emerald-950/25 px-3 py-2 text-xs text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>Original Real Remaining (Admin Only):</strong>{" "}
                    {realSlotsRemaining !== undefined && realSlotsRemaining !== null
                      ? realSlotsRemaining
                      : Math.max(0, config.combo_max_buyers - (realSoldCount ?? 0))}{" "}
                    / {config.combo_max_buyers} slots
                  </span>
                  <span className="text-emerald-300/85">
                    Real Paid Buyers: <strong>{realSoldCount ?? 0}</strong>
                  </span>
                </div>
              )}

              {config.combo_manual_remaining_enabled && (
                <div className="grid gap-2 sm:grid-cols-2 items-center pt-1">
                  <label className="block">
                    <span className="text-xs text-slate-300">
                      Show Remaining Slots {config.combo_max_buyers > 0 ? `(out of ${config.combo_max_buyers})` : "(Set Max Buyers > 0 above)"}
                    </span>
                    <input
                      type="number"
                      min="0"
                      max={config.combo_max_buyers > 0 ? config.combo_max_buyers : undefined}
                      value={config.combo_manual_remaining_slots}
                      placeholder={config.combo_max_buyers > 0 ? `e.g. ${Math.max(1, config.combo_max_buyers - 3)}` : "e.g. 6"}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          combo_manual_remaining_slots: e.target.value,
                        })
                      }
                      className="mt-1 w-full rounded border border-amber-400/30 bg-black/50 px-3 py-1.5 text-sm text-white"
                    />
                  </label>
                  <p className="text-[11px] text-amber-200/80">
                    Buyers will see <strong>{config.combo_manual_remaining_slots || "0"} / {config.combo_max_buyers || "0"} left</strong> while revenue stays 100% real.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* New Users vs. Existing Buyers Controller */}
          <div className="rounded-lg border border-purple-500/30 bg-purple-950/20 p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-purple-300">
              👥 New Users vs. Existing Buyers Controller
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="text-xs text-slate-300">Who Can Buy This Pass?</span>
                <select
                  value={config.combo_audience}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      combo_audience: e.target.value as "ALL" | "EXISTING_ONLY" | "NEW_ONLY",
                    })
                  }
                  className="mt-1 w-full rounded border border-white/10 bg-black/50 px-3 py-2 text-sm text-white"
                >
                  <option value="ALL">Everyone (New &amp; Existing Users)</option>
                  <option value="EXISTING_ONLY">Existing Buyers Only (New Users Blocked)</option>
                  <option value="NEW_ONLY">New Users Only (First-Time Buyers)</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs text-slate-300">Existing Buyer Qualification Rule</span>
                <select
                  value={config.combo_existing_rule}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      combo_existing_rule: e.target.value as
                        | "ANY_PURCHASE"
                        | "ANY_PACK_ITEM"
                        | "SPECIFIC_ASSETS",
                    })
                  }
                  className="mt-1 w-full rounded border border-white/10 bg-black/50 px-3 py-2 text-sm text-white"
                >
                  <option value="ANY_PACK_ITEM">Owns At Least 1 Item in This Pack</option>
                  <option value="ANY_PURCHASE">Owns Any Previous Store Product</option>
                  <option value="SPECIFIC_ASSETS">Owns Specific Selected Products</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs text-slate-300">
                  Existing Buyer Special Price in ₹ (Optional)
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={config.combo_existing_user_price}
                  placeholder="Leave empty for standard price"
                  onChange={(e) =>
                    onChange({ ...config, combo_existing_user_price: e.target.value })
                  }
                  className="mt-1 w-full rounded border border-purple-400/30 bg-black/50 px-3 py-2 text-sm text-purple-100"
                />
              </label>
            </div>

            {config.combo_existing_rule === "SPECIFIC_ASSETS" && (
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] font-semibold text-purple-200">
                  Select Required Products to Qualify as Existing Buyer:
                </span>
                <div className="max-h-36 overflow-y-auto rounded border border-white/10 bg-black/40 p-2 grid gap-1.5 sm:grid-cols-2">
                  {selectableAssets.map((item) => {
                    const checked = config.combo_required_assets.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        className={`flex items-center gap-2 rounded border px-2.5 py-1.5 text-xs cursor-pointer ${
                          checked
                            ? "border-purple-400/50 bg-purple-500/20 text-white"
                            : "border-white/10 bg-black/30 text-slate-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRequiredAsset(item.id)}
                          className="h-3.5 w-3.5 accent-purple-500"
                        />
                        <span className="truncate">{item.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Product Picker */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                <PackageCheck size={14} /> Select Included Products (Released or Upcoming)
              </span>
              <div className="relative w-full sm:w-64">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={assetSearch}
                  onChange={(e) => setAssetSearch(e.target.value)}
                  placeholder="Filter products..."
                  className="w-full rounded border border-white/10 bg-black/50 pl-8 pr-3 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto rounded-lg border border-white/10 bg-black/40 divide-y divide-white/5">
              {filteredAssets.length === 0 ? (
                <p className="p-4 text-xs text-slate-400 text-center">No matching products found.</p>
              ) : (
                filteredAssets.map((item) => {
                  const checked = config.combo_items.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className={`flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer transition-colors ${
                        checked ? "bg-indigo-500/15" : "hover:bg-white/[0.03]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAsset(item.id)}
                          className="h-4 w-4 shrink-0 accent-indigo-500"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white truncate">{item.title}</p>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                            <span>{item.category?.name || "Asset"}</span>
                            <span>•</span>
                            <span>{item.version}</span>
                            {item.is_upcoming ? (
                              <span className="rounded bg-amber-500/20 border border-amber-400/30 px-1.5 py-0.2 text-[10px] font-bold text-amber-300">
                                UPCOMING (Auto-Unlocks on Release)
                              </span>
                            ) : (
                              <span className="rounded bg-emerald-500/15 border border-emerald-400/30 px-1.5 py-0.2 text-[10px] font-semibold text-emerald-300">
                                RELEASED
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-bold text-cyan-300">
                        {item.is_free ? "Free" : `₹${getItemValue(item).toFixed(2)}`}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          {/* Extra Board Templates */}
          {boardTemplates.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Sparkles size={14} /> Optional Extra Board Studio Templates
              </span>
              <div className="max-h-40 overflow-y-auto rounded-lg border border-white/10 bg-black/40 p-2 grid gap-1.5 sm:grid-cols-2">
                {boardTemplates.map((tpl) => {
                  const checked = config.combo_board_templates.includes(tpl.id);
                  return (
                    <label
                      key={tpl.id}
                      className={`flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-xs cursor-pointer ${
                        checked
                          ? "border-amber-400/50 bg-amber-500/15 text-white"
                          : "border-white/10 bg-black/30 text-slate-300 hover:bg-white/5"
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleBoard(tpl.id)}
                          className="h-3.5 w-3.5 accent-amber-500"
                        />
                        <span className="truncate">{tpl.name}</span>
                      </span>
                      <span className="shrink-0 text-amber-300 font-semibold">
                        {tpl.is_paid ? `₹${tpl.price}` : "Free"}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Behavior Toggles */}
          <div className="grid gap-2.5 sm:grid-cols-2 text-xs text-slate-200">
            <label className="flex items-start gap-2.5 rounded border border-white/10 bg-black/30 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={config.combo_auto_grant_future_items}
                onChange={(e) =>
                  onChange({ ...config, combo_auto_grant_future_items: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 accent-indigo-500"
              />
              <span>
                <strong className="block text-white">Auto-Grant Future Pass Additions</strong>
                <span className="text-slate-400">
                  If you add new items to this pack later, existing buyers get them automatically.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 rounded border border-white/10 bg-black/30 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={config.combo_prorate_owned}
                onChange={(e) =>
                  onChange({ ...config, combo_prorate_owned: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 accent-indigo-500"
              />
              <span>
                <strong className="block text-white">Smart &quot;Complete Your Pack&quot; Proration</strong>
                <span className="text-slate-400">
                  Automatically deduct a proportional discount if the customer already owns some items.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 rounded border border-white/10 bg-black/30 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={config.combo_include_addons}
                onChange={(e) =>
                  onChange({ ...config, combo_include_addons: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 accent-indigo-500"
              />
              <span>
                <strong className="block text-white">Include Feature Add-ons</strong>
                <span className="text-slate-400">
                  Unlock active feature add-ons of bundled products.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 rounded border border-white/10 bg-black/30 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={config.combo_include_board_templates}
                onChange={(e) =>
                  onChange({ ...config, combo_include_board_templates: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 accent-indigo-500"
              />
              <span>
                <strong className="block text-white">Include Linked Nameboards</strong>
                <span className="text-slate-400">
                  Unlock bundled Board Studio templates of included products.
                </span>
              </span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
