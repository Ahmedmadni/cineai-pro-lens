import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Trash2 } from "lucide-react";
import { useCaptureQueue } from "../../engine/export/useCaptureQueue";

type Filter = "all" | "active" | "error" | "history";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "الكل" }, { id: "active", label: "جارية ومنتظرة" },
  { id: "error", label: "متعثر" }, { id: "history", label: "مكتمل وملغى" },
];
const STATUS = { pending: "بانتظار الدور", running: "جارٍ التجهيز", done: "اكتمل طلب التصدير", error: "تعذر التصدير", cancelled: "ملغى", paused: "متوقف مؤقتًا" };

export function ExportQueuePanel({ batchId }: { batchId?: string }) {
  const queue = useCaptureQueue();
  const [filter, setFilter] = useState<Filter>("all");
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => { setFilter("all"); setNotice(null); }, [batchId]);
  const jobs = queue.jobs.filter(job => job.kind === "export" && (!batchId || job.batchId === batchId));
  const active = jobs.filter(job => ["pending", "running", "paused"].includes(job.status));
  const errors = jobs.filter(job => job.status === "error");
  const history = jobs.filter(job => ["done", "cancelled"].includes(job.status));
  const visible = filter === "active" ? active : filter === "error" ? errors : filter === "history" ? history : jobs;
  const canClear = visible.some(job => ["done", "cancelled"].includes(job.status) && !queue.isBusy(job.id));
  const canCancel = active.some(job => !job.committing);

  return <div className="space-y-3">
    <p role="status" className="text-xs text-white/70">طلبات مكتملة: {jobs.filter(job => job.status === "done").length} · فشل: {errors.length} · ملغى: {jobs.filter(job => job.status === "cancelled").length}</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => queue.paused ? queue.resume() : queue.pause()}
        className="flex items-center gap-1 rounded-xl bg-white/10 px-3 py-2 text-xs text-white">
        {queue.paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
        {queue.paused ? "استئناف الطابور" : "إيقاف الطابور مؤقتًا"}
      </button>
      <button type="button" disabled={!canCancel} onClick={() => {
        if (batchId) queue.cancelBatch(batchId); else active.forEach(job => queue.cancel(job.id));
      }} className="rounded-xl bg-white/10 px-3 py-2 text-xs text-white disabled:opacity-40">
        {batchId ? "إلغاء المتبقي من الدفعة" : "إلغاء المتبقي"}
      </button>
      <button type="button" disabled={!canClear} onClick={() => {
        const count = queue.clearFinished(visible.map(job => job.id));
        setNotice(`تم مسح ${count} مهمة من السجل`);
      }} className="rounded-xl bg-white/10 px-3 py-2 text-xs text-white disabled:opacity-40">مسح المكتمل والملغي</button>
    </div>
    <p className="text-[11px] text-white/50">إلغاء المتبقي لا يوقف ملفًا بدأ حفظه النهائي. مسح السجل لا يحذف الملفات من الجهاز.</p>
    {notice && <p role="status" className="text-xs text-primary">{notice}</p>}
    <div className="flex flex-wrap gap-1.5" aria-label="تصفية مهام التصدير">
      {FILTERS.map(item => <button type="button" key={item.id} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}
        className={`rounded-full px-3 py-2 text-xs ${filter === item.id ? "bg-primary text-primary-foreground" : "bg-white/10 text-white/70"}`}>{item.label}</button>)}
    </div>
    <p className="text-[11px] text-white/50">قائمة المهام ({visible.length})</p>
    {visible.length === 0 && <p className="py-6 text-center text-xs text-white/50">لا توجد مهام مطابقة</p>}
    <div className="space-y-2">
      {visible.map(job => {
        const busy = queue.isBusy(job.id);
        const cancelling = busy && job.status === "cancelled";
        return <div role="group" aria-label={job.label} key={job.id} className="rounded-xl bg-white/5 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate text-xs text-white/90" title={job.label}>{job.label}</span>
            <div className="flex shrink-0 gap-1">
              {job.status === "error" && <button type="button" disabled={busy} onClick={() => queue.retry(job.id)} aria-label="إعادة"
                className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white disabled:opacity-40"><RotateCcw className="h-4 w-4" /></button>}
              <button type="button" disabled={job.committing || cancelling}
                onClick={() => ["running", "pending", "paused"].includes(job.status) ? queue.cancel(job.id) : queue.remove(job.id)}
                aria-label={job.committing ? "جارٍ الحفظ؛ لا يمكن الإلغاء الآن" : ["running", "pending", "paused"].includes(job.status) ? "إلغاء المهمة" : "إزالة من السجل"}
                className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white disabled:opacity-40"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
          <div role="progressbar" aria-label={job.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(job.progress * 100)} className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
            <div className={`h-full ${job.status === "error" ? "bg-destructive" : "bg-primary"}`} style={{ width: `${Math.round(job.progress * 100)}%` }} />
          </div>
          <p className="mt-2 text-[11px] text-white/60">{cancelling ? "جارٍ الإلغاء" : job.committing ? "جارٍ الحفظ النهائي" : STATUS[job.status]}{job.status === "error" && job.error ? ` · ${job.error}` : ""}</p>
          {job.status === "error" && job.publicationStarted && <p className="mt-2 text-[11px] text-white/60">تعذر تأكيد الحفظ النهائي. راجع ملفات الجهاز قبل إعادة التصدير لتجنب إنشاء نسخة أخرى.</p>}
        </div>;
      })}
    </div>
  </div>;
}
