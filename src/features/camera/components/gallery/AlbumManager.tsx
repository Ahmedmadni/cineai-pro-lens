import { useMemo, useState } from "react";
import { X } from "lucide-react";
import type { Capture } from "../../types";
import { GalleryStore, type AlbumChangeMode } from "../../engine/gallery/store";
import { useGalleryLibrary } from "../../engine/gallery/useGalleryLibrary";

type Props = { captures: Capture[]; initialAlbum?: string; onClose: () => void; onChanged: (source: string, target: string | null) => void };

export function AlbumManager({ captures, initialAlbum, onClose, onChanged }: Props) {
  const library = useGalleryLibrary();
  const [source, setSource] = useState(initialAlbum ?? "");
  const [mode, setMode] = useState<AlbumChangeMode>("rename");
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const albums = useMemo(() => {
    const live = new Set(captures.map(capture => capture.id));
    const result = new Map<string, { live: number; archived: number }>();
    for (const [id, entry] of Object.entries(library.entries)) {
      if (!entry.album) continue;
      const counts = result.get(entry.album) ?? { live: 0, archived: 0 };
      if (live.has(id)) counts.live++; else counts.archived++;
      result.set(entry.album, counts);
    }
    return [...result].sort(([a], [b]) => a.localeCompare(b, "ar"));
  }, [captures, library.entries]);
  const names = albums.map(([album]) => album);
  const counts = albums.find(([album]) => album === source)?.[1];
  const target = mode === "unfile" ? null : (mode === "rename" ? name.trim() : destination);
  const preview = useMemo(() => {
    if (!source || (mode !== "unfile" && !target)) return { summary: null, error: null };
    try { return { summary: GalleryStore.previewAlbumChange(source, target, mode), error: null }; }
    catch (error) { return { summary: null, error: error instanceof Error ? error.message : "تعذرت المعاينة" }; }
  }, [source, target, mode, library.entries]);
  const resetDraft = () => { setName(""); setDestination(""); setError(null); setNotice(null); };

  return <div role="dialog" aria-modal="true" aria-label="إدارة الألبومات" className="fixed inset-0 z-[70] flex flex-col justify-end bg-black/60" dir="rtl" onClick={onClose}>
    <div className="max-h-[90vh] space-y-3 overflow-y-auto rounded-t-3xl bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" onClick={event => event.stopPropagation()}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-white">إدارة الألبومات</h2>
        <button type="button" onClick={onClose} aria-label="إغلاق إدارة الألبومات" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white"><X className="h-4 w-4" /></button>
      </div>
      <p className="text-xs leading-relaxed text-white/60">التعديل يشمل كل سجلات الألبوم، حتى غير الظاهرة في البحث واللقطات غير المتاحة حاليًا. تبقى الصور والفيديو والوسوم والمفضلة محفوظة.</p>
      {names.length === 0 && <p className="text-xs text-white/60">لا توجد ألبومات محفوظة. أضف لقطة إلى ألبوم من تفاصيلها أولًا.</p>}
      <label className="block text-xs text-white/70">الألبوم المصدر
        <select aria-label="الألبوم المصدر" value={source} onChange={event => { setSource(event.target.value); resetDraft(); }} className="mt-2 w-full rounded-xl bg-background px-3 py-2 text-xs text-white ring-1 ring-white/20">
          <option value="">اختر ألبومًا</option>
          {source && !names.includes(source) && <option value={source}>{source} (غير متاح)</option>}
          {albums.map(([album, stats]) => <option key={album} value={album}>{album} ({stats.live + stats.archived})</option>)}
        </select>
      </label>
      {counts && <p className="text-[11px] text-white/60">{counts.live} لقطة في المعرض · {counts.archived} سجل للقطات غير المتاحة</p>}
      <label className="block text-xs text-white/70">العملية
        <select aria-label="العملية" value={mode} onChange={event => { setMode(event.target.value as AlbumChangeMode); resetDraft(); }} className="mt-2 w-full rounded-xl bg-background px-3 py-2 text-xs text-white ring-1 ring-white/20">
          <option value="rename">إعادة تسمية الألبوم</option>
          <option value="merge">دمج في ألبوم موجود</option>
          <option value="unfile">إزالة تصنيف الألبوم</option>
        </select>
      </label>
      {mode === "rename" && <label className="block text-xs text-white/70">الاسم الجديد
        <input value={name} onChange={event => { setName(event.target.value); setError(null); setNotice(null); }} className="mt-2 h-10 w-full rounded-xl bg-white/10 px-3 text-xs text-white outline-none focus:ring-2 focus:ring-primary/60" />
      </label>}
      {mode === "merge" && <label className="block text-xs text-white/70">الألبوم الوجهة
        <select aria-label="الألبوم الوجهة" value={destination} onChange={event => { setDestination(event.target.value); setError(null); setNotice(null); }} className="mt-2 w-full rounded-xl bg-background px-3 py-2 text-xs text-white ring-1 ring-white/20">
          <option value="">اختر ألبوم وجهة</option>
          {names.filter(album => album !== source).map(album => <option key={album} value={album}>{album}</option>)}
        </select>
      </label>}
      {mode === "unfile" && <p className="text-xs text-white/60">ستظهر اللقطات ضمن «بدون ألبوم». إزالة التصنيف لا تحذف الوسائط.</p>}
      {(error || preview.error) && <p role="alert" className="rounded-xl bg-destructive/15 p-3 text-xs text-white">{error || preview.error}</p>}
      {preview.summary && <p role="status" className="text-xs text-white/80">سجلات ستتغير: {preview.summary.affected}{mode === "merge" ? ` · موجودة في الوجهة: ${preview.summary.existingInTarget}` : ""}</p>}
      {notice && <p role="status" className="rounded-xl bg-primary/10 p-3 text-xs text-primary">{notice}</p>}
      <button type="button" disabled={!preview.summary?.affected} onClick={() => {
        try {
          const result = GalleryStore.changeAlbum(source, target, mode);
          setError(null); setNotice(`تم تحديث ${result.affected} سجل تنظيم.`);
          if (result.affected) onChanged(source, result.target);
          setSource(result.target ?? ""); setName(""); setDestination("");
        } catch (error) { setError(error instanceof Error ? error.message : "تعذر حفظ تعديل الألبوم"); }
      }} className="w-full rounded-xl bg-primary px-3 py-3 text-xs font-bold text-primary-foreground disabled:opacity-40">تطبيق تعديل الألبوم</button>
    </div>
  </div>;
}
