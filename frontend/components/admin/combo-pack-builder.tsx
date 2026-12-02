"use client";

import { useMemo, useState } from "react";
import { Layers, PackageCheck, Search, Sparkles } from "lucide-react";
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
  combo_min_prorated_price: string;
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
  combo_min_prorated_price: "0.00",
};

export function appendComboPackFormData(formData: FormData, config: ComboPackConfig) {
  formData.set("is_combo_pack", String(config.is_combo_pack));
  formData.set("combo_pass_type", config.combo_pass_type);
  formData.set("combo_include_addons", String(config.combo_include_addons));
  formData.set("combo_include_board_templates", String(config.combo_include_board_templates));
  formData.set("combo_auto_grant_future_items", String(config.combo_auto_grant_future_items));
  formData.set("combo_prorate_owned", String(config.combo_prorate_owned));
  formData.set("combo_min_prorated_price", config.combo_min_prorated_price.trim() || "0.00");

  formData.delete("combo_items");
  if (config.is_combo_pack && config.combo_items.length > 0) {
    config.combo_items.forEach((id) => formData.append("combo_items", String(id)));
  } else {
    formData.set("combo_items", "[]");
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
}

export function ComboPackBuilder({
  config,
  onChange,
  availableAssets,
  boardTemplates,
  currentAssetId,
  sellingPrice = 0,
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

  const totalValue = useMemo(
    () => selectedAssets.reduce((sum, a) => sum + Number(a.price || 0), 0),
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
                Minimum Prorated Price in ₹ (if Proration enabled)
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                disabled={!config.combo_prorate_owned}
                value={config.combo_min_prorated_price}
                onChange={(e) =>
                  onChange({ ...config, combo_min_prorated_price: e.target.value })
                }
                className="mt-1.5 w-full rounded border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white disabled:opacity-50"
              />
            </label>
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
                        {item.is_free ? "Free" : `₹${item.price}`}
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
