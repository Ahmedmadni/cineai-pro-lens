import { packNativeLut } from "@/features/platform/native/camera/nativeLut";
import { openNativePhoto, supportsNativePhoto } from "@/features/platform/native/camera/nativePhoto";
import { usePersistentCaptures } from "./engine/gallery/usePersistentCaptures";
import { CapturePersistenceNotice } from "./components/gallery/CapturePersistenceNotice";
import { GalleryRestoreNotice } from "./components/gallery/GalleryRestoreNotice";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Capture, Facing, FilterCategory, Mode } from "./types";
import { useSettingsStore } from "./hooks/useSettingsStore";
import { useCameraStream } from "./hooks/useCameraStream";
import { manualConstraints } from "./hooks/manualConstraints";
import { useCapture } from "./hooks/useCapture";
import { createFilteredStream } from "./engine/video/filteredStream";
import { saveOriginalCapture } from "./engine/gallery/originalMedia";
import { useRecorder } from "./hooks/useRecorder";
import { useHistogram } from "./hooks/useHistogram";
import { useOrientation } from "./hooks/useOrientation";
import { useQrScanner } from "./hooks/useQrScanner";
import { useAutoHide } from "./hooks/useAutoHide";
import { useFaceDetection } from "./hooks/useFaceDetection";
import { useDocumentEdges } from "./hooks/useDocumentEdges";
import { useSceneAnalysis } from "./hooks/useSceneAnalysis";
import { useDeviceTilt } from "./hooks/useDeviceTilt";
import { useAutoMode } from "./hooks/useAutoMode";
import { FILTERS, withIntensity } from "./constants/filters";
import { getMode } from "./constants/modes";
import { TIMER_OPTIONS } from "./constants/specs";
import { getParamsFor } from "./engine/filters/presets";
import { useFilterEngine } from "./engine/filters/useFilterEngine";
import { gradeStill } from "./engine/filters/gradeStill";
import { useCameraGestures } from "./hooks/useCameraGestures";
import { useComputationalCapture, type ComputationalMode } from "./hooks/useComputationalCapture";
import { useHaptics } from "./hooks/useHaptics";
import { BeforeAfterSplit } from "./components/overlays/BeforeAfterSplit";
import { useAndroidBackButton, useImmersiveChrome } from "@/features/platform/native";

import { ProTopBar } from "./components/shell/ProTopBar";
import { ToolDock, type ToolKey } from "./components/shell/ToolDock";
import { ModeSegmented } from "./components/shell/ModeSegmented";
import { SmartFilterChips } from "./components/controls/SmartFilterChips";
import { CaptureRow } from "./components/shell/CaptureRow";
import { CameraStateOverlay } from "./components/shell/CameraStateOverlay";
import { resolveCameraScreenState } from "./components/shell/cameraState";

import { GridOverlay } from "./components/overlays/GridOverlay";
import { Histogram } from "./components/overlays/Histogram";
import { AudioMeter } from "./components/overlays/AudioMeter";
import { FocusPeakingOverlay } from "./components/overlays/EffectsOverlay";
import { ZebraClipOverlay } from "./components/overlays/ZebraClipOverlay";
import { FaceOverlay } from "./components/overlays/FaceOverlay";
import { DocumentEdgesOverlay } from "./components/overlays/DocumentEdgesOverlay";
import { ModeGuide } from "./components/overlays/ModeOverlays";
import { LevelIndicator } from "./components/overlays/LevelIndicator";
import { FocusRing } from "./components/overlays/FocusRing";
import { WaveformOverlay } from "./components/overlays/Waveform";
import { VectorscopeOverlay } from "./components/overlays/Vectorscope";
import { CompositionOverlay } from "./components/overlays/CompositionOverlays";

import { ContextualHUD } from "./components/hud/ContextualHUD";
import { RecordingHUD } from "./components/hud/RecordingHUD";
import { CinematicHUD } from "./components/hud/CinematicHUD";
import { SceneAssistantToast } from "./components/hud/SceneAssistant";
import { useStorageBattery } from "./hooks/useStorageBattery";
import { useSceneAssistant } from "./hooks/useSceneAssistant";
import { useWakeLock } from "./hooks/useWakeLock";
import { useMediaSession } from "./hooks/useMediaSession";
import { useVideoPipeline } from "./engine/video/useVideoPipeline";
import { pluginRegistry } from "./engine/plugins/registry";
import { useAudioEngine } from "./engine/video/audio/useAudioEngine";
import { shouldMonitorAudio } from "./engine/video/audio/audioMonitorPolicy";
import { useLuts } from "./engine/lut/useLuts";
import { perfMonitor } from "./engine/diagnostics/PerfMonitor";

// Panels, sheets and gallery surfaces only mount after the user opens them, so
// the camera's first payload stays small (matters on Android WebView startup).
const VideoStudioPanel = lazy(() => import("./components/panels/VideoStudioPanel").then((m) => ({ default: m.VideoStudioPanel })));
const FiltersPanel = lazy(() => import("./components/panels/FiltersPanel").then((m) => ({ default: m.FiltersPanel })));
const LightPanel = lazy(() => import("./components/panels/LightPanel").then((m) => ({ default: m.LightPanel })));
const FocusPanel = lazy(() => import("./components/panels/FocusPanel").then((m) => ({ default: m.FocusPanel })));
const AIPanel = lazy(() => import("./components/panels/AIPanel").then((m) => ({ default: m.AIPanel })));
const ProPanel = lazy(() => import("./components/panels/ProPanel").then((m) => ({ default: m.ProPanel })));
const ModePickerPanel = lazy(() => import("./components/panels/ModePickerPanel").then((m) => ({ default: m.ModePickerPanel })));
const LutPanel = lazy(() => import("./components/panels/LutPanel").then((m) => ({ default: m.LutPanel })));
const StudioPanel = lazy(() => import("./components/panels/StudioPanel").then((m) => ({ default: m.StudioPanel })));
const SettingsSheet = lazy(() => import("./components/sheets/SettingsSheet").then((m) => ({ default: m.SettingsSheet })));
const PresetsSheet = lazy(() => import("./components/sheets/PresetsSheet").then((m) => ({ default: m.PresetsSheet })));
const GalleryViewer = lazy(() => import("./components/gallery/GalleryViewer").then((m) => ({ default: m.GalleryViewer })));
const GalleryBrowser = lazy(() => import("./components/gallery/GalleryBrowser").then((m) => ({ default: m.GalleryBrowser })));
const DiagnosticsPanel = lazy(() => import("./components/overlays/DiagnosticsPanel").then((m) => ({ default: m.DiagnosticsPanel })));

