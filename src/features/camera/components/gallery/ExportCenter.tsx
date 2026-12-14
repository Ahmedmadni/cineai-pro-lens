// Wave C3 — Export center.
// Format / quality / resolution / watermark / filename template, plus a live
// background queue view (pause, resume, cancel, retry) backed by CaptureQueue.
import { useState } from "react";
import { createExportJobs } from "../../engine/export/exportJobs";
import { X, Play, Pause, RotateCcw, Trash2, Upload } from "lucide-react";
import type { Capture } from "../../types";
import { useCaptureQueue } from "../../engine/export/useCaptureQueue";
import type { ImageFormat } from "../../engine/export/encoders";

type Props = { onClose: () => void } & ({ capture: Capture; captures?: never } | { captures: Capture[]; capture?: never });

const FORMATS: ImageFormat[] = ["jpeg", "png", "webp", "avif"];
const WIDTHS = [0, 1080, 1920, 2560, 3840];

export function ExportCenter(props: Props) {
  const { onClose } = props;
  const targets = props.captures ?? (props.capture ? [props.capture] : []);
  const queue = useCaptureQueue();
  const [format, setFormat] = useState<ImageFormat>("jpeg");
  const [quality, setQuality] = useState(0.92);
  const [maxWidth, setMaxWidth] = useState(0);
  const [watermark, setWatermark] = useState("");
  const [template, setTemplate] = useState("cineai-{mode}-{id}");
  const [batchId, setBatchId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hasPhotos = targets.some(capture => capture.type === "photo");
  const hasVideos = targets.some(capture => capture.type === "video");
  const jobs = batchId ? queue.jobs.filter(job => job.batchId === batchId) : queue.jobs;
  const cancellable = jobs.some(job => !job.committing && ["pending", "running", "paused"].includes(job.status));
  const start = () => {
    if (batchId || !targets.length) return;
    try {
      const id = crypto.randomUUID();
      const inputs = createExportJobs(targets, { format, quality, maxWidth, watermark, template }, id);
      queue.enqueueMany(inputs);
      setBatchId(id);
      setError(null);
    } catch (error) { setError(error instanceof Error ? error.message : "تعذر بدء التصدير"); }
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

        <p className="mb-3 text-xs text-white/60">{targets.length} لقطة · تتم معالجة الملفات بالتتابع.</p>
        {hasVideos && <p className="mb-3 text-xs text-white/60">الفيديو يُصدّر بصيغته الأصلية؛ إعدادات الصور لا تُطبّق عليه.</p>}
        <p className="mb-3 text-[11px] text-white/50">في المتصفح، راجع التنزيلات واسمح بتنزيل عدة ملفات عند طلب الإذن. اكتمال الطلب هنا لا يؤكد اكتمال التنزيل على القرص.</p>
        {error && <p role="alert" className="mb-3 text-xs text-destructive">{error}</p>}
        {hasPhotos && (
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
          disabled={!!batchId || !targets.length}
          className="mb-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground disabled:opacity-40"
        >
          <Upload className="h-4 w-4" /> {batchId ? "أضيفت اللقطات إلى الطابور" : `بدء تصدير ${targets.length} لقطة`}
        </button>

        {batchId && <div className="mb-3 space-y-2">
          <p role="status" className="text-xs text-white/70">طلبات مكتملة: {jobs.filter(job => job.status === "done").length} · فشل: {jobs.filter(job => job.status === "error").length} · ملغى: {jobs.filter(job => job.status === "cancelled").length}</p>
          <button type="button" disabled={!cancellable} onClick={() => queue.cancelBatch(batchId)}
            className="rounded-xl bg-white/10 px-3 py-2 text-xs text-white disabled:opacity-40">إلغاء المتبقي من الدفعة</button>
          <p className="text-[11px] text-white/50">يمكنك إغلاق اللوحة ومتابعة التصدير ما دام التطبيق مفتوحًا. إلغاء المتبقي لا يوقف ملفًا بدأ حفظه النهائي.</p>
        </div>}
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-bold text-white/60">قائمة المهام ({jobs.length})</span>
          <button
            onClick={() => {
              if (queue.paused) queue.resume();
              else queue.pause();
            }}
            className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-white"
          >
            {queue.paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            {queue.paused ? "استئناف الطابور" : "إيقاف الطابور مؤقتًا"}
          </button>
        </div>

        <div className="space-y-1.5">
          {jobs.length === 0 && <p className="py-4 text-center text-[11px] text-white/40">لا توجد مهام</p>}
          {jobs.map((j) => (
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
              <div role="progressbar" aria-label={j.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(j.progress * 100)} className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full transition-all ${j.status === "error" ? "bg-destructive" : "bg-primary"}`}
                  style={{ width: `${Math.round(j.progress * 100)}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] text-white/40">
                {j.committing ? "جارٍ الحفظ النهائي" : ({ pending: "بانتظار الدور", running: "جارٍ التجهيز", done: "اكتمل طلب التصدير", error: "تعذر التصدير", cancelled: "ملغى", paused: "متوقف مؤقتًا" }[j.status])} {j.error ? `· ${j.error}` : ""}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

