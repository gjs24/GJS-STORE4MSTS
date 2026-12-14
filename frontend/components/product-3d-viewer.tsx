"use client";

import React, { useEffect, useRef, useState } from "react";
import { Box, Maximize2, Minimize2, ZoomIn, ZoomOut } from "lucide-react";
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
  const validVariants = variants.filter((v) => {
    if (!v) return false;
    const hasPano =
      Boolean(v.panorama_url?.trim()) ||
      (Array.isArray(v.interior_panoramas) && v.interior_panoramas.some((p) => p?.url?.trim()));
    if (v.mode === "panorama") return hasPano;
    if (v.mode === "turntable") {
      return (Array.isArray(v.turntable_frames) && v.turntable_frames.length > 0) || hasPano;
    }
    return Boolean(v.glb_url?.trim());
  });

  const [activeId, setActiveId] = useState(validVariants[0]?.id || "");
  const [cameraOrbit, setCameraOrbit] = useState(validVariants[0]?.camera_orbit || "42deg 74deg 105%");
  const [cameraTarget, setCameraTarget] = useState("auto");
  const [fieldOfView, setFieldOfView] = useState("38deg");
  const [isInteriorView, setIsInteriorView] = useState(false);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [pannellumReady, setPannellumReady] = useState(false);

  // Turntable & Panorama refs
  const [frameIndex, setFrameIndex] = useState(0);
  const [interiorIndex, setInteriorIndex] = useState(0);
  const [turntableZoom, setTurntableZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const dragStartX = useRef<number | null>(null);
  const viewerContainerRef = useRef<HTMLDivElement | null>(null);
  const turntableContainerRef = useRef<HTMLDivElement | null>(null);
  const panoContainerRef = useRef<HTMLDivElement | null>(null);
  const panoViewerRef = useRef<any>(null);

  const activeVariant =
    validVariants.find((v) => v.id === activeId) || validVariants[0];

  const mode = activeVariant?.mode || "glb";
  const hasTurntable =
    mode === "turntable" &&
    Array.isArray(activeVariant?.turntable_frames) &&
    activeVariant.turntable_frames.length > 0;
  const interiorPanoramas =
    Array.isArray(activeVariant?.interior_panoramas) &&
    activeVariant.interior_panoramas.some((p) => p?.url?.trim())
      ? activeVariant.interior_panoramas.filter((p) => p?.url?.trim())
      : activeVariant?.panorama_url?.trim()
      ? [{ label: "Main Cabin", url: activeVariant.panorama_url.trim() }]
      : [];
  const safeInteriorIndex =
    interiorPanoramas.length > 0 ? interiorIndex % interiorPanoramas.length : 0;
  const activePanoramaUrl = interiorPanoramas[safeInteriorIndex]?.url || "";
  const hasPanorama = interiorPanoramas.length > 0;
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
    if (!isPanorama || !pannellumReady || !panoContainerRef.current || !activePanoramaUrl) return;
    const pannellum = (window as any).pannellum;
    if (!pannellum) return;
    const panoUrl = normalizeImageUrl(activePanoramaUrl);
    const viewer = pannellum.viewer(panoContainerRef.current, {
      type: "equirectangular",
      panorama: panoUrl,
      autoLoad: true,
      autoRotate: 0,
      compass: false,
      showControls: false,
      hfov: 82,
      minHfov: 40,
      maxHfov: 110,
    });
    panoViewerRef.current = viewer;
    return () => {
      panoViewerRef.current = null;
      try {
        viewer.destroy();
      } catch {
        // ignore cleanup error
      }
    };
  }, [isPanorama, pannellumReady, activeVariant?.id, activePanoramaUrl]);

  // Track native browser fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(document.fullscreenElement === viewerContainerRef.current);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement === viewerContainerRef.current) {
        await document.exitFullscreen();
      } else if (viewerContainerRef.current?.requestFullscreen) {
        await viewerContainerRef.current.requestFullscreen();
      }
    } catch {
      // ignore if fullscreen blocked by browser
    }
  };

  // Mouse-wheel zoom for 360° Turntable Exterior mode (prevent page scroll while zooming)
  useEffect(() => {
    const el = turntableContainerRef.current;
    if (!isTurntable || !el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const step = e.deltaY < 0 ? 0.15 : -0.15;
      setTurntableZoom((z) => Math.min(3, Math.max(1, Number((z + step).toFixed(2)))));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [isTurntable]);

  if (!activeVariant) return null;

  const frames = (activeVariant.turntable_frames || []).map((f) => normalizeImageUrl(f)).filter(Boolean);
  const safeFrameIndex = frames.length > 0 ? frameIndex % frames.length : 0;

  const selectVariant = (variant: Preview3DVariant) => {
    setActiveId(variant.id);
    setFrameIndex(0);
    setInteriorIndex(0);
    setIsInteriorView(false);
    setCameraOrbit(variant.camera_orbit || "42deg 74deg 105%");
    setCameraTarget("auto");
    setFieldOfView("38deg");
  };

  // Group variants by optional `group` name while preserving Admin order
  const coachGroups: { key: string; label: string; items: Preview3DVariant[] }[] = [];
  const groupIndexByKey = new Map<string, number>();
  for (const variant of validVariants) {
    const groupName = (variant.group || "").trim();
    const key = groupName ? `group:${groupName.toLowerCase()}` : `single:${variant.id}`;
    const existingIdx = groupIndexByKey.get(key);
    if (existingIdx !== undefined) {
      coachGroups[existingIdx].items.push(variant);
    } else {
      groupIndexByKey.set(key, coachGroups.length);
      coachGroups.push({
        key,
        label: groupName || variant.label,
        items: [variant],
      });
    }
  }
  const activeGroup =
    coachGroups.find((g) => g.items.some((v) => v.id === activeVariant.id)) || coachGroups[0];

  return (
    <div
      ref={viewerContainerRef}
      className={`viewer-dark-surface relative flex w-full flex-col overflow-hidden bg-gradient-to-b from-slate-900 via-[#0d1726] to-black ${
        isFullscreen
          ? "h-screen w-screen rounded-none border-0"
          : `rounded-xl border border-cyan-500/30 ${compact ? "h-[320px]" : "h-full min-h-[340px]"}`
      }`}
    >
      {/* Top Coach / Group Selector & Controls */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/75 px-3 py-2 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded bg-cyan-500/20 border border-cyan-400/35 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-cyan-200">
            <Box size={11} />
            {isPanorama ? "360° Interior" : isTurntable ? "360° Spin" : "3D Preview"}
          </span>
          {coachGroups.map((grp) => {
            const isGroupActive = grp.key === activeGroup?.key;
            return (
              <button
                key={grp.key}
                type="button"
                onClick={() => {
                  if (!isGroupActive && grp.items[0]) {
                    selectVariant(grp.items[0]);
                  }
                }}
                className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                  isGroupActive
                    ? "bg-rail-amber text-black font-bold"
                    : "bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white"
                }`}
              >
                {grp.label}
                {grp.items.length > 1 ? ` (${grp.items.length})` : ""}
              </button>
            );
          })}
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
                } else {
                  setIsInteriorView(true);
                  setCameraTarget(activeVariant.interior_target || "0m 1.5m 0m");
                  setCameraOrbit("0deg 88deg 0.05m");
                  setFieldOfView("68deg");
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
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1 rounded border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/15 hover:text-white transition"
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
        </div>
      </div>

      {/* Interactive Stage */}
      <div className="relative flex-1 w-full min-h-0 flex items-center justify-center">
        {/* Floating Sub-Variant Selector (does not shrink the 16:9 viewport) */}
        {activeGroup && activeGroup.items.length > 1 && (
          <div className="z-10 absolute top-2.5 left-2.5 max-w-[calc(100%-1.25rem)] flex flex-wrap items-center gap-1 rounded-lg border border-white/15 bg-black/75 px-2 py-1 backdrop-blur-md shadow-lg">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-0.5">
              Variation:
            </span>
            {activeGroup.items.map((variant) => (
              <button
                key={variant.id}
                type="button"
                onClick={() => selectVariant(variant)}
                className={`rounded border px-2 py-0.5 text-[11px] font-semibold transition ${
                  variant.id === activeVariant.id
                    ? "border-cyan-400 bg-cyan-500/25 text-cyan-100"
                    : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white"
                }`}
              >
                {variant.label}
              </button>
            ))}
          </div>
        )}

        {/* Floating Multi-Interior Switcher when a coach has 2+ interior panoramas */}
        {isPanorama && interiorPanoramas.length > 1 && (
          <div className="z-10 absolute top-2.5 right-2.5 max-w-[calc(100%-1.25rem)] flex flex-wrap items-center gap-1 rounded-lg border border-emerald-400/25 bg-black/75 px-2 py-1 backdrop-blur-md shadow-lg">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 mr-0.5">
              Interior:
            </span>
            {interiorPanoramas.map((item, idx) => (
              <button
                key={`${item.label}-${idx}`}
                type="button"
                onClick={() => setInteriorIndex(idx)}
                className={`rounded border px-2 py-0.5 text-[11px] font-semibold transition ${
                  idx === safeInteriorIndex
                    ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                    : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white"
                }`}
              >
                {item.label || `Interior ${idx + 1}`}
              </button>
            ))}
          </div>
        )}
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
            ref={turntableContainerRef}
            className="relative h-full w-full cursor-grab active:cursor-grabbing select-none flex items-center justify-center overflow-hidden"
            onPointerDown={(e) => {
              dragStartX.current = e.clientX;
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
          </div>
        ) : scriptLoaded ? (
          // @ts-expect-error custom web component model-viewer
          <model-viewer
            key={`${activeVariant.id}-${activeVariant.glb_url}`}
            src={activeVariant.glb_url}
            poster={normalizeImageUrl(activeVariant.poster_url) || undefined}
            alt={`${title} - ${activeVariant.label} 3D Preview`}
            camera-controls=""
            shadow-intensity="1.1"
            exposure="1.05"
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

        {/* Uniform Zoom & Hint Controls for both Exterior Turntable & Interior Panorama */}
        {(isTurntable || isPanorama) && (
          <>
            <div className="z-10 pointer-events-none absolute bottom-3 left-3 rounded bg-black/75 border border-white/10 px-2.5 py-1 text-[10px] text-slate-300">
              {isPanorama ? "Drag to look around • Scroll to zoom" : "Drag to rotate • Scroll to zoom"}
            </div>
            <div className="z-10 absolute bottom-3 right-3 flex items-center gap-1 rounded-lg bg-black/75 border border-white/15 p-1">
              <button
                type="button"
                onClick={() => {
                  if (isPanorama && panoViewerRef.current) {
                    const nextHfov = Math.min(120, (panoViewerRef.current.getHfov?.() ?? 95) + 12);
                    panoViewerRef.current.setHfov?.(nextHfov);
                  } else {
                    setTurntableZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))));
                  }
                }}
                className="p-1 text-slate-300 hover:text-white"
                title="Zoom Out"
              >
                <ZoomOut size={14} />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isPanorama && panoViewerRef.current) {
                    const nextHfov = Math.max(40, (panoViewerRef.current.getHfov?.() ?? 95) - 12);
                    panoViewerRef.current.setHfov?.(nextHfov);
                  } else {
                    setTurntableZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))));
                  }
                }}
                className="p-1 text-slate-300 hover:text-white"
                title="Zoom In"
              >
                <ZoomIn size={14} />
              </button>
            </div>
          </>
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
