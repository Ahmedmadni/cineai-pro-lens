import { useId } from "react";
import { ListChecks, X } from "lucide-react";
import { useCaptureQueue } from "../../engine/export/useCaptureQueue";
import { ExportQueuePanel } from "./ExportQueuePanel";

export function ExportTasksLauncher({ onClick }: { onClick: () => void }) {
  const queue = useCaptureQueue();
  const description = useId();
  const jobs = queue.jobs.filter(job => job.kind === "export");
  const active = jobs.filter(job => ["pending", "running", "paused"].includes(job.status)).length;
  const errors = jobs.filter(job => job.status === "error").length;
  return <>
    <button type="button" onClick={onClick} aria-label="مهام التصدير" aria-describedby={description}
      className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white">
      <ListChecks className="h-5 w-5" />
      {jobs.length > 0 && <span aria-hidden="true" className={`absolute -top-1 -right-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${errors ? "bg-destructive text-white" : "bg-primary text-primary-foreground"}`}>{active || errors || jobs.length}</span>}
    </button>
    <span id={description} className="sr-only">{active} جارية أو منتظرة، {errors} متعثرة</span>
  </>;
}

export function ExportTasks({ onClose }: { onClose: () => void }) {
  return <div role="dialog" aria-modal="true" aria-label="مهام التصدير" className="fixed inset-0 z-[70] flex flex-col justify-end bg-black/60" dir="rtl" onClick={onClose}>
    <div className="max-h-[90vh] overflow-y-auto rounded-t-3xl bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" onClick={event => event.stopPropagation()}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-white">مهام التصدير</h2>
        <button type="button" onClick={onClose} aria-label="إغلاق مهام التصدير" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white"><X className="h-4 w-4" /></button>
      </div>
      <p className="mb-3 text-[11px] text-white/50">يمكنك متابعة المهام دون تحديد لقطات. الطابور متاح ما دام التطبيق مفتوحًا، ولا يُستعاد بعد إعادة تشغيله. في المتصفح، راجع التنزيلات للتحقق من اكتمال الحفظ.</p>
      <ExportQueuePanel />
    </div>
  </div>;
}
