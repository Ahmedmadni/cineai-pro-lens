import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
  Video, Image as ImageIcon, X, Download,
  SwitchCamera, Zap, ZapOff, Settings, Circle, Square, Trash2,
  Grid3x3, Timer, Mic, MicOff, Sun, ZoomIn, Maximize2, Sparkles
} from "lucide-react";

export const Route = createFileRoute("/camera")({
  head: () => ({
    meta: [
      { title: "الكاميرا — CineAI Camera Pro" },
      { name: "description", content: "واجهة الكاميرا الاحترافية مع فلاتر سينمائية وتسجيل فيديو 4K." },
    ],
  }),
  component: CameraPage,
});

type Mode = "photo" | "video";
type Facing = "user" | "environment";
type Ratio = "16:9" | "4:3" | "1:1" | "9:16";

const FILTERS = [
  { id: "none", name: "أصلي", css: "none" },
  { id: "hollywood", name: "هوليوود", css: "contrast(1.15) saturate(1.2) sepia(0.15) hue-rotate(-10deg)" },
  { id: "netflix", name: "نتفليكس", css: "contrast(1.2) saturate(0.85) brightness(0.9) hue-rotate(190deg)" },
  { id: "teal-orange", name: "تيل وبرتقالي", css: "contrast(1.1) saturate(1.4) hue-rotate(-15deg)" },
  { id: "dark-cinema", name: "سينما داكنة", css: "contrast(1.3) brightness(0.75) saturate(0.7)" },
  { id: "vintage", name: "فينتاج", css: "sepia(0.5) contrast(1.05) brightness(1.05) saturate(0.8)" },
  { id: "kodak", name: "كوداك", css: "sepia(0.25) saturate(1.3) contrast(1.1) brightness(1.05)" },
  { id: "bw", name: "أبيض وأسود", css: "grayscale(1) contrast(1.2)" },
  { id: "golden", name: "الساعة الذهبية", css: "sepia(0.35) saturate(1.4) hue-rotate(-20deg) brightness(1.1)" },
  { id: "cyberpunk", name: "سايبربانك", css: "contrast(1.4) saturate(1.6) hue-rotate(280deg)" },
];

const RESOLUTIONS: Record<string, { w: number; h: number; label: string }> = {
  "4k":   { w: 3840, h: 2160, label: "4K" },
  "1080": { w: 1920, h: 1080, label: "FHD" },
  "720":  { w: 1280, h: 720,  label: "HD" },
};

const FPS_OPTIONS = [24, 30, 60];
const BITRATE_OPTIONS = [
  { id: "low",    label: "منخفض",  value:  6_000_000 },
  { id: "med",    label: "متوسط",   value: 12_000_000 },
  { id: "high",   label: "عالي",    value: 24_000_000 },
  { id: "cinema", label: "سينمائي", value: 50_000_000 },
];
const RATIOS: { id: Ratio; label: string }[] = [
  { id: "16:9", label: "16:9" },
  { id: "9:16", label: "9:16" },
  { id: "4:3",  label: "4:3" },
  { id: "1:1",  label: "1:1" },
];
const TIMER_OPTIONS = [0, 3, 10];

type Capture = {
  id: string;
  type: "photo" | "video";
  url: string;
  blob: Blob;
  filter: string;
  createdAt: number;
};

function CameraPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [mode, setMode] = useState<Mode>("photo");
  const [facing, setFacing] = useState<Facing>("environment");
  const [filterId, setFilterId] = useState("none");
  const [flash, setFlash] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Capture | null>(null);
  const [flashOverlay, setFlashOverlay] = useState(false);

  // Pro settings
  const [showSettings, setShowSettings] = useState(false);
  const [resKey, setResKey] = useState<keyof typeof RESOLUTIONS>("1080");
  const [fps, setFps] = useState(30);
  const [bitrate, setBitrate] = useState(BITRATE_OPTIONS[2].value);
  const [ratio, setRatio] = useState<Ratio>("16:9");
  const [grid, setGrid] = useState(true);
  const [mirror, setMirror] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [timerSec, setTimerSec] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [exposure, setExposure] = useState(0);
  const [zoomRange, setZoomRange] = useState<{ min: number; max: number; step: number } | null>(null);
  const [expRange, setExpRange] = useState<{ min: number; max: number; step: number } | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);

  const filter = FILTERS.find((f) => f.id === filterId) ?? FILTERS[0];

  const startStream = useCallback(async () => {
    try {
      setError(null);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      const res = RESOLUTIONS[resKey];
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width:  { ideal: res.w },
          height: { ideal: res.h },
          frameRate: { ideal: fps },
        },
        audio: mode === "video" && micOn,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      // Inspect track capabilities for zoom/torch/exposure
      const track = stream.getVideoTracks()[0];
      const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & {
        zoom?: { min: number; max: number; step: number };
        torch?: boolean;
        exposureCompensation?: { min: number; max: number; step: number };
      };
      setZoomRange(caps.zoom ? { min: caps.zoom.min, max: caps.zoom.max, step: caps.zoom.step || 0.1 } : null);
      setExpRange(caps.exposureCompensation ? { min: caps.exposureCompensation.min, max: caps.exposureCompensation.max, step: caps.exposureCompensation.step || 0.33 } : null);
      setTorchSupported(!!caps.torch);
      setZoom(1);
      setExposure(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر الوصول إلى الكاميرا");
    }
  }, [facing, mode, resKey, fps, micOn]);

  useEffect(() => {
    startStream();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (timerRef.current) clearInterval(timerRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [startStream]);

  // Apply zoom / exposure / torch via constraints
  useEffect(() => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const adv: MediaTrackConstraintSet[] = [];
    if (zoomRange) adv.push({ zoom } as MediaTrackConstraintSet);
    if (expRange) adv.push({ exposureCompensation: exposure } as MediaTrackConstraintSet);
    if (torchSupported) adv.push({ torch: flash } as MediaTrackConstraintSet);
    if (adv.length) track.applyConstraints({ advanced: adv }).catch(() => {});
  }, [zoom, exposure, flash, zoomRange, expRange, torchSupported]);

  const doCapture = useCallback(() => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    setFlashOverlay(true);
    setTimeout(() => setFlashOverlay(false), 150);

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.filter = filter.css;
    if (facing === "user" && mirror) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const cap: Capture = {
        id: crypto.randomUUID(), type: "photo", url: URL.createObjectURL(blob),
        blob, filter: filter.name, createdAt: Date.now(),
      };
      setCaptures((c) => [cap, ...c]);
    }, "image/jpeg", 0.95);
  }, [filter, facing, mirror]);

  const takePhoto = useCallback(() => {
    if (timerSec <= 0) { doCapture(); return; }
    setCountdown(timerSec);
    countdownRef.current = setInterval(() => {
      setCountdown((n) => {
        if (n <= 1) {
          if (countdownRef.current) clearInterval(countdownRef.current);
          doCapture();
          return 0;
        }
        return n - 1;
      });
    }, 1000);
  }, [timerSec, doCapture]);

  const startRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) return;
    const mimeOptions = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
    const mimeType = mimeOptions.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
    try {
      const rec = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: bitrate,
        audioBitsPerSecond: 192_000,
      });
      chunksRef.current = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType || "video/webm" });
        const cap: Capture = {
          id: crypto.randomUUID(), type: "video", url: URL.createObjectURL(blob),
          blob, filter: filter.name, createdAt: Date.now(),
        };
        setCaptures((c) => [cap, ...c]);
      };
      rec.start(1000);
      recorderRef.current = rec;
      setRecording(true);
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر بدء التسجيل");
    }
  }, [filter, bitrate]);

  const stopRecording = useCallback(() => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  const onShutter = () => {
    if (mode === "photo") takePhoto();
    else if (recording) stopRecording();
    else startRecording();
  };

  const flipCamera = () => setFacing((f) => (f === "user" ? "environment" : "user"));

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, "0");
    const ss = (s % 60).toString().padStart(2, "0");
    return `${m}:${ss}`;
  };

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

  const ratioStyle = useMemo<React.CSSProperties>(() => {
    const map: Record<Ratio, string> = { "16:9": "16/9", "9:16": "9/16", "4:3": "4/3", "1:1": "1/1" };
    return { aspectRatio: map[ratio] };
  }, [ratio]);

  return (
    <div className="fixed inset-0 flex flex-col bg-black text-white" dir="rtl">
      {/* Top bar */}
      <div className="z-20 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/80 to-transparent">
        <Link to="/" className="grid h-9 w-9 place-items-center rounded-full bg-black/60 backdrop-blur" aria-label="إغلاق">
          <X className="h-5 w-5" />
        </Link>
        <div className="flex items-center gap-2 text-xs font-bold">
          <button onClick={() => setFlash((f) => !f)} className="grid h-9 w-9 place-items-center rounded-full bg-black/60 backdrop-blur" aria-label="فلاش">
            {flash ? <Zap className="h-4 w-4 text-primary" /> : <ZapOff className="h-4 w-4" />}
          </button>
          <button onClick={() => setGrid((g) => !g)} className={`grid h-9 w-9 place-items-center rounded-full backdrop-blur ${grid ? "bg-primary text-primary-foreground" : "bg-black/60"}`} aria-label="شبكة">
            <Grid3x3 className="h-4 w-4" />
          </button>
          <button onClick={() => setTimerSec((t) => TIMER_OPTIONS[(TIMER_OPTIONS.indexOf(t) + 1) % TIMER_OPTIONS.length])} className={`grid h-9 min-w-9 place-items-center rounded-full px-2 backdrop-blur ${timerSec > 0 ? "bg-primary text-primary-foreground" : "bg-black/60"}`} aria-label="مؤقت">
            <Timer className="h-4 w-4" />
            {timerSec > 0 && <span className="mr-1 text-[10px]">{timerSec}</span>}
          </button>
          <span className="rounded-full bg-black/60 px-2.5 py-1.5 backdrop-blur">{RESOLUTIONS[resKey].label}</span>
          <span className="rounded-full bg-black/60 px-2.5 py-1.5 backdrop-blur">{fps}FPS</span>
          <button onClick={() => setShowSettings(true)} className="grid h-9 w-9 place-items-center rounded-full bg-black/60 backdrop-blur" aria-label="إعدادات">
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Recording timer */}
      {recording && (
        <div className="absolute left-1/2 top-16 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-destructive/90 px-4 py-1.5 backdrop-blur">
          <Circle className="h-2.5 w-2.5 animate-pulse fill-current" />
          <span className="text-sm font-bold tabular-nums" dir="ltr">{formatTime(elapsed)}</span>
        </div>
      )}

      {/* Preview */}
      <div className="relative flex-1 overflow-hidden bg-black flex items-center justify-center">
        <div className="relative w-full max-h-full overflow-hidden bg-black" style={ratioStyle}>
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="absolute inset-0 h-full w-full object-cover"
            style={{
              filter: filter.css,
              transform: facing === "user" && mirror ? "scaleX(-1)" : undefined,
            }}
          />
          {/* Grid overlay */}
          {grid && (
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
            </div>
          )}
          {/* Countdown */}
          {countdown > 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="text-9xl font-black text-white drop-shadow-2xl tabular-nums">{countdown}</span>
            </div>
          )}
          {flashOverlay && <div className="pointer-events-none absolute inset-0 bg-white animate-[fadeOut_0.15s_ease-out_forwards]" />}
        </div>

        {/* Side sliders */}
        {zoomRange && (
          <div className="absolute right-3 top-1/2 z-10 flex h-48 -translate-y-1/2 flex-col items-center gap-2 rounded-full bg-black/50 px-2 py-3 backdrop-blur">
            <ZoomIn className="h-4 w-4 text-white/80" />
            <input
              type="range"
              min={zoomRange.min} max={zoomRange.max} step={zoomRange.step}
              value={zoom} onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="h-full w-1 accent-primary"
              style={{ writingMode: "vertical-lr" as never, direction: "rtl" }}
              aria-label="تكبير"
            />
            <span className="text-[10px] font-bold text-white/80 tabular-nums" dir="ltr">{zoom.toFixed(1)}x</span>
          </div>
        )}
        {expRange && (
          <div className="absolute left-3 top-1/2 z-10 flex h-48 -translate-y-1/2 flex-col items-center gap-2 rounded-full bg-black/50 px-2 py-3 backdrop-blur">
            <Sun className="h-4 w-4 text-white/80" />
            <input
              type="range"
              min={expRange.min} max={expRange.max} step={expRange.step}
              value={exposure} onChange={(e) => setExposure(parseFloat(e.target.value))}
              className="h-full w-1 accent-primary"
              style={{ writingMode: "vertical-lr" as never, direction: "rtl" }}
              aria-label="تعريض"
            />
            <span className="text-[10px] font-bold text-white/80 tabular-nums" dir="ltr">{exposure > 0 ? `+${exposure.toFixed(1)}` : exposure.toFixed(1)}</span>
          </div>
        )}

        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80 p-6 text-center">
            <div className="max-w-sm space-y-3">
              <p className="text-lg font-bold text-destructive">تعذر الوصول إلى الكاميرا</p>
              <p className="text-sm text-white/70">{error}</p>
              <p className="text-xs text-white/50">يجب السماح بالوصول إلى الكاميرا والميكروفون من إعدادات المتصفح.</p>
              <button onClick={startStream} className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">
                إعادة المحاولة
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Filters strip */}
      <div className="z-20 overflow-x-auto bg-gradient-to-t from-black via-black/80 to-transparent px-3 pt-3 pb-2 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }}>
        <div className="flex gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilterId(f.id)}
              className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                filterId === f.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-white/20 bg-black/40 text-white/80 backdrop-blur"
              }`}
            >
              {f.name}
            </button>
          ))}
        </div>
      </div>

      {/* Mode tabs */}
      <div className="z-20 flex justify-center gap-6 bg-black py-2 text-[11px] font-bold tracking-widest">
        {(["photo", "video"] as Mode[]).map((m) => (
          <button
            key={m}
            onClick={() => !recording && setMode(m)}
            className={`uppercase transition ${mode === m ? "text-primary" : "text-white/50"}`}
          >
            {m === "photo" ? "صورة" : "فيديو"}
          </button>
        ))}
      </div>

      {/* Bottom controls */}
      <div className="z-20 flex items-center justify-between bg-black px-6 pb-8 pt-3">
        <button
          onClick={() => captures[0] && setPreview(captures[0])}
          className="grid h-12 w-12 place-items-center overflow-hidden rounded-xl border border-white/30 bg-black"
          aria-label="المعرض"
        >
          {captures[0] ? (
            captures[0].type === "photo" ? (
              <img src={captures[0].url} alt="" className="h-full w-full object-cover" />
            ) : (
              <video src={captures[0].url} className="h-full w-full object-cover" muted />
            )
          ) : (
            <ImageIcon className="h-5 w-5 text-white/40" />
          )}
        </button>

        <button
          onClick={onShutter}
          className="grid h-20 w-20 place-items-center rounded-full border-4 border-white transition active:scale-95"
          aria-label={mode === "video" ? (recording ? "إيقاف التسجيل" : "بدء التسجيل") : "التقاط"}
        >
          {mode === "video" ? (
            recording ? (
              <Square className="h-7 w-7 rounded-sm fill-destructive text-destructive" />
            ) : (
              <div className="h-14 w-14 rounded-full bg-destructive" />
            )
          ) : (
            <div className="h-16 w-16 rounded-full bg-white" />
          )}
        </button>

        <button onClick={flipCamera} className="grid h-12 w-12 place-items-center rounded-full border border-white/30 bg-black/50 backdrop-blur" aria-label="قلب الكاميرا">
          <SwitchCamera className="h-5 w-5" />
        </button>
      </div>

      {/* Settings sheet */}
      {showSettings && (
        <SettingsSheet
          onClose={() => setShowSettings(false)}
          resKey={resKey} setResKey={setResKey}
          fps={fps} setFps={setFps}
          bitrate={bitrate} setBitrate={setBitrate}
          ratio={ratio} setRatio={setRatio}
          mirror={mirror} setMirror={setMirror}
          micOn={micOn} setMicOn={setMicOn}
          timerSec={timerSec} setTimerSec={setTimerSec}
        />
      )}

      {/* Gallery overlay */}
      {preview && (
        <GalleryViewer
          captures={captures} current={preview}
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

function SettingsSheet(props: {
  onClose: () => void;
  resKey: keyof typeof RESOLUTIONS; setResKey: (v: keyof typeof RESOLUTIONS) => void;
  fps: number; setFps: (v: number) => void;
  bitrate: number; setBitrate: (v: number) => void;
  ratio: Ratio; setRatio: (v: Ratio) => void;
  mirror: boolean; setMirror: (v: boolean) => void;
  micOn: boolean; setMicOn: (v: boolean) => void;
  timerSec: number; setTimerSec: (v: number) => void;
}) {
  const {
    onClose, resKey, setResKey, fps, setFps, bitrate, setBitrate,
    ratio, setRatio, mirror, setMirror, micOn, setMicOn, timerSec, setTimerSec,
  } = props;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="max-h-[85vh] overflow-y-auto rounded-t-3xl border-t border-white/10 bg-zinc-950 p-5 text-white"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Sparkles className="h-5 w-5 text-primary" />
            الإعدادات الاحترافية
          </h2>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white/10" aria-label="إغلاق">
            <X className="h-5 w-5" />
          </button>
        </div>

        <Section title="دقة التصوير">
          <Chips>
            {(Object.keys(RESOLUTIONS) as Array<keyof typeof RESOLUTIONS>).map((k) => (
              <Chip key={k} active={resKey === k} onClick={() => setResKey(k)}>
                {RESOLUTIONS[k].label} · {RESOLUTIONS[k].w}×{RESOLUTIONS[k].h}
              </Chip>
            ))}
          </Chips>
        </Section>

        <Section title="معدل الإطارات (FPS)">
          <Chips>
            {FPS_OPTIONS.map((v) => (
              <Chip key={v} active={fps === v} onClick={() => setFps(v)}>{v} FPS</Chip>
            ))}
          </Chips>
        </Section>

        <Section title="جودة الفيديو (Bitrate)">
          <Chips>
            {BITRATE_OPTIONS.map((b) => (
              <Chip key={b.id} active={bitrate === b.value} onClick={() => setBitrate(b.value)}>
                {b.label} · {(b.value / 1_000_000).toFixed(0)} Mbps
              </Chip>
            ))}
          </Chips>
        </Section>

        <Section title="نسبة الإطار">
          <Chips>
            {RATIOS.map((r) => (
              <Chip key={r.id} active={ratio === r.id} onClick={() => setRatio(r.id)}>
                <Maximize2 className="h-3.5 w-3.5" /> {r.label}
              </Chip>
            ))}
          </Chips>
        </Section>

        <Section title="مؤقت التصوير">
          <Chips>
            {TIMER_OPTIONS.map((t) => (
              <Chip key={t} active={timerSec === t} onClick={() => setTimerSec(t)}>
                {t === 0 ? "إيقاف" : `${t} ثانية`}
              </Chip>
            ))}
          </Chips>
        </Section>

        <Section title="خيارات إضافية">
          <div className="space-y-2">
            <Toggle label="الميكروفون أثناء الفيديو" icon={micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />} value={micOn} onChange={setMicOn} />
            <Toggle label="عكس الكاميرا الأمامية (Mirror)" icon={<SwitchCamera className="h-4 w-4" />} value={mirror} onChange={setMirror} />
          </div>
        </Section>

        <p className="mt-4 text-center text-[11px] text-white/40">
          قد لا تتوفر بعض الخيارات حسب الجهاز والمتصفح. يُطبَّق التغيير فوراً.
        </p>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <h3 className="mb-2 text-xs font-bold text-white/60">{title}</h3>
      {children}
    </div>
  );
}
function Chips({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>;
}
function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
        active ? "border-primary bg-primary text-primary-foreground" : "border-white/15 bg-white/5 text-white/80"
      }`}
    >
      {children}
    </button>
  );
}
function Toggle({ label, icon, value, onChange }: { label: string; icon: React.ReactNode; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2.5"
    >
      <span className="flex items-center gap-2 text-sm">{icon}{label}</span>
      <span className={`relative h-6 w-11 rounded-full transition ${value ? "bg-primary" : "bg-white/20"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${value ? "right-0.5" : "right-[22px]"}`} />
      </span>
    </button>
  );
}

