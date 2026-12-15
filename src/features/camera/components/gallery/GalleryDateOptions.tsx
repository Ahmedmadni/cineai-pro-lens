import { useState } from "react";
import { X } from "lucide-react";
import { galleryDatePreset, galleryDateRangeError, type GalleryDateRange, type GallerySort } from "../../engine/gallery/galleryQuery";

type Props = { range: GalleryDateRange; sort: GallerySort; onClose: () => void; onApply: (range: GalleryDateRange, sort: GallerySort) => void };

export function GalleryDateOptions({ range, sort, onClose, onApply }: Props) {
  const [draft, setDraft] = useState(range);
  const [order, setOrder] = useState(sort);
  const error = galleryDateRangeError(draft);
  return <div role="dialog" aria-modal="true" aria-label="التاريخ والترتيب" className="fixed inset-0 z-[70] flex flex-col justify-end bg-black/60" dir="rtl" onClick={onClose}>
    <form className="max-h-[90vh] space-y-3 overflow-y-auto rounded-t-3xl bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" onClick={event => event.stopPropagation()} onSubmit={event => {
      event.preventDefault();
      if (!error) onApply(draft, order);
    }}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-white">التاريخ والترتيب</h2>
        <button type="button" aria-label="إغلاق التاريخ والترتيب" onClick={onClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white"><X className="h-4 w-4" /></button>
      </div>
      <p className="text-xs leading-relaxed text-white/60">حسب توقيت جهازك، ويشمل كامل يوم البداية والنهاية. تُضاف الفترة إلى فلاتر البحث والألبومات والوسوم الحالية.</p>
      <div className="flex flex-wrap gap-2 text-xs">
        <button type="button" onClick={() => setDraft(galleryDatePreset("today"))} className="rounded-xl bg-white/10 px-3 py-2 text-white">اليوم</button>
        <button type="button" onClick={() => setDraft(galleryDatePreset("week"))} className="rounded-xl bg-white/10 px-3 py-2 text-white">آخر 7 أيام</button>
        <button type="button" onClick={() => setDraft({ from: "", to: "" })} className="rounded-xl bg-white/10 px-3 py-2 text-white">كل التواريخ</button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="min-w-0 text-xs text-white/70">من تاريخ
          <input aria-label="من تاريخ" type="date" value={draft.from} max={draft.to || "9999-12-31"} min="0001-01-01" onChange={event => setDraft(current => ({ ...current, from: event.target.value }))} className="mt-2 h-10 w-full min-w-0 rounded-xl bg-white/10 px-2 text-xs text-white [color-scheme:dark]" />
        </label>
        <label className="min-w-0 text-xs text-white/70">إلى تاريخ
          <input aria-label="إلى تاريخ" type="date" value={draft.to} min={draft.from || "0001-01-01"} max="9999-12-31" onChange={event => setDraft(current => ({ ...current, to: event.target.value }))} className="mt-2 h-10 w-full min-w-0 rounded-xl bg-white/10 px-2 text-xs text-white [color-scheme:dark]" />
        </label>
      </div>
      <label className="block text-xs text-white/70">ترتيب العرض
        <select aria-label="ترتيب العرض" value={order} onChange={event => setOrder(event.target.value as GallerySort)} className="mt-2 w-full rounded-xl bg-background px-3 py-2 text-xs text-white ring-1 ring-white/20">
          <option value="newest">الأحدث أولًا</option><option value="oldest">الأقدم أولًا</option>
        </select>
      </label>
      <p className="text-[11px] text-white/50">اترك أحد التاريخين فارغًا لحد مفتوح. اللقطات ذات التاريخ غير المعروف تظهر عند اختيار كل التواريخ. تطبيق تغييرات الفترة أو الترتيب يمسح التحديد الحالي.</p>
      {error && <p role="alert" className="rounded-xl bg-destructive/15 p-3 text-xs text-white">{error}</p>}
      <button type="submit" disabled={!!error} className="w-full rounded-xl bg-primary px-3 py-3 text-xs font-bold text-primary-foreground disabled:opacity-40">تطبيق التاريخ والترتيب</button>
    </form>
  </div>;
}