/**
 * CameraScreen — Fullscreen "native camera" shell.
 * - Video preview is the edge-to-edge background (w-screen × h-screen, object-cover).
 * - All chrome floats above it via absolute positioning with safe-area insets.
 * - No permanent HUD chips: every advanced control opens in a glass FloatingPanel.
 * - Auto-hides chrome after 3.5s of inactivity (disabled while recording or a panel is open).
 * - Adapts portrait <-> landscape: top bar moves to the right edge, dock + modes + capture
 *   stack vertically on the left edge.
 */
export function CameraScreen() {
  const { settings, update, reset, presets, savePreset, applyPreset, deletePreset } =
    useSettingsStore();
  const orientation = useOrientation();
  const isLandscape = orientation === "landscape";

  const [facing, setFacing] = useState<Facing>("environment");
  const { captures, addCapture, removeCapture: deleteLocalCapture, galleryError, dismissGalleryError, failedSaveCount, retryingSaves, retryFailedSaves, restoreFailed, restoringCaptures, retryRestoreCaptures } = usePersistentCaptures();
  const [preview, setPreview] = useState<Capture | null>(null);
  const [showGallery, setShowGallery] = useState(false);

  const [flashOverlay, setFlashOverlay] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [exposure, setExposure] = useState(0);
  const [flash, setFlash] = useState(false);

  const [activeTool, setActiveTool] = useState<ToolKey | null>(null);
  const [showTools, setShowTools] = useState(false);
  const [showAllModes, setShowAllModes] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showPresets, setShowPresets] = useState(false);
  const [qrResult, setQrResult] = useState<string | null>(null);
  const timelapseStopRef = useRef<(() => void) | null>(null);

  const modeDef = getMode(settings.mode);
  const isVideo = modeDef.kind === "video";
  const filterDef = FILTERS.find((f) => f.id === settings.filterId) ?? FILTERS[0];
  const filterCss = useMemo(
    () => withIntensity(filterDef.css, settings.filterIntensity),
    [filterDef, settings.filterIntensity],
  );
  const filterParams = useMemo(() => {
    const base = getParamsFor(filterDef.id);
    return { ...base, intensity: base.intensity * settings.filterIntensity };
  }, [filterDef.id, settings.filterIntensity]);
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const haptic = useHaptics();

  const effectiveFps = useMemo(() => {
    if (settings.mode === "slowmo") return Math.max(settings.fps, 60);
    if (settings.mode === "hyperlapse") return 30;
    return settings.fps;
  }, [settings.mode, settings.fps]);

  const { videoRef, streamRef, error, ready, caps, start, applyConstraints, suspendPreview, resumePreview } = useCameraStream({
    facing,
    resolution: settings.resolution,
    fps: effectiveFps,
    audio: isVideo && settings.micOn,
  });

  const onCapture = useCallback((c: Capture) => {
    addCapture(c);
    void pluginRegistry.notifyCapture(c);
  }, [addCapture]);

  const computational = useComputationalCapture({ videoRef, onCapture });
  const { get: getLut } = useLuts();
  const activeLut = getLut(settings.lutId);

  const {
    recording,
    paused,
    elapsed,
    start: startRec,
    stop: stopRec,
    pause: pauseRec,
    resume: resumeRec,
    recordingError,
    dismissRecordingError,
    recordingMime,
    metrics: recordingMetrics,
  } = useRecorder({
    streamRef,
    audioMode: settings.recordingAudio,
    bitrate: settings.bitrate,
    filterName: filterDef.name,
    mode: settings.mode,
    speed: modeDef.defaults?.speed,
    createSource: (source, onEnded) => {
      const mirror = facing === "user" && settings.mirror;
      if (filterDef.id === "none" && !activeLut && !mirror) return { stream: source, filter: "بدون فلتر", dispose() {} };
      const video = videoRef.current;
      if (!video) throw new Error("معاينة الفيديو غير جاهزة");
      if (activeLut && !settings.useFilterEngine) throw new Error("فعّل محرك الفلاتر الرسومي لتسجيل LUT");
      return createFilteredStream(video, source, {
        gpu: settings.useFilterEngine, css: filterCss, fps: effectiveFps, onEnded,
        name: [filterDef.id !== "none" ? filterDef.name : null, activeLut ? "LUT" : null].filter(Boolean).join(" + ") || "بدون فلتر",
        inputs: { params: filterParams, mirror, split: { enabled: false, fraction: 0.5 }, lut: { enabled: !!activeLut, lut: activeLut, intensity: settings.lutIntensity, blend: settings.lutBlend }, colorSpace: settings.colorSpace },
      });
    },
    onCapture,
  });



  // Milestone 4 — Video pipeline, pro audio engine, wake lock, media session.
  const videoPipeline = useVideoPipeline();
  const audioEngine = useAudioEngine(streamRef.current, shouldMonitorAudio({ isVideo, micOn: settings.micOn, ready, audioMonitor: settings.audioMonitor, recording }));
  const audioLevel = settings.audioMonitor ? audioEngine.meter.rms : 0;
  useWakeLock(recording);
  useMediaSession({
    recording,
    paused,
    onPauseToggle: () => (paused ? resumeRec() : pauseRec()),
    onStop: () => stopRec(),
  });
  useEffect(() => {
    videoPipeline.setLut(settings.lutId);
  }, [settings.lutId, videoPipeline]);
  // Histogram analysis only runs when user actually requested a visible aid that needs it.
  const histogramAnalysisActive = ready && (settings.showHistogram || settings.autoMode);
  const histogram = useHistogram(videoRef, histogramAnalysisActive);
  const analysis = useSceneAnalysis(histogram);
  const tilt = useDeviceTilt(settings.showLevel);
  useAutoMode(settings, analysis, update);
  const qr = useQrScanner(videoRef, settings.mode === "qr" && ready);

  const wantFaces = settings.faceDetection && ["portrait", "beauty"].includes(settings.mode);
  const faces = useFaceDetection(videoRef, settings.faceDetection && ready, 2);
  const wantDocEdges = settings.docEdges && settings.mode === "doc";
  const docEdges = useDocumentEdges(videoRef, wantDocEdges && ready, 3);
  const mirroredPreview = facing === "user" && settings.mirror;

  // Wave C1/C2 — GPU filter engine + LUT engine. Renders to overlay canvas.
  const filterEngine = useFilterEngine({
    videoRef,
    canvasRef: glCanvasRef,
    enabled: settings.useFilterEngine && ready,
    params: filterParams,
    mirror: mirroredPreview,
    split: { enabled: settings.beforeAfter, fraction: settings.beforeAfterFraction },
    lut: {
      enabled: !!activeLut,
      lut: activeLut,
      intensity: settings.lutIntensity,
      blend: settings.lutBlend,
    },
    colorSpace: settings.colorSpace,
    onFrame: ({ frameMs }) => perfMonitor.push({ frameMs, gpuMs: frameMs, renderMs: frameMs }),
  });
  const useGpuFilter = settings.useFilterEngine && filterEngine.supported && ready;
  const [captureError, setCaptureError] = useState<string | null>(null);
  const { snap, burst, startTimelapse, hdr, longExposure } = useCapture({
    videoRef, filterCss,
    filterName: [filterDef.name, activeLut?.name].filter(Boolean).join(" + "),
    mirror: settings.mirror, facing, mode: settings.mode, onCapture,
    gpuCapture: settings.useFilterEngine || activeLut ? filterEngine.capture : undefined,
    gradeStill: settings.useFilterEngine || activeLut ? source => gradeStill(source, {
      params: filterParams, mirror: false, split: { enabled: false, fraction: 0.5 },
      lut: { enabled: !!activeLut, lut: activeLut, intensity: settings.lutIntensity, blend: settings.lutBlend },
      colorSpace: settings.colorSpace,
    }) : undefined,
    onError: setCaptureError,
  });

  // Wave B: recording metrics + scene assistant
  const storage = useStorageBattery(recording, elapsed, effectiveFps);
  const thermalStopRequested = useRef(false);
  useEffect(() => {
    if (!recording) { thermalStopRequested.current = false; return; }
    // Never terminate a clip based solely on the fallback estimate.
    if (storage.thermalSource === "system" && storage.thermal === "critical" && !thermalStopRequested.current) {
      thermalStopRequested.current = true;
      setCaptureError("ضغط حراري حرج؛ جارٍ إنهاء التسجيل لحفظ الجزء المكتمل. اترك الجهاز يبرد.");
      stopRec();
    }
  }, [recording, storage.thermalSource, storage.thermal, stopRec]);
  const assistant = useSceneAssistant({
    enabled: settings.sceneAssistant && ready,
    mode: settings.mode,
    analysis,
    faces: faces.faces,
    tilt,
    recording,
  });
  const [dismissedAssistantId, setDismissedAssistantId] = useState<string | null>(null);
  const activeAssistant = assistant && assistant.id !== dismissedAssistantId ? assistant : null;

  const onAssistantAction = useCallback(
    (s: { action?: string }) => {
      switch (s.action) {
        case "enable-hdr":
          update("hdr", true);
          break;
        case "enable-night":
          update("mode", "night");
          break;
        case "enable-portrait":
          update("mode", "portrait");
          break;
        case "level":
          update("showLevel", true);
          break;
        default:
          break;
      }
      setDismissedAssistantId(assistant?.id ?? null);
    },
    [assistant, update],
  );

  useEffect(() => {
    if (qr.result) setQrResult(qr.result);
  }, [qr.result]);

  useEffect(() => {
    const adv = manualConstraints(caps, { zoom, exposure, flash, iso: settings.iso, shutter: settings.shutter, wb: settings.wb, focusManual: settings.focusManual });
    void applyConstraints(adv);
  }, [
    zoom,
    exposure,
    flash,
    caps,
    settings.iso,
    settings.shutter,
    settings.wb,
    settings.focusManual,
    applyConstraints,
  ]);

  useEffect(() => {
    if (ready) {
      setZoom(1);
      setExposure(0);
    }
  }, [ready]);
  useEffect(
    () => () => {
      timelapseStopRef.current?.();
      timelapseStopRef.current = null;
    },
    [settings.mode],
  );

  const triggerShutter = useCallback(async () => {
    if (busy) return;
    if (isVideo) {
      if (recording) stopRec();
      else startRec();
      return;
    }
    const runCapture = async () => {
      setCaptureError(null);
      if (activeLut && !settings.useFilterEngine) {
        setCaptureError("فعّل محرك الرسوميات لتطبيق LUT");
        return;
      }
      setFlashOverlay(true);
      setTimeout(() => setFlashOverlay(false), 150);
      setBusy(true);
      try {
        switch (settings.mode) {
          case "burst":
            await burst(modeDef.defaults?.burst ?? 10, 100);
            break;
          case "hdr":
            await hdr();
            break;
          case "longexposure":
          case "night":
            await longExposure(modeDef.defaults?.duration ?? 2000);
            break;
          case "timelapse": {
            if (timelapseStopRef.current) {
              timelapseStopRef.current();
              timelapseStopRef.current = null;
            } else {
              timelapseStopRef.current = startTimelapse(modeDef.defaults?.interval ?? 1000);
            }
            break;
          }
          case "multishot": {
            const original = settings.filterId;
            const variants = ["none", "hollywood", "bw", "kodak"];
            for (const v of variants) {
              update("filterId", v);
              await new Promise((r) => setTimeout(r, 60));
              await snap("multishot");
            }
            update("filterId", original);
            break;
          }
          default:
            await snap();
        }
      } finally {
        setBusy(false);
      }
    };
    if (settings.timerSec > 0) {
      setCountdown(settings.timerSec);
      const id = setInterval(() => {
        setCountdown((n) => {
          if (n <= 1) {
            clearInterval(id);
            void runCapture();
            return 0;
          }
          return n - 1;
        });
      }, 1000);
    } else {
      void runCapture();
    }
  }, [
    busy,
    isVideo,
    recording,
    startRec,
    stopRec,
    settings,
    modeDef,
    activeLut,
    burst,
    hdr,
    longExposure,
    startTimelapse,
    snap,
    update,
  ]);

  const nativeOpening = useRef(false);
  const [nativePhotoError, setNativePhotoError] = useState<string | null>(null);
  const launchNativePhoto = async (video = false, raw = false, grade = false) => {
    if (nativeOpening.current || recording || busy || computational.busy || (isVideo && !video)) return;
    nativeOpening.current = true;
    setNativePhotoError(null);
    setActiveTool(null);
    try {
      const lut = grade && activeLut ? packNativeLut(activeLut, settings.lutIntensity, settings.lutBlend) : undefined;
      if (grade && !lut) throw new Error("اختر LUT أولًا");
      await suspendPreview();
      await openNativePhoto(facing === "user", video, raw, lut);
    } catch (e) {
      setNativePhotoError(e instanceof Error ? e.message : "تعذر فتح التصوير الأصلي");
    } finally {
      nativeOpening.current = false;
      resumePreview();
    }
  };

  const flipCamera = () => setFacing((f) => (f === "user" ? "environment" : "user"));
  const cycleTimer = () =>
    update(
      "timerSec",
      TIMER_OPTIONS[(TIMER_OPTIONS.indexOf(settings.timerSec) + 1) % TIMER_OPTIONS.length],
    );

  const removeCapture = async (id: string) => {
    const deleted = await deleteLocalCapture(id);
    if (deleted) setPreview(current => current?.id === id ? null : current);
    return deleted;
  };
  // On Android this writes into the device gallery via MediaStore;
  // in the browser it falls back to a normal download.
  const downloadCapture = async (cap: Capture) => {
    const result = await saveOriginalCapture(cap);
    haptic(result.ok ? "success" : "warning");
    return result;
  };

  // Auto-hide chrome after 3.5s inactivity. Always visible while a panel is open or recording.
  const anyPanelOpen = !!activeTool || showSettings || showPresets || showAllModes || !!preview || showGallery;
  const autoHide = useAutoHide(3500, !anyPanelOpen && !recording);
  const showChrome = autoHide.visible;
  const chromeCls = `transition-opacity duration-300 ${showChrome ? "opacity-100" : "opacity-0 pointer-events-none"}`;

  // Startup / empty-library hints for the main screen (errors keep their own overlay).
  const cameraState = resolveCameraScreenState({
    ready,
    error,
    surfaceOpen: anyPanelOpen,
    galleryOpen: showGallery,
    captureCount: captures.length,
  });

  // Tap-to-focus pulse animation marker (purely cosmetic feedback).
  const [tapPulse, setTapPulse] = useState<{ x: number; y: number; t: number } | null>(null);
  const [aeAfLocked, setAeAfLocked] = useState(false);
  const [exposureLocked, setExposureLocked] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!tapPulse) return;
    const id = setTimeout(() => setTapPulse(null), 700);
    return () => clearTimeout(id);
  }, [tapPulse]);

  // Wave C1 — Unified gesture engine
  const { bind: gestureBind, attachTapHandlers } = useCameraGestures(
    {
      onFocus: (x, y) => {
        autoHide.ping();
        setTapPulse({ x, y, t: Date.now() });
      },
      onResetFocus: () => {
        autoHide.ping();
        setZoom(1);
        setExposure(0);
        update("iso", null);
        update("shutter", null);
        update("wb", null);
        update("focusManual", null);
        setAeAfLocked(false);
        setExposureLocked(false);
      },
      onLockToggle: () => {
        autoHide.ping();
        setAeAfLocked((v) => !v);
      },
      onZoom: (z) => {
        autoHide.ping();
        setZoom(z);
      },
      onSwipeLeft: () => {
        autoHide.ping();
        if (captures[0]) setPreview(captures[0]);
      },
      onSwipeRight: () => {
        autoHide.ping();
        if (captures.length) setShowGallery(true);
      },
      onSwipeUp: () => {
        autoHide.ping();
        setActiveTool("pro");
      },
      onSwipeDown: () => {
        autoHide.ping();
        setShowSettings(true);
      },
      onExposureLock: () => {
        autoHide.ping();
        setExposureLocked((v) => !v);
      },
      onCycleLens: () => {
        autoHide.ping();
        haptic("select");
        flipCamera();
      },
    },
    { currentZoom: zoom, zoomRange: caps.zoom ?? { min: 1, max: 5 }, enabled: !anyPanelOpen },
  );

  useEffect(() => attachTapHandlers(previewRef.current), [attachTapHandlers]);

  // Wave C2 — Ctrl+Shift+D toggles the hidden developer diagnostics panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === "D" || e.key === "d")) {
        e.preventDefault();
        update("showDiagnostics", !settings.showDiagnostics);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settings.showDiagnostics, update]);

  // Android native shell: immersive chrome + hardware back navigation.
  // Back closes the top-most surface, stops an active recording, and only then
  // falls through to the OS (which minimises the app instead of exiting).
  useImmersiveChrome();
  useAndroidBackButton(() => {
    if (preview) {
      setPreview(null);
      return true;
    }
    if (showGallery) {
      setShowGallery(false);
      return true;
    }

    if (showSettings) {
      setShowSettings(false);
      return true;
    }
    if (showPresets) {
      setShowPresets(false);
      return true;
    }
    if (showAllModes) {
      setShowAllModes(false);
      return true;
    }
    if (activeTool) {
      setActiveTool(null);
      return true;
    }
    if (qrResult) {
      setQrResult(null);
      return true;
    }
    if (recording) {
      stopRec();
      return true;
    }
    return false;
  });

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-black text-white"
      dir="rtl"
      onPointerDown={autoHide.ping}
      onTouchStart={autoHide.ping}
      style={{ touchAction: "none" }}
    >
      {/* ============ FULLSCREEN PREVIEW (background) ============ */}
      <div ref={previewRef} className="absolute inset-0 z-0 bg-black" {...gestureBind()}>
        <video
          ref={videoRef}
          data-camera-preview
          playsInline
          muted
          autoPlay
          className="absolute inset-0 h-full w-full object-cover"
          style={{
            filter: useGpuFilter ? undefined : filterCss === "none" ? undefined : filterCss,
            transform: mirroredPreview ? "scaleX(-1)" : undefined,
            visibility: useGpuFilter ? "hidden" : "visible",
          }}
        />
        {/* GPU filter engine canvas — mirrors video texture with parametric shader */}
        <canvas
          ref={glCanvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          style={{ display: useGpuFilter ? "block" : "none" }}
        />

        {/* Before/After split handle */}
        {useGpuFilter && settings.beforeAfter && (
          <BeforeAfterSplit
            fraction={settings.beforeAfterFraction}
            onFraction={(v) => update("beforeAfterFraction", v)}
            onClose={() => update("beforeAfter", false)}
          />
        )}

        {/* Lock badges */}
        {(aeAfLocked || exposureLocked) && (
          <div className="pointer-events-none absolute left-1/2 top-24 z-10 flex -translate-x-1/2 gap-1.5">
            {aeAfLocked && (
              <span className="rounded-full bg-primary/90 px-2.5 py-1 text-[10px] font-bold text-primary-foreground shadow-lg">
                AE/AF LOCK
              </span>
            )}
            {exposureLocked && (
              <span className="rounded-full bg-sky-500/90 px-2.5 py-1 text-[10px] font-bold text-white shadow-lg">
                AE LOCK
              </span>
            )}
          </div>
        )}

        {/* Overlays bound to the live preview */}
        {settings.grid && <GridOverlay />}
        {settings.showLevel && <LevelIndicator tilt={tilt} />}
        {settings.focusPeaking && <FocusPeakingOverlay />}
        {(settings.zebra || settings.showClipping || settings.shadowsClip) && (
          <ZebraClipOverlay
            videoRef={videoRef}
            zebraEnabled={settings.zebra}
            zebraThreshold={settings.zebraThreshold}
            clipEnabled={settings.showClipping}
            clipThreshold={settings.clipThreshold}
            shadowsEnabled={settings.shadowsClip}
            shadowThreshold={settings.shadowThreshold}
            mirrored={mirroredPreview}
          />
        )}
        {wantFaces && faces.supported && (
          <FaceOverlay faces={faces.faces} mirrored={mirroredPreview} />
        )}
        {wantDocEdges && (
          <DocumentEdgesOverlay
            auto={docEdges.auto}
            confidence={docEdges.confidence}
            defaultQuad={docEdges.defaultQuad}
          />
        )}
        <ModeGuide mode={settings.mode} recording={recording} />
        <CompositionOverlay type={settings.composition} />
        {settings.showHistogram && (
          <div className="absolute right-3 top-20 z-10">
            <Histogram data={histogram} />
          </div>
        )}
        {settings.showLumaHistogram && histogram && (
          <div className="absolute right-3 top-20 z-10 rounded-md bg-black/60 p-1.5 backdrop-blur">
            <Histogram
              data={{ r: histogram.g, g: histogram.g, b: histogram.g, max: histogram.max }}
            />
          </div>
        )}
        <WaveformOverlay videoRef={videoRef} enabled={settings.showWaveform && ready} />
        <VectorscopeOverlay videoRef={videoRef} enabled={settings.showVectorscope && ready} />
        {settings.audioMonitor && isVideo && !recording && (
          <div className="absolute right-3 top-32 z-10">
            <AudioMeter level={audioLevel} />
          </div>
        )}

        {/* Tap-to-focus indicator */}
        <FocusRing pulse={tapPulse} />

        {/* Recording border ring */}
        {recording && !paused && (
          <div className="pointer-events-none absolute inset-0 z-10 ring-recording-pulse" />
        )}

        {/* Countdown */}
        {countdown > 0 && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/30">
            <span className="text-[9rem] font-black text-white drop-shadow-2xl tabular-nums">
              {countdown}
            </span>
          </div>
        )}
        {flashOverlay && (
          <div className="pointer-events-none absolute inset-0 z-30 animate-[fadeOut_0.15s_ease-out_forwards] bg-white" />
        )}

        {settings.mode === "timelapse" && timelapseStopRef.current && (
          <div className="absolute right-3 top-3 z-10 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">
            تايم لابس نشط
          </div>
        )}

        {/* QR result */}
        {qrResult && settings.mode === "qr" && (
          <div className="absolute inset-x-4 bottom-40 z-20 rounded-2xl bg-black/85 p-4 backdrop-blur">
            <p className="mb-2 text-[10px] font-bold text-primary">تم اكتشاف رمز:</p>
            <p className="break-all text-sm font-bold text-white">{qrResult}</p>
            <div className="mt-2 flex gap-2">
              {qrResult.startsWith("http") && (
                <a
                  href={qrResult}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground"
                >
                  فتح
                </a>
              )}
              <button
                onClick={() => navigator.clipboard?.writeText(qrResult)}
                className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold"
              >
                نسخ
              </button>
              <button
                onClick={() => setQrResult(null)}
                className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}

        {recordingError && (
          <div role="alert" className="absolute inset-x-4 top-24 z-40 flex items-center justify-between gap-3 rounded-xl bg-black/85 p-3 text-sm text-white" dir="rtl">
            <span>{recordingError}</span>
            <button type="button" className="shrink-0 text-primary" onClick={dismissRecordingError}>إغلاق</button>
          </div>
        )}
        {captureError && (
          <div role="alert" className="absolute inset-x-4 top-20 z-[60] rounded-xl bg-black/90 p-3 text-sm text-white" dir="rtl" onClick={() => setCaptureError(null)}>{captureError}</div>
        )}
        {(galleryError || failedSaveCount > 0 || retryingSaves || restoreFailed) && (
          <div className="absolute inset-x-4 top-36 z-[60] max-h-[40vh] space-y-2 overflow-y-auto" dir="rtl">
            {galleryError && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl bg-camera-background p-3 text-sm text-camera-foreground">
              <span>{galleryError}</span>
              <button type="button" className="shrink-0 text-primary" onClick={dismissGalleryError}>إغلاق</button>
            </div>}
            <CapturePersistenceNotice count={failedSaveCount} retrying={retryingSaves} onRetry={retryFailedSaves} />
            <GalleryRestoreNotice failed={restoreFailed} restoring={restoringCaptures} onRetry={retryRestoreCaptures} />
          </div>
        )}
        {nativePhotoError && (
          <div role="alert" className="absolute inset-x-4 top-48 z-[60] rounded-xl bg-black/90 p-3 text-sm text-white" dir="rtl">
            {nativePhotoError} <button onClick={() => setNativePhotoError(null)}>إغلاق</button>
          </div>
        )}
        {/* Startup state: the stream has not produced a preview yet */}
        {cameraState === "loading" && <CameraStateOverlay state="loading" />}

        {/* Stream error */}
        {error && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/90 p-6 text-center">
            <div className="max-w-sm space-y-3">
              <p className="text-lg font-bold text-destructive">تعذر الوصول إلى الكاميرا</p>
              <p className="text-sm text-white/70">{error}</p>
              <p className="text-xs text-white/50">
                يجب السماح بالوصول للكاميرا والميكروفون من إعدادات المتصفح.
              </p>
              <button
                onClick={start}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
              >
                إعادة المحاولة
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ============ TOP BAR (floats over preview) ============ */}
      <div
        className={`pointer-events-none absolute z-30 ${chromeCls} ${
          isLandscape
            ? "inset-y-0 right-0 flex items-center"
            : "inset-x-0 top-0 bg-gradient-to-b from-camera-background/90 via-camera-background/65 to-transparent"
        }`}
      >
        <div className="pointer-events-auto w-full">
          <ProTopBar
            orientation={orientation}
            autoMode={settings.autoMode}
            onToggleAuto={() => update("autoMode", !settings.autoMode)}
            flash={flash}
            onToggleFlash={() => setFlash((f) => !f)}
            grid={settings.grid}
            onToggleGrid={() => update("grid", !settings.grid)}
            level={settings.showLevel}
            onToggleLevel={() => update("showLevel", !settings.showLevel)}
            timerSec={settings.timerSec}
            onCycleTimer={cycleTimer}
            recording={recording}
            paused={paused}
            elapsed={elapsed}
            resolution={settings.resolution}
            fps={settings.fps}
            onOpenSettings={() => setShowSettings(true)}
            onOpenPresets={() => setShowPresets(true)}
          />
        </div>
      </div>

      {/* ============ BOTTOM CLUSTER: dock + modes + capture ============ */}
      <div
        className={`pointer-events-none absolute z-30 ${chromeCls} ${
          isLandscape
            ? "inset-y-0 left-0 flex flex-col justify-center"
            : "inset-x-0 bottom-0 bg-gradient-to-t from-camera-background via-camera-background/70 to-transparent"
        }`}
      >
        <div className={`pointer-events-auto ${isLandscape ? "" : "mx-auto w-full max-w-[var(--camera-chrome-width)]"}`}>
          {/* Recording HUD replaces the contextual HUD while capturing video */}
          {recording && isVideo ? (
            <div className={`mb-2 flex ${isLandscape ? "justify-start pl-2" : "justify-center"}`}>
              <CinematicHUD
                elapsed={elapsed}
                paused={paused}
                fps={recordingMetrics?.fps ?? 0}
                bitrate={recordingMetrics?.encoderBitrate ?? 0}
                codec={recordingMime.split(";")[0].replace("video/", "") || "—"}
                resolution={recordingMetrics?.width && recordingMetrics.height ? `${recordingMetrics.width}×${recordingMetrics.height}` : "—"}
                meter={audioEngine.meter}
                storageGB={storage.storageGB}
                batteryPct={storage.batteryPct}
                charging={storage.charging}
                thermal={storage.thermal}
                thermalSource={storage.thermalSource}
                lutName={activeLut?.name ?? null}
                colorProfile={videoPipeline.state.colorProfile}
                stabilization={videoPipeline.state.stabilization}
                micLabel={audioEngine.mic.label}
                micKind={audioEngine.mic.kind}
              />
            </div>
          ) : recording ? (
            <div className={`mb-2 flex ${isLandscape ? "justify-start pl-2" : "justify-center"}`}>
              <RecordingHUD
                elapsed={elapsed}
                paused={paused}
                fps={effectiveFps}
                bitrate={settings.bitrate}
                resolution={settings.resolution}
                audioLevel={audioLevel}
                storageGB={storage.storageGB}
                batteryPct={storage.batteryPct}
                charging={storage.charging}
                thermal={storage.thermal}
                thermalSource={storage.thermalSource}
              />
            </div>
          ) : settings.contextualHud ? (
            <div className="mb-2">
              <ContextualHUD
                mode={settings.mode}
                iso={settings.iso}
                shutter={settings.shutter}
                exposure={exposure}
                resolution={settings.resolution}
                fps={effectiveFps}
                bitrate={settings.bitrate}
                faces={faces.faces}
                meanLuma={analysis.meanLuma}
                analysis={analysis}
                tilt={tilt}
                recording={recording}
              />
            </div>
          ) : null}

          {/* Live smart filter suggestions (scene + time/place) */}
          {!isLandscape && !recording && !activeTool && (
            <SmartFilterChips videoRef={videoRef} faceCount={faces.faces.length} filterId={settings.filterId} onSelect={(id) => { haptic("select"); update("filterId", id); }} />
          )}

          {/* Zoom preset chips — Samsung-style 1x/2x/3x quick switcher */}
          {!isLandscape && caps.zoom && caps.zoom.max > 1 && !recording && (
            <div className="mb-1 flex items-center justify-center gap-2" dir="ltr">
              {[1, 2, 3]
                .filter((z) => z <= (caps.zoom?.max ?? 1))
                .map((z) => {
                  const on = Math.abs(zoom - z) < 0.25;
                  return (
                    <button
                      key={z}
                      onClick={() => { haptic("select"); setZoom(z); }}
                      aria-pressed={on}
                      className={`grid h-8 min-w-8 place-items-center rounded-full px-1.5 text-[11px] font-bold backdrop-blur transition active:scale-90 ${
                        on ? "bg-amber-300 text-black" : "bg-black/40 text-white/85"
                      }`}
                    >
                      {z}x
                    </button>
                  );
                })}
            </div>
          )}

          {/* Tool dock collapses behind a handle to keep the viewfinder clean */}
          <div className="flex justify-center">
            <button
              onClick={() => { haptic("tap"); setShowTools((v) => !v); }}
              aria-expanded={showTools || !!activeTool}
              aria-label="أدوات"
              className={`mb-0.5 rounded-full px-4 py-1 text-[11px] font-bold backdrop-blur transition active:scale-95 ${
                showTools || activeTool ? "bg-amber-300/20 text-amber-300" : "bg-black/40 text-white/70"
              }`}
            >
              أدوات {showTools || activeTool ? "▾" : "▴"}
            </button>
          </div>
          {(showTools || activeTool) && (
            <ToolDock
              orientation={orientation}
              active={activeTool}
              onOpen={(k) => setActiveTool((cur) => (cur === k ? null : k))}
            />
          )}
          <ModeSegmented
            mode={settings.mode}
            orientation={orientation}
            disabled={recording}
            onChange={(m: Mode) => update("mode", m)}
            onOpenAll={() => setShowAllModes(true)}
          />
          <CaptureRow
            mode={settings.mode}
            orientation={orientation}
            recording={recording}
            paused={paused}
            busy={busy}
            latest={captures[0]}
            onShutter={triggerShutter}
            onFlip={flipCamera}
            onOpenGallery={() => (captures.length === 1 ? setPreview(captures[0]) : setShowGallery(true))}
            onPauseToggle={() => (paused ? resumeRec() : pauseRec())}
          />
        </div>
      </div>

      {/* ============ SCENE ASSISTANT TOAST ============ */}
      <div
        className={`pointer-events-none absolute z-40 ${
          isLandscape ? "left-24 top-4" : "inset-x-0 top-[calc(var(--safe-top)+8.5rem)] flex justify-center"
        }`}
      >
        <SceneAssistantToast
          suggestion={activeAssistant}
          onDismiss={() => setDismissedAssistantId(assistant?.id ?? null)}
          onAction={onAssistantAction}
        />
      </div>

      {settings.mode === "qr" && !qr.supported && (
        <div className="absolute inset-x-4 bottom-44 z-20 rounded-xl bg-black/80 p-3 text-center text-xs text-white/70">
          متصفحك لا يدعم BarcodeDetector — جرّب Chrome/Edge على Android.
        </div>
      )}

      {/* ============ PANELS (lazy-mounted on demand) ============ */}
      <Suspense fallback={null}>
      {activeTool === "filters" && (
        <FiltersPanel
          orientation={orientation}
          filterId={settings.filterId}
          intensity={settings.filterIntensity}
          category={settings.filterCategory as FilterCategory | "all"}
          favorites={settings.filterFavorites}
          recents={settings.filterRecents}
          beforeAfter={settings.beforeAfter}
          onToggleBeforeAfter={() => update("beforeAfter", !settings.beforeAfter)}
          onToggleFavorite={(id) => {
            const next = settings.filterFavorites.includes(id)
              ? settings.filterFavorites.filter((x) => x !== id)
              : [id, ...settings.filterFavorites];
            update("filterFavorites", next);
          }}
          onSelect={(id) => {
            update("filterId", id);
            if (id !== "none") {
              const next = [id, ...settings.filterRecents.filter((x) => x !== id)].slice(0, 8);
              update("filterRecents", next);
            }
          }}
          onCategory={(c) => update("filterCategory", c)}
          onIntensity={(v) => update("filterIntensity", v)}
          onClose={() => setActiveTool(null)}
        />
      )}
      {activeTool === "lut" && (
        <LutPanel
          orientation={orientation}
          activeId={settings.lutId}
          intensity={settings.lutIntensity}
          blend={settings.lutBlend}
          favorites={settings.lutFavorites}
          recents={settings.lutRecents}
          onSelect={(id) => {
            update("lutId", id);
            if (id) {
              const next = [id, ...settings.lutRecents.filter((x) => x !== id)].slice(0, 8);
              update("lutRecents", next);
            }
          }}
          onIntensity={(v) => update("lutIntensity", v)}
          onBlend={(b) => update("lutBlend", b)}
          onToggleFavorite={(id) => {
            const next = settings.lutFavorites.includes(id)
              ? settings.lutFavorites.filter((x) => x !== id)
              : [id, ...settings.lutFavorites];
            update("lutFavorites", next);
          }}
          onClose={() => setActiveTool(null)}
        />
      )}
      {activeTool === "light" && (
        <LightPanel
          orientation={orientation}
          settings={settings}
          update={update}
          exposure={exposure}
          onExposure={setExposure}
          flash={flash}
          onFlash={setFlash}
          caps={{ exposure: caps.exposure, wb: caps.wb, torch: caps.torch }}
          onClose={() => setActiveTool(null)}
        />
      )}
      {activeTool === "focus" && (
        <FocusPanel
          orientation={orientation}
          settings={settings}
          update={update}
          caps={{ focus: caps.focus, zoom: caps.zoom }}
          zoom={zoom}
          onZoom={setZoom}
          onClose={() => setActiveTool(null)}
        />
      )}
      {activeTool === "video" && (
        <VideoStudioPanel
          orientation={orientation}
          onNativeVideo={supportsNativePhoto() && !recording && !busy && !computational.busy ? () => void launchNativePhoto(true) : undefined}
          onPresetApplied={(fps, bitrate) => {
            update("fps", fps);
            update("bitrate", bitrate);
          }}
          onClose={() => setActiveTool(null)}
        />
      )}
      {activeTool === "ai" && (
        <AIPanel
          orientation={orientation}
          settings={settings}
          update={update}
          onApplyFilter={(id) => update("filterId", id)}
          computationalBusy={computational.busy}
          computationalProgress={computational.progress}
          onComputational={(m: ComputationalMode) => {
            void computational.run(m);
          }}
          onCancelComputational={computational.cancel}
          onClose={() => setActiveTool(null)}
        />
      )}
      {activeTool === "studio" && (
        <StudioPanel
          orientation={orientation}
          defaultTarget={
            captures[0]
              ? {
                  id: captures[0].id,
                  kind: captures[0].type,
                  url: captures[0].url,
                  blob: captures[0].blob,
                }
              : null
          }
          onClose={() => setActiveTool(null)}
        />
      )}
      {activeTool === "pro" && (
        <ProPanel
          onNativePhoto={supportsNativePhoto() && !recording && !busy && !isVideo ? () => void launchNativePhoto() : undefined}
          onNativeLut={supportsNativePhoto() && !!activeLut && !recording && !busy && !isVideo ? () => void launchNativePhoto(false, false, true) : undefined}
          onNativeVideo={supportsNativePhoto() && !recording && !busy && !computational.busy ? () => void launchNativePhoto(true) : undefined}
          onNativeRaw={supportsNativePhoto() && !recording && !busy && !isVideo ? () => void launchNativePhoto(false, true) : undefined}
          orientation={orientation}
          settings={settings}
          update={update}
          caps={caps}
          onClose={() => setActiveTool(null)}
        />
      )}
      {showAllModes && (
        <ModePickerPanel
          orientation={orientation}
          mode={settings.mode}
          onPick={(m) => update("mode", m)}
          onClose={() => setShowAllModes(false)}
        />
      )}
      {showSettings && (
        <SettingsSheet
          onClose={() => setShowSettings(false)}
          settings={settings}
          update={update}
          reset={reset}
        />
      )}
      {showPresets && (
        <PresetsSheet
          onClose={() => setShowPresets(false)}
          presets={presets}
          onSave={savePreset}
          onApply={(p) => {
            applyPreset(p);
            setShowPresets(false);
          }}
          onDelete={deletePreset}
        />
      )}
      {preview && (
        <GalleryViewer
          captures={captures}
          current={preview}
          onClose={() => setPreview(null)}
          onSelect={setPreview}
          onDelete={removeCapture}
          onDownload={downloadCapture}
          onOpenGrid={() => { setPreview(null); setShowGallery(true); }}
        />
      )}
      {showGallery &&
        (cameraState === "empty-gallery" ? (
          <CameraStateOverlay state="empty-gallery" onBack={() => setShowGallery(false)} />
        ) : (
          <GalleryBrowser
            captures={captures}
            onClose={() => setShowGallery(false)}
            onDelete={removeCapture}
            onDownload={downloadCapture}
          />
        ))}

      {settings.showDiagnostics && (
        <DiagnosticsPanel
          active={settings.showDiagnostics}
          onClose={() => update("showDiagnostics", false)}
        />
      )}
      </Suspense>

      <style>{`
        @keyframes fadeOut { from { opacity: 1 } to { opacity: 0 } }
      `}</style>
    </div>
  );
}

