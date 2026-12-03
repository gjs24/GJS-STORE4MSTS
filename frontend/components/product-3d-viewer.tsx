"use client";

import React, { useEffect, useRef, useState } from "react";
import { Box, Moon, RotateCw, Sun, ZoomIn, ZoomOut } from "lucide-react";
import { normalizeImageUrl, type Preview3DVariant } from "@/lib/api";

const MODEL_VIEWER_SCRIPT_SRC =
  "https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js";
const PANNELLUM_JS_SRC =
  "https://cdn.jsdelivr.net/npm/pannellum@2.5.6/build/pannellum.js";
const PANNELLUM_CSS_SRC =
  "https://cdn.jsdelivr.net/npm/pannellum@2.5.6/build/pannellum.css";

const CAMERA_PRESETS = [
  { label: "3/4 View", orbit: "42deg 74deg 105%", target: "auto", fov: "38deg", isInterior: false },
  { label: "Front Nose", orbit: "0deg 82deg 95%", target: "auto", fov: "38deg", isInterior: false },
  { label: "Side Profile", orbit: "90deg 82deg 115%", target: "auto", fov: "38deg", isInterior: false },
  { label: "Roof / Panto", orbit: "25deg 35deg 110%", target: "auto", fov: "40deg", isInterior: false },
  { label: "Bogie / Low", orbit: "55deg 98deg 90%", target: "auto", fov: "38deg", isInterior: false },
  { label: "Inside Cabin", orbit: "0deg 88deg 0.05m", target: "interior", fov: "68deg", isInterior: true },
  { label: "Cabin Front", orbit: "180deg 88deg 0.05m", target: "0m 1.5m 4m", fov: "68deg", isInterior: true },
  { label: "Cabin Rear", orbit: "0deg 88deg 0.05m", target: "0m 1.5m -4m", fov: "68deg", isInterior: true },
];

interface Product3DViewerProps {
  variants: Preview3DVariant[];
  title: string;
  compact?: boolean;
}

