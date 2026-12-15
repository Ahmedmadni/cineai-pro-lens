import { useId, useMemo, useState } from "react";
import { X } from "lucide-react";
import { GalleryStore, type SelectedTagMode, type SelectedTagSummary } from "../../engine/gallery/store";
import { useGalleryLibrary } from "../../engine/gallery/useGalleryLibrary";

type Props = { ids: readonly string[]; onClose: () => void; onApplied: (summary: SelectedTagSummary) => void };

export function SelectedTagEditor({ ids, onClose, onApplied }: Props) {
  const library = useGalleryLibrary();
  const inputId = useId();
  const [tag, setTag] = useState("");
  const [mode, setMode] = useState<SelectedTagMode>("add");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const tags = useMemo(() => [...new Set(Object.values(library.entries).flatMap(entry => entry.tags))].sort((a, b) => a.localeCompare(b, "ar")), [library.entries]);
  const preview = useMemo(() => {
    if (!tag.trim() || !ids.length) return { summary: null, error: null };
    try { return { summary: GalleryStore.previewSelectedTagChange(ids, tag, mode), error: null }; }
    catch (error) { return { summary: null, error: error instanceof Error ? error.message : "تعذرت المعاينة" }; }
  }, [ids, tag, mode, library.entries]);
  const clearFeedback = () => { setError(null); setNotice(null); };

  return <div role="dialog" aria-modal="true" aria-label="وسوم اللقطات المحددة" dir="rtl" className="fixed inset-0 z-[70] flex flex-col justify-end bg-black/60" onClick={onClose}>
    <form className="max-h-[90vh] space-y-3 overflow-y-auto rounded-t-3xl bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" onClick={event => event.stopPropagation()} onSubmit={event => {
      event.preventDefault();
      if (!preview.summary?.affected) return;
      try {
        const result = GalleryStore.changeSelectedTag(ids, tag, mode);
        setError(null); setNotice(`تم تعديل ${result.affected} لقطة · دون تغيير: ${result.unchanged}`);
        setTag(""); onApplied(result);
      } catch (error) { setError(error instanceof Error ? error.message : "تعذر حفظ الوسم"); }
    }}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-white">وسوم اللقطات المحددة</h2>
        <button type="button" onClick={onClose} aria-label="إغلاق وسوم المحدد" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white"><X className="h-4 w-4" /></button>
      </div>
      <p className="text-xs leading-relaxed text-white/60">التعديل على اللقطات المحددة المطابقة للفلاتر الحالية فقط. تبقى بقية الوسوم والألبومات والمفضلة والوسائط محفوظة.</p>
      <p role="status" className="text-xs text-white/80">المحدد حاليًا: {ids.length}</p>
      {!ids.length && <p className="text-xs text-white/60">لا توجد لقطات محددة مطابقة. أغلق النافذة وحدد اللقطات أولًا.</p>}
      <label className="block text-xs text-white/70">طريقة تعديل الوسم
        <select aria-label="طريقة تعديل الوسم" value={mode} onChange={event => { setMode(event.target.value as SelectedTagMode); clearFeedback(); }} className="mt-2 w-full rounded-xl bg-background px-3 py-2 text-xs text-white ring-1 ring-white/20">
          <option value="add">إضافة وسم للمحدد</option><option value="remove">إزالة وسم من المحدد</option>
        </select>
      </label>
      <label htmlFor={inputId} className="block text-xs text-white/70">الوسم
        <input id={inputId} aria-label="وسم اللقطات المحددة" value={tag} list={`${inputId}-options`} onChange={event => { setTag(event.target.value); clearFeedback(); }} placeholder="وسم واحد جديد أو موجود" className="mt-2 h-10 w-full rounded-xl bg-white/10 px-3 text-xs text-white outline-none focus:ring-2 focus:ring-primary/60" />
      </label>
      <datalist id={`${inputId}-options`}>{tags.map(value => <option key={value} value={value} />)}</datalist>
      <p className="text-[11px] text-white/50">يُعامل النص كوسم واحد مطابق تمامًا؛ لا تُضاف نسخ مكررة، ولا تُزال الكلمات المشابهة.</p>
      {(error || preview.error) && <p role="alert" className="rounded-xl bg-destructive/15 p-3 text-xs text-white">{error || preview.error}</p>}
      {preview.summary && <p role="status" className="text-xs text-white/80">لقطات ستتغير: {preview.summary.affected} · دون تغيير: {preview.summary.unchanged}</p>}
      {notice && <p role="status" className="rounded-xl bg-primary/10 p-3 text-xs text-primary">{notice}</p>}
      <button type="submit" disabled={!preview.summary?.affected} className="w-full rounded-xl bg-primary px-3 py-3 text-xs font-bold text-primary-foreground disabled:opacity-40">تطبيق الوسم على المحدد</button>
    </form>
  </div>;
}
