"use client";

import { useState } from "react";
import { Box, Eye, Plus, Trash2 } from "lucide-react";
import type { Preview3DVariant } from "@/lib/api";
import { Product3DViewer } from "@/components/product-3d-viewer";

interface Preview3DEditorProps {
  enabled: boolean;
  onEnabledChange: (val: boolean) => void;
  variants: Preview3DVariant[];
  onVariantsChange: (next: Preview3DVariant[]) => void;
  productTitle?: string;
}

export function appendPreview3DFormData(
  formData: FormData,
  enabled: boolean,
  variants: Preview3DVariant[]
) {
  formData.set("has_3d_preview", String(enabled));
  formData.set("preview_3d_models", JSON.stringify(variants));
}

export function Preview3DEditor({
  enabled,
  onEnabledChange,
  variants,
  onVariantsChange,
  productTitle = "Product Preview",
}: Preview3DEditorProps) {
  const [showTestViewer, setShowTestViewer] = useState(false);

  const addVariant = () => {
    onVariantsChange([
      ...variants,
      {
        id: `variant_${Date.now()}`,
        label: `Coach / Variant ${variants.length + 1}`,
        mode: "glb",
        glb_url: "",
        poster_url: "",
        camera_orbit: "42deg 74deg 105%",
        turntable_frames: [],
      },
    ]);
  };

  const updateVariant = (idx: number, patch: Partial<Preview3DVariant>) => {
    onVariantsChange(variants.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  };

  const removeVariant = (idx: number) => {
    onVariantsChange(variants.filter((_, i) => i !== idx));
  };

  return (
    <div className="md:col-span-2 rounded-xl border border-cyan-500/35 bg-gradient-to-br from-cyan-950/30 via-slate-900/60 to-black/50 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-base font-bold text-cyan-200">
            <Box size={18} className="text-cyan-400" />
            <span>Interactive 3D / 360° Coach Variant Preview</span>
          </p>
          <p className="text-xs text-slate-400 mt-0.5">
            Add .glb 3D models (hosted free on Cloudflare R2 / jsDelivr) OR theft-proof 360° turntable image frames for each coach/loco variant.
          </p>
        </div>

        <label className="flex items-center gap-2.5 rounded-lg border border-cyan-400/30 bg-black/40 px-3.5 py-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => onEnabledChange(e.target.checked)}
            className="h-4 w-4 accent-cyan-500"
          />
          <span className="text-sm font-semibold text-white">Enable 3D Preview</span>
        </label>
      </div>

      {enabled && (
        <div className="space-y-4 pt-3 border-t border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={addVariant}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 px-3 py-2 text-xs font-bold text-white transition"
            >
              <Plus size={14} /> Add Coach / Loco Variant
            </button>

            {variants.length > 0 && (
              <button
                type="button"
                onClick={() => setShowTestViewer((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 hover:bg-cyan-500/25 px-3 py-2 text-xs font-bold text-cyan-200 transition"
              >
                <Eye size={14} /> {showTestViewer ? "Hide Live Test Viewer" : "Test 3D Output Here"}
              </button>
            )}
          </div>

          {showTestViewer && variants.length > 0 && (
            <Product3DViewer variants={variants} title={productTitle} compact />
          )}

          {variants.length === 0 ? (
            <p className="rounded-lg border border-dashed border-white/15 bg-black/30 p-4 text-xs text-slate-400 text-center">
              No coach/loco 3D variants added yet. Click &quot;Add Coach / Loco Variant&quot; above.
            </p>
          ) : (
            <div className="space-y-3">
              {variants.map((variant, idx) => {
                const mode = variant.mode || "glb";
                return (
                  <div
                    key={variant.id || idx}
                    className="rounded-lg border border-white/10 bg-black/40 p-3.5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-cyan-300">Variant #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeVariant(idx)}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 size={13} /> Remove
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="text-xs text-slate-300">Variant Label (shown as button)</span>
                        <input
                          type="text"
                          value={variant.label}
                          onChange={(e) => updateVariant(idx, { label: e.target.value })}
                          placeholder="e.g. Loco 1 – Closed Nose, 1st AC Coach"
                          className="mt-1 w-full rounded border border-white/10 bg-black/50 px-3 py-2 text-xs text-white"
                        />
                      </label>

                      <label className="block">
                        <span className="text-xs text-slate-300">Preview Mode</span>
                        <select
                          value={mode}
                          onChange={(e) =>
                            updateVariant(idx, {
                              mode: e.target.value as "glb" | "turntable" | "panorama",
                            })
                          }
                          className="mt-1 w-full rounded border border-white/10 bg-black/50 px-3 py-2 text-xs text-white"
                        >
                          <option value="glb">3D .GLB Model (Full Free Rotate/Zoom)</option>
                          <option value="panorama">360° Interior Panorama (100% Unstealable)</option>
                          <option value="turntable">360° Turntable Images (100% Unstealable)</option>
                        </select>
                      </label>
                    </div>

                    {mode === "glb" ? (
                      <div className="grid gap-3 sm:grid-cols-3">
                        <label className="block">
                          <span className="text-xs text-slate-300">.GLB File URL (CORS-enabled CDN)</span>
                          <input
                            type="url"
                            value={variant.glb_url || ""}
                            onChange={(e) => updateVariant(idx, { glb_url: e.target.value })}
                            placeholder="https://cdn.jsdelivr.net/gh/.../coach.glb"
                            className="mt-1 w-full rounded border border-white/10 bg-black/50 px-3 py-2 text-xs text-white"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs text-slate-300">Poster Image URL (Optional)</span>
                          <input
                            type="url"
                            value={variant.poster_url || ""}
                            onChange={(e) => updateVariant(idx, { poster_url: e.target.value })}
                            placeholder="https://..."
                            className="mt-1 w-full rounded border border-white/10 bg-black/50 px-3 py-2 text-xs text-white"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs text-slate-300">Inside Cabin Target (Optional)</span>
                          <input
                            type="text"
                            value={variant.interior_target || ""}
                            onChange={(e) => updateVariant(idx, { interior_target: e.target.value })}
                            placeholder="0m 1.5m 0m"
                            className="mt-1 w-full rounded border border-white/10 bg-black/50 px-3 py-2 text-xs text-white"
                          />
                        </label>
                      </div>
                    ) : mode === "panorama" ? (
                      <label className="block">
                        <span className="text-xs text-slate-300">
                          360° Equirectangular Interior Panorama Image URL
                        </span>
                        <input
                          type="url"
                          value={variant.panorama_url || ""}
                          onChange={(e) => updateVariant(idx, { panorama_url: e.target.value })}
                          placeholder="https://.../interior_360.jpg"
                          className="mt-1 w-full rounded border border-white/10 bg-black/50 px-3 py-2 text-xs text-white"
                        />
                      </label>
                    ) : (
                      <label className="block">
                        <span className="text-xs text-slate-300">
                          360° Frame Image URLs (one URL per line, in spin order)
                        </span>
                        <textarea
                          rows={3}
                          value={(variant.turntable_frames || []).join("\n")}
                          onChange={(e) =>
                            updateVariant(idx, {
                              turntable_frames: e.target.value
                                .split(/\r?\n/)
                                .map((u) => u.trim())
                                .filter(Boolean),
                            })
                          }
                          placeholder={"https://.../angle_01.png\nhttps://.../angle_02.png"}
                          className="mt-1 w-full rounded border border-white/10 bg-black/50 px-3 py-2 font-mono text-xs text-white"
                        />
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