function GalleryViewer({
  captures, current, onClose, onSelect, onDelete, onDownload,
}: {
  captures: Capture[];
  current: Capture;
  onClose: () => void;
  onSelect: (c: Capture) => void;
  onDelete: (id: string) => void;
  onDownload: (c: Capture) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black" dir="rtl">
      <div className="flex items-center justify-between p-4">
        <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-white/10" aria-label="إغلاق">
          <X className="h-5 w-5" />
        </button>
        <span className="text-xs text-white/60">{current.filter}</span>
        <div className="flex gap-2">
          <button onClick={() => onDownload(current)} className="grid h-10 w-10 place-items-center rounded-full bg-white/10" aria-label="تنزيل">
            <Download className="h-5 w-5" />
          </button>
          <button onClick={() => onDelete(current.id)} className="grid h-10 w-10 place-items-center rounded-full bg-destructive/80" aria-label="حذف">
            <Trash2 className="h-5 w-5" />
          </button>
        </div>
      </div>
      <div className="flex-1 flex items-center justify-center p-4">
        {current.type === "photo" ? (
          <img src={current.url} alt="" className="max-h-full max-w-full object-contain" />
        ) : (
          <video src={current.url} controls autoPlay className="max-h-full max-w-full" />
        )}
      </div>
      <div className="flex gap-2 overflow-x-auto p-3 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }}>
        {captures.map((c) => (
          <button
            key={c.id}
            onClick={() => onSelect(c)}
            className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition ${
              c.id === current.id ? "border-primary" : "border-transparent"
            }`}
          >
            {c.type === "photo" ? (
              <img src={c.url} alt="" className="h-full w-full object-cover" />
            ) : (
              <>
                <video src={c.url} muted className="h-full w-full object-cover" />
                <Video className="absolute right-1 top-1 h-3 w-3" />
              </>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
