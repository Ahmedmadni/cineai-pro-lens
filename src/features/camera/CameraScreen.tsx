import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sun, ZoomIn, Sliders } from "lucide-react";
import type { Capture, Facing, FilterCategory, Mode } from "./types";
import { useSettingsStore } from "./hooks/useSettingsStore";
import { useCameraStream } from "./hooks/useCameraStream";
import { useCapture } from "./hooks/useCapture";
import { useRecorder } from "./hooks/useRecorder";
import { useAudioMeter } from "./hooks/useAudioMeter";
import { useHistogram } from "./hooks/useHistogram";
import { useOrientation } from "./hooks/useOrientation";
import { useQrScanner } from "./hooks/useQrScanner";
import { FILTERS, withIntensity } from "./constants/filters";
import { getMode } from "./constants/modes";
import { ratioAspect, TIMER_OPTIONS } from "./constants/specs";
import { TopBar } from "./components/controls/TopBar";
import { ModeSelector } from "./components/controls/ModeSelector";
import { FilterStrip } from "./components/controls/FilterStrip";
import { BottomBar } from "./components/controls/BottomBar";
import { VerticalSlider } from "./components/controls/VerticalSlider";
import { GridOverlay } from "./components/overlays/GridOverlay";
import { Histogram } from "./components/overlays/Histogram";
import { AudioMeter } from "./components/overlays/AudioMeter";
import { FocusPeakingOverlay } from "./components/overlays/EffectsOverlay";
import { ZebraClipOverlay } from "./components/overlays/ZebraClipOverlay";
import { FaceOverlay } from "./components/overlays/FaceOverlay";
import { DocumentEdgesOverlay } from "./components/overlays/DocumentEdgesOverlay";
import { useFaceDetection } from "./hooks/useFaceDetection";
import { useDocumentEdges } from "./hooks/useDocumentEdges";
import { ModeGuide } from "./components/overlays/ModeOverlays";
import { ExposurePanel } from "./components/overlays/ExposurePanel";
import { ExposureMeter } from "./components/overlays/ExposureMeter";
import { LevelIndicator } from "./components/overlays/LevelIndicator";
import { CompositionGuide } from "./components/overlays/CompositionGuide";
import { CaptureReadiness } from "./components/overlays/CaptureReadiness";
import { ClippingWarning } from "./components/overlays/ClippingWarning";
import { AutoBadge } from "./components/overlays/AutoBadge";
import { useSceneAnalysis } from "./hooks/useSceneAnalysis";
import { useDeviceTilt } from "./hooks/useDeviceTilt";
import { useAutoMode } from "./hooks/useAutoMode";
import { SettingsSheet } from "./components/sheets/SettingsSheet";
import { ManualSheet } from "./components/sheets/ManualSheet";
import { PresetsSheet } from "./components/sheets/PresetsSheet";
import { GalleryViewer } from "./components/gallery/GalleryViewer";

