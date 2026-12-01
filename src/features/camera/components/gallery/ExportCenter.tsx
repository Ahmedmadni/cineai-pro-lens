import { saveMedia } from "@/features/platform/native";
import { videoFormat } from "../../engine/video/videoFormat";
import { exportFile, safeExportName } from "../../engine/export/exportFile";
// Wave C3 — Export center.
// Format / quality / resolution / watermark / filename template, plus a live
// background queue view (pause, resume, cancel, retry) backed by CaptureQueue.
import { useState } from "react";
import { X, Play, Pause, RotateCcw, Trash2, Upload } from "lucide-react";
import type { Capture } from "../../types";
import { useCaptureQueue } from "../../engine/export/useCaptureQueue";
import { encodeCanvas, formatFilename, type ImageFormat } from "../../engine/export/encoders";

type Props = { capture: Capture; onClose: () => void };

const FORMATS: ImageFormat[] = ["jpeg", "png", "webp", "avif"];
const WIDTHS = [0, 1080, 1920, 2560, 3840];

async function loadBitmap(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function stamp(canvas: HTMLCanvasElement, text: string) {
  const ctx = canvas.getContext("2d")!;
  const size = Math.max(14, Math.round(canvas.width * 0.025));
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = size * 0.5;
  ctx.textBaseline = "bottom";
  ctx.fillText(text, size * 0.8, canvas.height - size * 0.8);
}

export function ExportCenter({ capture, onClose }: Props) {
  const queue = useCaptureQueue();
  const [format, setFormat] = useState<ImageFormat>("jpeg");
  const [quality, setQuality] = useState(0.92);
  const [maxWidth, setMaxWidth] = useState(0);
  const [watermark, setWatermark] = useState("");
  const [template, setTemplate] = useState("cineai-{mode}-{id}");
  const [paused, setPaused] = useState(false);

  const isPhoto = capture.type === "photo";

  const start = () => {
    const name = safeExportName(formatFilename(template, {
      mode: capture.mode,
      id: capture.id.slice(0, 8),
      date: new Date(capture.createdAt).toISOString().slice(0, 10),
      filter: capture.filter,
    }));

    queue.enqueue({
      kind: "export",
      priority: 8,
      maxAttempts: 2,
      label: `${name}.${isPhoto ? (format === "jpeg" ? "jpg" : format) : videoFormat(capture.blob.type).extension}`,
      run: async (report, signal, beginCommit) => {
        const check = () => { if (signal.aborted) throw new Error("cancelled"); };
        check();
        report(0.1);
        let blob: Blob;
        if (isPhoto) {
          const sourceUrl = URL.createObjectURL(capture.blob);
          let img: HTMLImageElement;
          try { img = await loadBitmap(sourceUrl); } finally { URL.revokeObjectURL(sourceUrl); }
          check();
          report(0.4);
          const c = document.createElement("canvas");
          const scale = maxWidth && img.width > maxWidth ? maxWidth / img.width : 1;
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          try {
            const ctx = c.getContext("2d");
            if (!ctx) throw new Error("تعذر تجهيز الصورة");
            ctx.drawImage(img, 0, 0, c.width, c.height);
            if (watermark.trim()) stamp(c, watermark.trim());
            blob = await encodeCanvas(c, { format, quality });
          } finally { c.width = c.height = 1; }
        } else {

          blob = capture.blob;
        }
        report(0.85);
        check();
        const { extension, mime } = exportFile(blob.type, isPhoto);
        if (!blob.size) throw new Error("ملف فارغ");
        beginCommit();
        const result = await saveMedia({ blob, fileName: `${name}.${extension}`, mimeType: mime });
        if (!result.ok) throw new Error(result.error || "تعذر تصدير الملف");
        report(1);
      },
    });
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col justify-end bg-black/60" dir="rtl" onClick={onClose}>
      <div
        className="max-h-[85vh] overflow-y-auto rounded-t-3xl bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">مركز التصدير</h2>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white/10" aria-label="إغلاق">
            <X className="h-4 w-4 text-white" />
          </button>
        </div>

        {isPhoto && (
          <>
            <p className="mb-1.5 text-[11px] font-bold text-white/60">الصيغة</p>
            <div className="mb-3 flex gap-1.5">
              {FORMATS.map((f) => (
                <button
                  key={f}
                  onClick={() => setFormat(f)}
                  aria-pressed={format === f}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold uppercase transition ${
                    format === f ? "bg-primary text-primary-foreground" : "bg-white/10 text-white/70"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <p className="mb-1.5 text-[11px] font-bold text-white/60">الجودة · {Math.round(quality * 100)}%</p>
            <input
              type="range" min={0.4} max={1} step={0.02} value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="mb-3 w-full accent-primary"
            />

            <p className="mb-1.5 text-[11px] font-bold text-white/60">أقصى عرض</p>
            <div className="mb-3 flex gap-1.5">
              {WIDTHS.map((w) => (
                <button
                  key={w}
                  onClick={() => setMaxWidth(w)}
                  aria-pressed={maxWidth === w}
                  className={`flex-1 rounded-xl py-2 text-[11px] font-bold transition ${
                    maxWidth === w ? "bg-primary text-primary-foreground" : "bg-white/10 text-white/70"
                  }`}
                >
                  {w === 0 ? "الأصلي" : w}
                </button>
              ))}
            </div>

            <p className="mb-1.5 text-[11px] font-bold text-white/60">العلامة المائية</p>
            <input
              value={watermark}
              onChange={(e) => setWatermark(e.target.value)}
              placeholder="نص اختياري"
              className="mb-3 h-9 w-full rounded-xl bg-white/10 px-3 text-xs text-white placeholder:text-white/40 outline-none focus:ring-2 focus:ring-primary/60"
            />
          </>
        )}

        <p className="mb-1.5 text-[11px] font-bold text-white/60">قالب الاسم · {"{mode} {id} {date} {filter}"}</p>
        <input
          value={template}
          onChange={(e) => setTemplate(e.target.value)}
          className="mb-3 h-9 w-full rounded-xl bg-white/10 px-3 text-xs text-white outline-none focus:ring-2 focus:ring-primary/60"
        />

        <button
          onClick={start}
          className="mb-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground"
        >
          <Upload className="h-4 w-4" /> بدء التصدير
        </button>

        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-bold text-white/60">قائمة المهام ({queue.jobs.length})</span>
          <button
            onClick={() => {
              if (paused) queue.resume();
              else queue.pause();
              setPaused((p) => !p);
            }}
            className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-white"
          >
            {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            {paused ? "استئناف" : "إيقاف مؤقت"}
          </button>
        </div>

        <div className="space-y-1.5">
          {queue.jobs.length === 0 && <p className="py-4 text-center text-[11px] text-white/40">لا توجد مهام</p>}
          {queue.jobs.map((j) => (
            <div key={j.id} className="rounded-xl bg-white/5 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] text-white/90">{j.label}</span>
                <div className="flex shrink-0 gap-1">
                  {j.status === "error" && (
                    <button onClick={() => queue.retry(j.id)} className="grid h-7 w-7 place-items-center rounded-full bg-white/10" aria-label="إعادة">
                      <RotateCcw className="h-3.5 w-3.5 text-white" />
                    </button>
                  )}
                  <button disabled={j.committing} onClick={() => (j.status === "running" || j.status === "pending" ? queue.cancel(j.id) : queue.remove(j.id))} className="grid h-7 w-7 place-items-center rounded-full bg-white/10 disabled:opacity-40" aria-label={j.committing ? "جارٍ الحفظ؛ لا يمكن الإلغاء الآن" : "حذف أو إلغاء"}>
                    <Trash2 className="h-3.5 w-3.5 text-white" />
                  </button>
                </div>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full transition-all ${j.status === "error" ? "bg-destructive" : "bg-primary"}`}
                  style={{ width: `${Math.round(j.progress * 100)}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] text-white/40">
                {j.committing ? "جارٍ الحفظ النهائي" : j.status} {j.error ? `· ${j.error}` : ""}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