export function Product3DViewer({ variants, title, compact = false }: Product3DViewerProps) {
  const validVariants = variants.filter(
    (v) =>
      v &&
      ((v.mode === "panorama" && v.panorama_url?.trim()) ||
        (v.mode === "turntable" &&
          ((Array.isArray(v.turntable_frames) && v.turntable_frames.length > 0) || v.panorama_url?.trim())) ||
        ((!v.mode || v.mode === "glb") && v.glb_url?.trim()))
  );

  const [activeId, setActiveId] = useState(validVariants[0]?.id || "");
  const [autoRotate, setAutoRotate] = useState(true);
  const [nightMode, setNightMode] = useState(false);
  const [cameraOrbit, setCameraOrbit] = useState(validVariants[0]?.camera_orbit || "42deg 74deg 105%");
  const [cameraTarget, setCameraTarget] = useState("auto");
  const [fieldOfView, setFieldOfView] = useState("38deg");
  const [isInteriorView, setIsInteriorView] = useState(false);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [pannellumReady, setPannellumReady] = useState(false);

  // Turntable & Panorama refs
  const [frameIndex, setFrameIndex] = useState(0);
  const [turntableZoom, setTurntableZoom] = useState(1);
  const dragStartX = useRef<number | null>(null);
  const panoContainerRef = useRef<HTMLDivElement | null>(null);

  const activeVariant =
    validVariants.find((v) => v.id === activeId) || validVariants[0];

  const mode = activeVariant?.mode || "glb";
  const hasTurntable =
    mode === "turntable" &&
    Array.isArray(activeVariant?.turntable_frames) &&
    activeVariant.turntable_frames.length > 0;
  const hasPanorama = Boolean(activeVariant?.panorama_url?.trim());
  const isPanorama =
    mode === "panorama" || (mode === "turntable" && (isInteriorView || !hasTurntable) && hasPanorama);
  const isTurntable = mode === "turntable" && !isPanorama;
  const canToggleInterior = (!isTurntable && !isPanorama) || (hasTurntable && hasPanorama);

  // Dynamically load @google/model-viewer only when a .glb variant is displayed
  useEffect(() => {
    if (!activeVariant || isTurntable || isPanorama) return;
    if (typeof window === "undefined") return;
    if (customElements.get("model-viewer")) {
      setScriptLoaded(true);
      return;
    }
    const existing = document.querySelector(`script[src="${MODEL_VIEWER_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => setScriptLoaded(true));
      return;
    }
    const script = document.createElement("script");
    script.type = "module";
    script.src = MODEL_VIEWER_SCRIPT_SRC;
    script.onload = () => setScriptLoaded(true);
    document.head.appendChild(script);
  }, [activeVariant, isTurntable, isPanorama]);

  // Dynamically load Pannellum only when a 360° Panorama variant is displayed
  useEffect(() => {
    if (!activeVariant || !isPanorama) return;
    if (typeof window === "undefined") return;
    if (!document.querySelector(`link[href="${PANNELLUM_CSS_SRC}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = PANNELLUM_CSS_SRC;
      document.head.appendChild(link);
    }
    if ((window as any).pannellum) {
      setPannellumReady(true);
      return;
    }
    const existing = document.querySelector(`script[src="${PANNELLUM_JS_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => setPannellumReady(true));
      return;
    }
    const script = document.createElement("script");
    script.src = PANNELLUM_JS_SRC;
    script.onload = () => setPannellumReady(true);
    document.head.appendChild(script);
  }, [activeVariant, isPanorama]);

  // Initialize Pannellum viewer for 360° Interior Panorama
  useEffect(() => {
    if (!isPanorama || !pannellumReady || !panoContainerRef.current || !activeVariant?.panorama_url) return;
    const pannellum = (window as any).pannellum;
    if (!pannellum) return;
    const panoUrl = normalizeImageUrl(activeVariant.panorama_url);
    const viewer = pannellum.viewer(panoContainerRef.current, {
      type: "equirectangular",
      panorama: panoUrl,
      autoLoad: true,
      autoRotate: autoRotate ? -2 : 0,
      compass: false,
      showFullscreenCtrl: true,
      hfov: 95,
    });
    return () => {
      try {
        viewer.destroy();
      } catch {
        // ignore cleanup error
      }
    };
  }, [isPanorama, pannellumReady, activeVariant?.id, activeVariant?.panorama_url, autoRotate]);

  // Auto-spin for 360° Turntable mode
  useEffect(() => {
    if (!isTurntable || !autoRotate || !activeVariant?.turntable_frames?.length) return;
    const total = activeVariant.turntable_frames.length;
    const timer = window.setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % total);
    }, 180);
    return () => window.clearInterval(timer);
  }, [isTurntable, autoRotate, activeVariant]);

  if (!activeVariant) return null;

  const frames = (activeVariant.turntable_frames || []).map((f) => normalizeImageUrl(f)).filter(Boolean);
  const safeFrameIndex = frames.length > 0 ? frameIndex % frames.length : 0;

  return (
    <div
      className={`relative flex w-full flex-col overflow-hidden rounded-xl border border-cyan-500/30 ${
        nightMode ? "bg-[#04070d]" : "bg-gradient-to-b from-slate-900 via-[#0d1726] to-black"
      } ${compact ? "h-[320px]" : "h-full min-h-[340px]"}`}
    >
      {/* Top Variant Selector & Controls */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/75 px-3 py-2 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded bg-cyan-500/20 border border-cyan-400/35 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-cyan-200">
            <Box size={11} />
            {isPanorama ? "360° Interior" : isTurntable ? "360° Spin" : "3D Preview"}
          </span>
          {validVariants.map((variant) => (
            <button
              key={variant.id}
              type="button"
              onClick={() => {
                setActiveId(variant.id);
                setFrameIndex(0);
                setIsInteriorView(false);
                setCameraOrbit(variant.camera_orbit || "42deg 74deg 105%");
                setCameraTarget("auto");
                setFieldOfView("38deg");
              }}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                variant.id === activeVariant.id
                  ? "bg-rail-amber text-black font-bold"
                  : "bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white"
              }`}
            >
              {variant.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {canToggleInterior && (
            <button
              type="button"
              onClick={() => {
                if (mode === "turntable") {
                  setIsInteriorView((v) => !v);
                  return;
                }
                if (isInteriorView) {
                  setIsInteriorView(false);
                  setCameraTarget("auto");
                  setCameraOrbit(activeVariant.camera_orbit || "42deg 74deg 105%");
                  setFieldOfView("38deg");
                  setAutoRotate(true);
                } else {
                  setIsInteriorView(true);
                  setCameraTarget(activeVariant.interior_target || "0m 1.5m 0m");
                  setCameraOrbit("0deg 88deg 0.05m");
                  setFieldOfView("68deg");
                  setAutoRotate(false);
                }
              }}
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-bold border transition ${
                isInteriorView
                  ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                  : "border-cyan-400/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
              }`}
              title="Switch between Exterior and Inside Cabin view"
            >
              <span>{isInteriorView ? "🚆 Exterior" : "💺 Go Inside"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold border transition ${
              autoRotate
                ? "border-cyan-400/40 bg-cyan-500/20 text-cyan-200"
                : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
            }`}
            title="Toggle Auto-Rotate"
          >
            <RotateCw size={12} />
            <span className="hidden sm:inline">Spin</span>
          </button>
          <button
            type="button"
            onClick={() => setNightMode((v) => !v)}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold border transition ${
              nightMode
                ? "border-indigo-400/40 bg-indigo-500/20 text-indigo-200"
                : "border-white/10 bg-white/5 text-amber-300 hover:text-white"
            }`}
            title="Toggle Day / Night Lighting"
          >
            {nightMode ? <Moon size={12} /> : <Sun size={12} />}
            <span className="hidden sm:inline">{nightMode ? "Night" : "Day"}</span>
          </button>
        </div>
      </div>

      {/* Interactive Stage */}
      <div className="relative flex-1 w-full min-h-0 flex items-center justify-center">
        {isPanorama ? (
          <div className="relative h-full w-full">
            <div ref={panoContainerRef} className="h-full w-full" />
            {!pannellumReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-slate-300 bg-black/70">
                <Box size={28} className="animate-pulse text-cyan-400" />
                <span>Loading 360° Interior Panorama...</span>
              </div>
            )}
          </div>
        ) : isTurntable ? (
          <div
            className="relative h-full w-full cursor-grab active:cursor-grabbing select-none flex items-center justify-center overflow-hidden"
            onPointerDown={(e) => {
              dragStartX.current = e.clientX;
              setAutoRotate(false);
            }}
            onPointerMove={(e) => {
              if (dragStartX.current === null || frames.length < 2) return;
              const delta = e.clientX - dragStartX.current;
              if (Math.abs(delta) >= 14) {
                const step = delta > 0 ? 1 : -1;
                setFrameIndex((prev) => (prev + step + frames.length) % frames.length);
                dragStartX.current = e.clientX;
              }
            }}
            onPointerUp={() => {
              dragStartX.current = null;
            }}
            onPointerLeave={() => {
              dragStartX.current = null;
            }}
          >
            {frames[safeFrameIndex] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={frames[safeFrameIndex]}
                alt={`${title} - ${activeVariant.label} 360 view`}
                draggable={false}
                style={{ transform: `scale(${turntableZoom})` }}
                className="max-h-full max-w-full object-contain transition-transform duration-150"
              />
            ) : null}

            <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-lg bg-black/75 border border-white/15 p-1">
              <button
                type="button"
                onClick={() => setTurntableZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                className="p-1 text-slate-300 hover:text-white"
                title="Zoom Out"
              >
                <ZoomOut size={14} />
              </button>
              <button
                type="button"
                onClick={() => setTurntableZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                className="p-1 text-slate-300 hover:text-white"
                title="Zoom In"
              >
                <ZoomIn size={14} />
              </button>
            </div>
            <div className="pointer-events-none absolute bottom-3 left-3 rounded bg-black/75 border border-white/10 px-2.5 py-1 text-[10px] text-slate-300">
              Drag left/right to rotate 360° ({safeFrameIndex + 1}/{frames.length})
            </div>
          </div>
        ) : scriptLoaded ? (
          // @ts-expect-error custom web component model-viewer
          <model-viewer
            key={`${activeVariant.id}-${activeVariant.glb_url}`}
            src={activeVariant.glb_url}
            poster={normalizeImageUrl(activeVariant.poster_url) || undefined}
            alt={`${title} - ${activeVariant.label} 3D Preview`}
            camera-controls=""
            auto-rotate={autoRotate ? "" : undefined}
            auto-rotate-delay="500"
            rotation-per-second="18deg"
            shadow-intensity={nightMode ? "0.4" : "1.1"}
            exposure={nightMode ? "0.55" : "1.05"}
            camera-orbit={cameraOrbit}
            camera-target={cameraTarget}
            field-of-view={fieldOfView}
            min-camera-orbit="auto auto 0.01m"
            max-field-of-view="85deg"
            interpolation-decay="120"
            touch-action="pan-y"
            style={{ width: "100%", height: "100%", backgroundColor: "transparent" }}
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-xs text-slate-300">
            <Box size={28} className="animate-pulse text-cyan-400" />
            <span>Loading 3D WebGL Viewer...</span>
          </div>
        )}
      </div>

      {/* Camera Preset Strip for 3D GLB mode */}
      {!isTurntable && !isPanorama && (
        <div className="z-10 flex items-center gap-1.5 overflow-x-auto border-t border-white/10 bg-black/75 px-3 py-2 backdrop-blur-md">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
            Camera:
          </span>
          {CAMERA_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setCameraOrbit(preset.orbit);
                setFieldOfView(preset.fov);
                setIsInteriorView(preset.isInterior);
                if (preset.isInterior) setAutoRotate(false);
                setCameraTarget(
                  preset.target === "interior"
                    ? activeVariant.interior_target || "0m 1.5m 0m"
                    : preset.target
                );
              }}
              className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-medium transition ${
                preset.isInterior
                  ? "border-emerald-500/30 bg-emerald-950/40 text-emerald-200 hover:bg-emerald-900/50"
                  : "border-white/10 bg-white/5 text-slate-200 hover:bg-white/15"
              }`}
            >
              {preset.label}
            </button>
          ))}
          <span className="ml-auto text-[10px] text-slate-400 shrink-0 hidden sm:inline">
            Drag to orbit · Scroll/Pinch to zoom
          </span>
        </div>
      )}
    </div>
  );
}
