// Wave C3 — Export center.
// Format / quality / resolution / watermark / filename template, plus a live
// background queue view (pause, resume, cancel, retry) backed by CaptureQueue.
import { useState } from "react";
import { createExportJobs } from "../../engine/export/exportJobs";
import { X, Upload } from "lucide-react";
import { ExportQueuePanel } from "./ExportQueuePanel";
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

        <p className="mb-3 text-[11px] text-white/50">يمكنك إغلاق اللوحة ومتابعة التصدير ما دام التطبيق مفتوحًا.</p>
        <ExportQueuePanel batchId={batchId ?? undefined} />
      </div>
    </div>
  );
}

