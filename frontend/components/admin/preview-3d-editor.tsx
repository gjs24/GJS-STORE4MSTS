"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Box, Copy, Eye, Plus, Trash2, Wand2 } from "lucide-react";
import type { Preview3DInterior, Preview3DVariant } from "@/lib/api";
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

  const moveVariant = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= variants.length) return;
    const next = [...variants];
    [next[idx], next[target]] = [next[target], next[idx]];
    onVariantsChange(next);
  };

  const duplicateVariant = (idx: number) => {
    const src = variants[idx];
    if (!src) return;
    const copy: Preview3DVariant = {
      ...src,
      id: `variant_${Date.now()}_${idx}`,
      label: `${src.label} (Copy)`,
      turntable_frames: [...(src.turntable_frames || [])],
      interior_panoramas: (src.interior_panoramas || []).map((p) => ({ ...p })),
    };
    const next = [...variants];
    next.splice(idx + 1, 0, copy);
    onVariantsChange(next);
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
                      <span className="text-xs font-bold text-cyan-300">
                        Variant #{idx + 1} {idx === 0 ? "(Shown First)" : ""}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveVariant(idx, -1)}
                          disabled={idx === 0}
                          title="Move Up"
                          className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-2 py-1 text-xs text-slate-300 hover:bg-white/10 disabled:opacity-30"
                        >
                          <ArrowUp size={13} /> Up
                        </button>
                        <button
                          type="button"
                          onClick={() => moveVariant(idx, 1)}
                          disabled={idx === variants.length - 1}
                          title="Move Down"
                          className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-2 py-1 text-xs text-slate-300 hover:bg-white/10 disabled:opacity-30"
                        >
                          <ArrowDown size={13} /> Down
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateVariant(idx)}
                          title="Duplicate Variant (keeps Interior & Group)"
                          className="inline-flex items-center gap-1 rounded border border-cyan-400/25 bg-cyan-500/10 px-2 py-1 text-xs text-cyan-200 hover:bg-cyan-500/20"
                        >
                          <Copy size={13} /> Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={() => removeVariant(idx)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 size={13} /> Remove
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="block">
                        <span className="text-xs text-slate-300">Group / Coach (Optional)</span>
                        <input
                          type="text"
                          value={variant.group || ""}
                          onChange={(e) => updateVariant(idx, { group: e.target.value })}
                          placeholder="e.g. Blue Loco, Saffron Loco, 3AC"
                          className="mt-1 w-full rounded border border-white/10 bg-black/50 px-3 py-2 text-xs text-white"
                        />
                      </label>

                      <label className="block">
                        <span className="text-xs text-slate-300">Variant Label (shown as button)</span>
                        <input
                          type="text"
                          value={variant.label}
                          onChange={(e) => updateVariant(idx, { label: e.target.value })}
                          placeholder="e.g. Closed Nose, Semi-Open, Open"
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
                          <option value="turntable">360° Turntable + Interior Panorama (100% Unstealable)</option>
                          <option value="panorama">360° Interior Panorama Only (100% Unstealable)</option>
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
                      <InteriorPanoramasEditor
                        variant={variant}
                        onChange={(patch) => updateVariant(idx, patch)}
                      />
                    ) : (
                      <div className="space-y-2.5">
                        <TurntableFrameGenerator
                          onGenerate={(urls) => updateVariant(idx, { turntable_frames: urls })}
                        />
                        <label className="block">
                          <span className="text-xs text-slate-300">
                            Exterior 360° Frame Image URLs ({(variant.turntable_frames || []).length} frames, one URL per line)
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
                            placeholder={"https://.../0000.jpg\nhttps://.../0001.jpg"}
                            className="mt-1 w-full rounded border border-white/10 bg-black/50 px-3 py-2 font-mono text-xs text-white"
                          />
                        </label>
                        <InteriorPanoramasEditor
                          variant={variant}
                          optional
                          onChange={(patch) => updateVariant(idx, patch)}
                        />
                      </div>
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

function InteriorPanoramasEditor({
  variant,
  optional = false,
  onChange,
}: {
  variant: Preview3DVariant;
  optional?: boolean;
  onChange: (patch: Partial<Preview3DVariant>) => void;
}) {
  const items: Preview3DInterior[] =
    Array.isArray(variant.interior_panoramas) && variant.interior_panoramas.length > 0
      ? variant.interior_panoramas
      : variant.panorama_url?.trim()
      ? [{ label: "Main Cabin", url: variant.panorama_url }]
      : [];

  const sync = (next: Preview3DInterior[]) => {
    onChange({
      interior_panoramas: next,
      panorama_url: next.find((item) => item.url.trim())?.url || "",
    });
  };

  return (
    <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/15 p-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-emerald-200">
          Interior 360° Panorama Views {optional ? "(Optional — adds 💺 Go Inside toggle)" : ""}
        </span>
        <button
          type="button"
          onClick={() =>
            sync([
              ...items,
              { label: items.length === 0 ? "Main Cabin" : `Interior ${items.length + 1}`, url: "" },
            ])
          }
          className="inline-flex items-center gap-1 rounded bg-emerald-600/80 hover:bg-emerald-500 px-2 py-1 text-[11px] font-bold text-white transition"
        >
          <Plus size={12} /> Add Interior View
        </button>
      </div>

      {items.length === 0 ? (
        <p className="text-[11px] text-slate-400">
          No interior panoramas added yet. Click &quot;Add Interior View&quot; to add 1 or more cabin/corridor 360° photos.
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-12 items-center">
              <input
                type="text"
                value={item.label}
                onChange={(e) =>
                  sync(items.map((x, idx) => (idx === i ? { ...x, label: e.target.value } : x)))
                }
                placeholder="e.g. Main Cabin, Corridor"
                className="sm:col-span-4 rounded border border-white/10 bg-black/50 px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="url"
                value={item.url}
                onChange={(e) =>
                  sync(items.map((x, idx) => (idx === i ? { ...x, url: e.target.value } : x)))
                }
                placeholder="https://.../interior_360.jpg"
                className="sm:col-span-7 rounded border border-white/10 bg-black/50 px-2.5 py-1.5 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => sync(items.filter((_, idx) => idx !== i))}
                className="sm:col-span-1 inline-flex items-center justify-center rounded p-1.5 text-rose-400 hover:bg-rose-500/10"
                title="Remove Interior View"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TurntableFrameGenerator({ onGenerate }: { onGenerate: (urls: string[]) => void }) {
  const [baseUrl, setBaseUrl] = useState("");
  const [startFrame, setStartFrame] = useState(0);
  const [endFrame, setEndFrame] = useState(30);
  const [padDigits, setPadDigits] = useState(4);
  const [ext, setExt] = useState(".jpg");

  const handleGenerate = () => {
    let cleanBase = baseUrl.trim().replace(/\/+$/, "");
    if (!cleanBase) return;
    const ghTreeMatch = cleanBase.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/tree\/([^/]+)(?:\/(.+))?$/i);
    if (ghTreeMatch) {
      const subPath = ghTreeMatch[4] ? `/${ghTreeMatch[4]}` : "";
      cleanBase = `https://cdn.jsdelivr.net/gh/${ghTreeMatch[1]}/${ghTreeMatch[2]}@${ghTreeMatch[3]}${subPath}`;
    }
    const lo = Math.max(0, Math.min(startFrame, endFrame));
    const hi = Math.min(lo + 120, Math.max(startFrame, endFrame));
    const cleanExt = ext.startsWith(".") ? ext : `.${ext}`;
    const urls: string[] = [];
    for (let i = lo; i <= hi; i++) {
      urls.push(`${cleanBase}/${String(i).padStart(padDigits, "0")}${cleanExt}`);
    }
    onGenerate(urls);
  };

  return (
    <div className="rounded-lg border border-cyan-500/25 bg-cyan-950/20 p-2.5 space-y-2">
      <p className="text-[11px] font-semibold text-cyan-200 flex items-center gap-1.5">
        <Wand2 size={12} className="text-cyan-400" />
        <span>Auto-Fill Numbered Frame URLs (e.g. 0000.jpg – 0030.jpg)</span>
      </p>
      <div className="grid gap-2 sm:grid-cols-6 items-end">
        <label className="block sm:col-span-2">
          <span className="text-[11px] text-slate-400">Base Folder URL</span>
          <input
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://cdn.jsdelivr.net/gh/.../vb-ro/"
            className="mt-0.5 w-full rounded border border-white/10 bg-black/50 px-2.5 py-1.5 text-xs text-white"
          />
        </label>
        <label className="block">
          <span className="text-[11px] text-slate-400">Start</span>
          <input
            type="number"
            min={0}
            value={startFrame}
            onChange={(e) => setStartFrame(Number(e.target.value) || 0)}
            className="mt-0.5 w-full rounded border border-white/10 bg-black/50 px-2 py-1.5 text-xs text-white"
          />
        </label>
        <label className="block">
          <span className="text-[11px] text-slate-400">End</span>
          <input
            type="number"
            min={0}
            value={endFrame}
            onChange={(e) => setEndFrame(Number(e.target.value) || 0)}
            className="mt-0.5 w-full rounded border border-white/10 bg-black/50 px-2 py-1.5 text-xs text-white"
          />
        </label>
        <label className="block">
          <span className="text-[11px] text-slate-400">Digits / Ext</span>
          <div className="mt-0.5 flex gap-1">
            <input
              type="number"
              min={1}
              max={6}
              value={padDigits}
              onChange={(e) => setPadDigits(Math.max(1, Math.min(6, Number(e.target.value) || 4)))}
              title="Zero-pad digits (e.g. 4 for 0000)"
              className="w-12 rounded border border-white/10 bg-black/50 px-2 py-1.5 text-xs text-white"
            />
            <select
              value={ext}
              onChange={(e) => setExt(e.target.value)}
              className="w-full rounded border border-white/10 bg-black/50 px-1.5 py-1.5 text-xs text-white"
            >
              <option value=".jpg">.jpg</option>
              <option value=".png">.png</option>
              <option value=".webp">.webp</option>
            </select>
          </div>
        </label>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={!baseUrl.trim()}
          className="inline-flex items-center justify-center gap-1 rounded bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 px-2.5 py-1.5 text-xs font-bold text-white transition"
        >
          <Wand2 size={12} /> Generate
        </button>
      </div>
    </div>
  );
}
