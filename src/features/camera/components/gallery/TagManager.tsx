import { useMemo, useState } from "react";
import { X } from "lucide-react";
import type { Capture } from "../../types";
import { GalleryStore, type TagChangeMode } from "../../engine/gallery/store";
import { useGalleryLibrary } from "../../engine/gallery/useGalleryLibrary";

type Props = { captures: Capture[]; initialTag?: string; onClose: () => void; onView: (tag: string) => void; onChanged: (source: string, target: string | null) => void };

export function TagManager({ captures, initialTag, onClose, onView, onChanged }: Props) {
  const library = useGalleryLibrary();
  const [source, setSource] = useState(initialTag ?? "");
  const [mode, setMode] = useState<TagChangeMode>("rename");
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const tags = useMemo(() => {
    const live = new Set(captures.map(capture => capture.id));
    const result = new Map<string, { live: number; archived: number }>();
    for (const [id, entry] of Object.entries(library.entries)) for (const tag of entry.tags) {
      const counts = result.get(tag) ?? { live: 0, archived: 0 };
      if (live.has(id)) counts.live++; else counts.archived++;
      result.set(tag, counts);
    }
    return [...result].sort(([a], [b]) => a.localeCompare(b, "ar"));
  }, [captures, library.entries]);
  const names = tags.map(([tag]) => tag);
  const counts = tags.find(([tag]) => tag === source)?.[1];
  const target = mode === "remove" ? null : (mode === "rename" ? name.trim() : destination);
  const preview = useMemo(() => {
    if (!source || (mode !== "remove" && !target)) return { summary: null, error: null };
    try { return { summary: GalleryStore.previewTagChange(source, target, mode), error: null }; }
    catch (error) { return { summary: null, error: error instanceof Error ? error.message : "تعذرت المعاينة" }; }
  }, [source, target, mode, library.entries]);
  const resetDraft = () => { setName(""); setDestination(""); setError(null); setNotice(null); };

  return <div role="dialog" aria-modal="true" aria-label="إدارة الوسوم" className="fixed inset-0 z-[70] flex flex-col justify-end bg-black/60" dir="rtl" onClick={onClose}>
    <div className="max-h-[90vh] space-y-3 overflow-y-auto rounded-t-3xl bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" onClick={event => event.stopPropagation()}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-white">إدارة الوسوم</h2>
        <button type="button" onClick={onClose} aria-label="إغلاق إدارة الوسوم" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white"><X className="h-4 w-4" /></button>
      </div>
      <p className="text-xs leading-relaxed text-white/60">التعديل يشمل كل سجلات الوسم، حتى غير الظاهرة في البحث واللقطات غير المتاحة حاليًا. تبقى الوسائط والألبومات والمفضلة محفوظة، ويُمنع تكرار الوسم داخل اللقطة.</p>
      {names.length === 0 && <p className="text-xs text-white/60">لا توجد وسوم محفوظة. أضف وسمًا من تفاصيل اللقطة أولًا.</p>}
      <label className="block text-xs text-white/70">الوسم المصدر
        <select aria-label="الوسم المصدر" value={source} onChange={event => { setSource(event.target.value); resetDraft(); }} className="mt-2 w-full rounded-xl bg-background px-3 py-2 text-xs text-white ring-1 ring-white/20">
          <option value="">اختر وسمًا</option>
          {source && !names.includes(source) && <option value={source}>{source} (غير متاح)</option>}
          {tags.map(([tag, stats]) => <option key={tag} value={tag}>{tag} ({stats.live + stats.archived})</option>)}
        </select>
      </label>
      {counts && <p className="text-[11px] text-white/60">{counts.live} لقطة في المعرض · {counts.archived} سجل للقطات غير المتاحة</p>}
      <button type="button" disabled={!counts?.live} onClick={() => onView(source)} className="rounded-xl bg-white/10 px-3 py-2 text-xs text-white disabled:opacity-40">عرض لقطات الوسم</button>
      <p className="text-[11px] text-white/50">عرض الوسم يُضاف إلى فلاتر البحث الحالية.</p>
      <label className="block text-xs text-white/70">العملية
        <select aria-label="العملية" value={mode} onChange={event => { setMode(event.target.value as TagChangeMode); resetDraft(); }} className="mt-2 w-full rounded-xl bg-background px-3 py-2 text-xs text-white ring-1 ring-white/20">
          <option value="rename">إعادة تسمية الوسم</option><option value="merge">دمج في وسم موجود</option><option value="remove">إزالة الوسم من اللقطات</option>
        </select>
      </label>
      {mode === "rename" && <label className="block text-xs text-white/70">الاسم الجديد
        <input aria-label="الاسم الجديد" value={name} onChange={event => { setName(event.target.value); setError(null); setNotice(null); }} className="mt-2 h-10 w-full rounded-xl bg-white/10 px-3 text-xs text-white outline-none focus:ring-2 focus:ring-primary/60" />
      </label>}
      {mode === "merge" && <label className="block text-xs text-white/70">الوسم الوجهة
        <select aria-label="الوسم الوجهة" value={destination} onChange={event => { setDestination(event.target.value); setError(null); setNotice(null); }} className="mt-2 w-full rounded-xl bg-background px-3 py-2 text-xs text-white ring-1 ring-white/20">
          <option value="">اختر وسم وجهة</option>{names.filter(tag => tag !== source).map(tag => <option key={tag} value={tag}>{tag}</option>)}
        </select>
      </label>}
      {mode === "remove" && <p className="text-xs text-white/60">تُزال الكلمة المطابقة فقط، وتبقى بقية وسوم اللقطات.</p>}
      {(error || preview.error) && <p role="alert" className="rounded-xl bg-destructive/15 p-3 text-xs text-white">{error || preview.error}</p>}
      {preview.summary && <p role="status" className="text-xs text-white/80">سجلات ستتغير: {preview.summary.affected}{mode === "merge" ? ` · تحمل الوجهة سابقًا: ${preview.summary.overlap}` : ""}</p>}
      {notice && <p role="status" className="rounded-xl bg-primary/10 p-3 text-xs text-primary">{notice}</p>}
      <button type="button" disabled={!preview.summary?.affected} onClick={() => {
        try {
          const result = GalleryStore.changeTag(source, target, mode);
          setError(null); setNotice(`تم تحديث ${result.affected} سجل تنظيم.`);
          if (result.affected) onChanged(source, result.target);
          setSource(result.target ?? ""); setName(""); setDestination("");
        } catch (error) { setError(error instanceof Error ? error.message : "تعذر حفظ تعديل الوسم"); }
      }} className="w-full rounded-xl bg-primary px-3 py-3 text-xs font-bold text-primary-foreground disabled:opacity-40">تطبيق تعديل الوسم</button>
    </div>
  </div>;
}
