import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, useCallback } from "react";
import {
  Camera as CameraIcon, Video, Image as ImageIcon, X, Download,
  SwitchCamera, Zap, ZapOff, Settings, Circle, Square, Trash2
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

const FILTERS = [
  { id: "none", name: "Original", css: "none" },
  { id: "hollywood", name: "Hollywood", css: "contrast(1.15) saturate(1.2) sepia(0.15) hue-rotate(-10deg)" },
  { id: "netflix", name: "Netflix", css: "contrast(1.2) saturate(0.85) brightness(0.9) hue-rotate(190deg)" },
  { id: "teal-orange", name: "Teal & Orange", css: "contrast(1.1) saturate(1.4) hue-rotate(-15deg)" },
  { id: "dark-cinema", name: "Dark Cinema", css: "contrast(1.3) brightness(0.75) saturate(0.7)" },
  { id: "vintage", name: "Vintage", css: "sepia(0.5) contrast(1.05) brightness(1.05) saturate(0.8)" },
  { id: "kodak", name: "Kodak", css: "sepia(0.25) saturate(1.3) contrast(1.1) brightness(1.05)" },
  { id: "bw", name: "Black & White", css: "grayscale(1) contrast(1.2)" },
  { id: "golden", name: "Golden Hour", css: "sepia(0.35) saturate(1.4) hue-rotate(-20deg) brightness(1.1)" },
  { id: "cyberpunk", name: "Cyberpunk", css: "contrast(1.4) saturate(1.6) hue-rotate(280deg)" },
];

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

  const filter = FILTERS.find((f) => f.id === filterId) ?? FILTERS[0];

  const startStream = useCallback(async (facingMode: Facing) => {
    try {
      setError(null);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: mode === "video",
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "تعذر الوصول إلى الكاميرا";
      setError(msg);
    }
  }, [mode]);

  useEffect(() => {
    startStream(facing);
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (timerRef.current) clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facing, mode]);

  const takePhoto = useCallback(async () => {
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
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const cap: Capture = {
        id: crypto.randomUUID(),
        type: "photo",
        url: URL.createObjectURL(blob),
        blob,
        filter: filter.name,
        createdAt: Date.now(),
      };
      setCaptures((c) => [cap, ...c]);
    }, "image/jpeg", 0.95);
  }, [filter]);

  const startRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) return;
    const mimeOptions = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"];
    const mimeType = mimeOptions.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
    try {
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType || "video/webm" });
        const cap: Capture = {
          id: crypto.randomUUID(),
          type: "video",
          url: URL.createObjectURL(blob),
          blob,
          filter: filter.name,
          createdAt: Date.now(),
        };
        setCaptures((c) => [cap, ...c]);
      };
      rec.start();
      recorderRef.current = rec;
      setRecording(true);
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر بدء التسجيل");
    }
  }, [filter]);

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

  return (
    <div className="fixed inset-0 flex flex-col bg-black text-white" dir="ltr">
      {/* Top bar */}
      <div className="z-20 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/80 to-transparent">
        <Link to="/" className="grid h-9 w-9 place-items-center rounded-full bg-black/60 backdrop-blur">
          <X className="h-5 w-5" />
        </Link>
        <div className="flex items-center gap-3 text-xs font-bold">
          <button onClick={() => setFlash((f) => !f)} className="grid h-9 w-9 place-items-center rounded-full bg-black/60 backdrop-blur">
            {flash ? <Zap className="h-4 w-4 text-primary" /> : <ZapOff className="h-4 w-4" />}
          </button>
          <span className="rounded-full bg-black/60 px-3 py-1.5 backdrop-blur">4K</span>
          <span className="rounded-full bg-black/60 px-3 py-1.5 backdrop-blur">60FPS</span>
          <button className="grid h-9 w-9 place-items-center rounded-full bg-black/60 backdrop-blur">
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Recording timer */}
      {recording && (
        <div className="absolute left-1/2 top-16 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-destructive/90 px-4 py-1.5 backdrop-blur">
          <Circle className="h-2.5 w-2.5 animate-pulse fill-current" />
          <span className="text-sm font-bold tabular-nums">{formatTime(elapsed)}</span>
        </div>
      )}

      {/* Preview */}
      <div className="relative flex-1 overflow-hidden bg-black">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="absolute inset-0 h-full w-full object-cover"
          style={{ filter: filter.css, transform: facing === "user" ? "scaleX(-1)" : undefined }}
        />
        {flashOverlay && <div className="pointer-events-none absolute inset-0 bg-white animate-[fadeOut_0.15s_ease-out_forwards]" />}

        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80 p-6 text-center">
            <div className="max-w-sm space-y-3">
              <p className="text-lg font-bold text-destructive">تعذر الوصول إلى الكاميرا</p>
              <p className="text-sm text-white/70">{error}</p>
              <p className="text-xs text-white/50">يجب السماح بالوصول إلى الكاميرا والميكروفون من إعدادات المتصفح.</p>
              <button onClick={() => startStream(facing)} className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">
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
            {m === "photo" ? "PHOTO" : "VIDEO"}
          </button>
        ))}
      </div>

      {/* Bottom controls */}
      <div className="z-20 flex items-center justify-between bg-black px-6 pb-8 pt-3">
        <button
          onClick={() => captures[0] && setPreview(captures[0])}
          className="grid h-12 w-12 place-items-center overflow-hidden rounded-xl border border-white/30 bg-black"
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

        <button onClick={flipCamera} className="grid h-12 w-12 place-items-center rounded-full border border-white/30 bg-black/50 backdrop-blur">
          <SwitchCamera className="h-5 w-5" />
        </button>
      </div>

      {/* Gallery overlay */}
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
    <div className="fixed inset-0 z-50 flex flex-col bg-black" dir="ltr">
      <div className="flex items-center justify-between p-4">
        <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-white/10">
          <X className="h-5 w-5" />
        </button>
        <span className="text-xs text-white/60">{current.filter}</span>
        <div className="flex gap-2">
          <button onClick={() => onDownload(current)} className="grid h-10 w-10 place-items-center rounded-full bg-white/10">
            <Download className="h-5 w-5" />
          </button>
          <button onClick={() => onDelete(current.id)} className="grid h-10 w-10 place-items-center rounded-full bg-destructive/80">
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