export function CameraScreen() {
  const { settings, update, reset, presets, savePreset, applyPreset, deletePreset } = useSettingsStore();
  const orientation = useOrientation();

  const [facing, setFacing] = useState<Facing>("environment");
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [preview, setPreview] = useState<Capture | null>(null);
  const [flashOverlay, setFlashOverlay] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [exposure, setExposure] = useState(0);
  const [flash, setFlash] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showManual, setShowManual] = useState(false);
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

  // Effective FPS depends on mode (slowmo → high capture, hyperlapse → low)
  const effectiveFps = useMemo(() => {
    if (settings.mode === "slowmo") return Math.max(settings.fps, 60);
    if (settings.mode === "hyperlapse") return 30;
    return settings.fps;
  }, [settings.mode, settings.fps]);

  const { videoRef, streamRef, error, ready, caps, start, applyConstraints } = useCameraStream({
    facing,
    resolution: settings.resolution,
    fps: effectiveFps,
    audio: isVideo && settings.micOn,
  });

  const onCapture = useCallback((c: Capture) => {
    setCaptures((arr) => [c, ...arr]);
  }, []);

  const { snap, burst, startTimelapse, hdr, longExposure } = useCapture({
    videoRef, filterCss, filterName: filterDef.name,
    mirror: settings.mirror, facing, mode: settings.mode, onCapture,
  });

  const { recording, paused, elapsed, start: startRec, stop: stopRec, pause: pauseRec, resume: resumeRec } = useRecorder({
    streamRef, bitrate: settings.bitrate, filterName: filterDef.name, mode: settings.mode,
    speed: modeDef.defaults?.speed, onCapture,
  });

  const audioLevel = useAudioMeter(streamRef.current, settings.audioMonitor && isVideo);
  // Histogram is always sampled (cheap) so the analysis HUD, AUTO mode, and clipping warnings stay live.
  const histogramAnalysisActive =
    ready && (
      settings.showHistogram || settings.showExposureMeter ||
      settings.showReadiness || settings.showClipping || settings.autoMode
    );
  const histogram = useHistogram(videoRef, histogramAnalysisActive);
  const analysis = useSceneAnalysis(histogram);
  const tilt = useDeviceTilt(settings.showLevel || settings.showReadiness);
  const auto = useAutoMode(settings, analysis, update);
  const qr = useQrScanner(videoRef, settings.mode === "qr" && ready);

  // Smart detection
  const wantFaces = settings.faceDetection &&
    ["portrait", "beauty", "photo", "video", "pro"].includes(settings.mode);
  const faces = useFaceDetection(videoRef, wantFaces && ready, 4);
  const wantDocEdges = settings.docEdges && settings.mode === "doc";
  const docEdges = useDocumentEdges(videoRef, wantDocEdges && ready, 3);
  const mirroredPreview = facing === "user" && settings.mirror;

  useEffect(() => { if (qr.result) setQrResult(qr.result); }, [qr.result]);

  // Apply zoom/exposure/torch via constraints
  useEffect(() => {
    const adv: MediaTrackConstraintSet[] = [];
    if (caps.zoom) adv.push({ zoom } as MediaTrackConstraintSet);
    if (caps.exposure) adv.push({ exposureCompensation: exposure } as MediaTrackConstraintSet);
    if (caps.torch) adv.push({ torch: flash } as MediaTrackConstraintSet);
    if (caps.iso && settings.iso !== null) adv.push({ iso: settings.iso } as MediaTrackConstraintSet);
    if (caps.shutter && settings.shutter !== null) adv.push({ exposureTime: settings.shutter * 10000 } as MediaTrackConstraintSet);
    if (caps.wb && settings.wb !== null) adv.push({ colorTemperature: settings.wb, whiteBalanceMode: "manual" } as MediaTrackConstraintSet);
    if (caps.focus && settings.focusManual !== null) adv.push({ focusMode: "manual", focusDistance: settings.focusManual } as MediaTrackConstraintSet);
    void applyConstraints(adv);
  }, [zoom, exposure, flash, caps, settings.iso, settings.shutter, settings.wb, settings.focusManual, applyConstraints]);

  // Reset zoom/exp when stream restarts
  useEffect(() => { if (ready) { setZoom(1); setExposure(0); } }, [ready]);

  // Stop active timelapse on mode change
  useEffect(() => {
    return () => { timelapseStopRef.current?.(); timelapseStopRef.current = null; };
  }, [settings.mode]);

  const triggerShutter = useCallback(async () => {
    if (busy) return;
    if (isVideo) {
      if (recording) stopRec(); else startRec();
      return;
    }
    const runCapture = async () => {
      setFlashOverlay(true);
      setTimeout(() => setFlashOverlay(false), 150);
      setBusy(true);
      try {
        switch (settings.mode) {
          case "burst":         await burst(modeDef.defaults?.burst ?? 10, 100); break;
          case "hdr":           await hdr(); break;
          case "longexposure":
          case "night":         await longExposure(modeDef.defaults?.duration ?? 2000); break;
          case "timelapse": {
            if (timelapseStopRef.current) { timelapseStopRef.current(); timelapseStopRef.current = null; }
            else { timelapseStopRef.current = startTimelapse(modeDef.defaults?.interval ?? 1000); }
            break;
          }
          case "multishot": {
            const original = settings.filterId;
            const variants = ["none", "hollywood", "bw", "kodak"];
            for (const v of variants) { update("filterId", v); await new Promise((r) => setTimeout(r, 60)); await snap("multishot"); }
            update("filterId", original);
            break;
          }
          default: await snap();
        }
      } finally { setBusy(false); }
    };
    if (settings.timerSec > 0) {
      setCountdown(settings.timerSec);
      const id = setInterval(() => {
        setCountdown((n) => {
          if (n <= 1) { clearInterval(id); void runCapture(); return 0; }
          return n - 1;
        });
      }, 1000);
    } else {
      void runCapture();
    }
  }, [busy, isVideo, recording, startRec, stopRec, settings, modeDef, burst, hdr, longExposure, startTimelapse, snap, update]);

  const flipCamera = () => setFacing((f) => (f === "user" ? "environment" : "user"));
  const cycleTimer = () => update("timerSec", TIMER_OPTIONS[(TIMER_OPTIONS.indexOf(settings.timerSec) + 1) % TIMER_OPTIONS.length]);

  const removeCapture = (id: string) => {
    setCaptures((c) => {
      const target = c.find((x) => x.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return c.filter((x) => x.id !== id);
    });
    if (preview?.id === id) setPreview(null);
  };

  const downloadCapture = (cap: Capture) => {
    const a = document.createElement("a");
    a.href = cap.url;
    a.download = `cineai-${cap.type}-${cap.id.slice(0, 8)}.${cap.type === "photo" ? "jpg" : "webm"}`;
    a.click();
  };

  const formatTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  const aspect = ratioAspect(settings.ratio);
  const isPortraitView = orientation === "portrait";

  return (
    <div className="fixed inset-0 flex flex-col bg-black text-white" dir="rtl">
      <TopBar
        flash={flash} onToggleFlash={() => setFlash((f) => !f)}
        grid={settings.grid} onToggleGrid={() => update("grid", !settings.grid)}
        timerSec={settings.timerSec} onCycleTimer={cycleTimer}
        hdr={settings.hdr} onToggleHdr={() => update("hdr", !settings.hdr)}
        showHistogram={settings.showHistogram} onToggleHistogram={() => update("showHistogram", !settings.showHistogram)}
        showLevel={settings.showLevel} onToggleLevel={() => update("showLevel", !settings.showLevel)}
        showComposition={settings.showComposition} onToggleComposition={() => update("showComposition", !settings.showComposition)}
        showReadiness={settings.showReadiness} onToggleReadiness={() => update("showReadiness", !settings.showReadiness)}
        showExposurePanel={settings.showExposurePanel} onToggleExposurePanel={() => update("showExposurePanel", !settings.showExposurePanel)}
        autoMode={settings.autoMode} onToggleAuto={() => update("autoMode", !settings.autoMode)}
        resolution={settings.resolution} fps={settings.fps}
        onOpenSettings={() => setShowSettings(true)}
        onOpenPresets={() => setShowPresets(true)}
      />

      {/* Recording indicator */}
      {recording && (
        <div className="absolute left-1/2 top-[calc(env(safe-area-inset-top)+3.25rem)] z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-destructive/90 px-4 py-1.5 backdrop-blur">
          <span className={`h-2.5 w-2.5 rounded-full bg-white ${paused ? "" : "animate-pulse"}`} />
          <span className="text-sm font-bold tabular-nums" dir="ltr">{formatTime(elapsed)}</span>
          {paused && <span className="text-xs">إيقاف مؤقت</span>}
        </div>
      )}

      {/* Mode hint */}
      <div className="z-20 px-4 pt-1 text-center text-[11px] text-white/60">{modeDef.hint}</div>

      {/* Viewfinder */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black">
        <div
          className={`relative overflow-hidden bg-black ${isPortraitView ? "w-full" : "h-full"}`}
          style={aspect ? { aspectRatio: aspect, maxHeight: "100%", maxWidth: "100%" } : { width: "100%", height: "100%" }}
        >
          <video
            ref={videoRef}
            playsInline muted autoPlay
            className="absolute inset-0 h-full w-full object-cover"
            style={{
              filter: filterCss,
              transform: facing === "user" && settings.mirror ? "scaleX(-1)" : undefined,
            }}
          />
          {settings.grid && <GridOverlay />}
          {settings.showComposition && (
            <CompositionGuide mode={settings.mode} goldenRatio={settings.showGoldenRatio || settings.showComposition} />
          )}
          {settings.showLevel && <LevelIndicator tilt={tilt} />}
          {settings.focusPeaking && <FocusPeakingOverlay />}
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
          {countdown > 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="text-9xl font-black text-white drop-shadow-2xl tabular-nums">{countdown}</span>
            </div>
          )}
          {flashOverlay && <div className="pointer-events-none absolute inset-0 animate-[fadeOut_0.15s_ease-out_forwards] bg-white" />}
          {settings.mode === "timelapse" && timelapseStopRef.current && (
            <div className="absolute right-3 top-3 z-10 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">
              تايم لابس نشط
            </div>
          )}
          {settings.showHistogram && <Histogram data={histogram} />}
          {settings.showReadiness && <CaptureReadiness analysis={analysis} tilt={tilt} settings={settings} />}
          {settings.showClipping && <ClippingWarning analysis={analysis} />}
          {settings.showExposureMeter && <ExposureMeter analysis={analysis} />}
          {settings.showExposurePanel && (
            <ExposurePanel settings={settings} zoom={zoom} exposure={exposure} recording={recording} />
          )}
          <AutoBadge active={settings.autoMode} status={auto.status} adjustments={auto.adjustments} />
          {settings.audioMonitor && isVideo && <AudioMeter level={audioLevel} />}

          {qrResult && settings.mode === "qr" && (
            <div className="absolute inset-x-4 bottom-4 z-20 rounded-2xl bg-black/80 p-4 backdrop-blur">
              <p className="mb-2 text-[10px] font-bold text-primary">تم اكتشاف رمز:</p>
              <p className="break-all text-sm font-bold text-white">{qrResult}</p>
              <div className="mt-2 flex gap-2">
                {qrResult.startsWith("http") && (
                  <a href={qrResult} target="_blank" rel="noreferrer" className="rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">فتح</a>
                )}
                <button onClick={() => navigator.clipboard?.writeText(qrResult)} className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold">نسخ</button>
                <button onClick={() => setQrResult(null)} className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold">إغلاق</button>
              </div>
            </div>
          )}
        </div>

        {caps.zoom && (
          <VerticalSlider
            side="right" label="تكبير" icon={<ZoomIn className="h-4 w-4" />}
            min={caps.zoom.min} max={caps.zoom.max} step={caps.zoom.step}
            value={zoom} onChange={setZoom} format={(v) => `${v.toFixed(1)}x`}
          />
        )}
        {caps.exposure && (
          <VerticalSlider
            side="left" label="تعريض" icon={<Sun className="h-4 w-4" />}
            min={caps.exposure.min} max={caps.exposure.max} step={caps.exposure.step}
            value={exposure} onChange={setExposure}
            format={(v) => (v > 0 ? `+${v.toFixed(1)}` : v.toFixed(1))}
          />
        )}

        {/* Manual control trigger */}
        {(settings.mode === "pro" || settings.mode === "photo" || settings.mode === "video") && (
          <button
            onClick={() => setShowManual(true)}
            className="absolute bottom-3 right-3 z-10 grid h-10 w-10 place-items-center rounded-full bg-black/60 backdrop-blur"
            aria-label="تحكم يدوي"
          >
            <Sliders className="h-4 w-4" />
          </button>
        )}

        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/85 p-6 text-center">
            <div className="max-w-sm space-y-3">
              <p className="text-lg font-bold text-destructive">تعذر الوصول إلى الكاميرا</p>
              <p className="text-sm text-white/70">{error}</p>
              <p className="text-xs text-white/50">يجب السماح بالوصول للكاميرا والميكروفون من إعدادات المتصفح.</p>
              <button onClick={start} className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">إعادة المحاولة</button>
            </div>
          </div>
        )}

        {settings.mode === "qr" && !qr.supported && (
          <div className="absolute inset-x-4 bottom-4 rounded-xl bg-black/80 p-3 text-center text-xs text-white/70">
            متصفحك لا يدعم BarcodeDetector — جرّب Chrome/Edge على Android.
          </div>
        )}
      </div>

      <FilterStrip
        filterId={settings.filterId}
        intensity={settings.filterIntensity}
        category={settings.filterCategory as FilterCategory | "all"}
        onSelect={(id) => update("filterId", id)}
        onCategory={(c) => update("filterCategory", c)}
        onIntensity={(v) => update("filterIntensity", v)}
      />

      <ModeSelector mode={settings.mode} onChange={(m: Mode) => update("mode", m)} disabled={recording} />

      <BottomBar
        mode={settings.mode}
        recording={recording}
        paused={paused}
        busy={busy}
        latest={captures[0]}
        onShutter={triggerShutter}
        onFlip={flipCamera}
        onOpenGallery={() => captures[0] && setPreview(captures[0])}
        onPauseToggle={() => (paused ? resumeRec() : pauseRec())}
      />

      {showSettings && (
        <SettingsSheet onClose={() => setShowSettings(false)} settings={settings} update={update} reset={reset} />
      )}
      {showManual && (
        <ManualSheet onClose={() => setShowManual(false)} settings={settings} update={update} caps={caps} />
      )}
      {showPresets && (
        <PresetsSheet
          onClose={() => setShowPresets(false)}
          presets={presets}
          onSave={savePreset}
          onApply={(p) => { applyPreset(p); setShowPresets(false); }}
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
        />
      )}

      <style>{`@keyframes fadeOut { from { opacity: 1 } to { opacity: 0 } }`}</style>
    </div>
  );
}
