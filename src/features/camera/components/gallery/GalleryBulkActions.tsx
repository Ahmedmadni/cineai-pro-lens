import { useId, useState } from "react";
import type { GalleryEntry } from "../../engine/gallery/store";

type Props = {
  count: number;
  matchingCount: number;
  albums: string[];
  onSelectAll: () => void;
  onClear: () => void;
  onUpdate: (patch: Partial<GalleryEntry>) => boolean;
  onExport: () => void;
  onTags: () => void;
};

export function GalleryBulkActions({ count, matchingCount, albums, onSelectAll, onClear, onUpdate, onExport, onTags }: Props) {
  const [album, setAlbum] = useState("");
  const inputId = useId();
  return (
    <div className="max-h-[40vh] shrink-0 space-y-2 overflow-y-auto border-y border-white/10 px-3 py-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span aria-live="polite" className="font-bold text-white">المحدد: {count}</span>
        <button type="button" disabled={!matchingCount} onClick={onSelectAll}
          className="rounded-lg bg-white/10 px-3 py-2 text-white disabled:opacity-40">تحديد كل النتائج ({matchingCount})</button>
        <button type="button" disabled={!count} onClick={onClear}
          className="rounded-lg bg-white/10 px-3 py-2 text-white disabled:opacity-40">مسح التحديد</button>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        <button type="button" disabled={!count} onClick={onTags}
          className="rounded-lg bg-white/10 px-3 py-2 text-white disabled:opacity-40">وسوم المحدد</button>
        <button type="button" disabled={!count} onClick={onExport}
          className="rounded-lg bg-primary px-3 py-2 font-bold text-primary-foreground disabled:opacity-40">تصدير المحدد</button>
        <button type="button" disabled={!count} onClick={() => onUpdate({ favorite: true })}
          className="rounded-lg bg-white/10 px-3 py-2 text-white disabled:opacity-40">إضافة للمفضلة</button>
        <button type="button" disabled={!count} onClick={() => onUpdate({ favorite: false })}
          className="rounded-lg bg-white/10 px-3 py-2 text-white disabled:opacity-40">إزالة من المفضلة</button>
        <button type="button" disabled={!count} onClick={() => onUpdate({ album: null })}
          className="rounded-lg bg-white/10 px-3 py-2 text-white disabled:opacity-40">إزالة من الألبوم</button>
      </div>
      <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
        event.preventDefault();
        if (count && album.trim() && onUpdate({ album: album.trim() })) setAlbum("");
      }}>
        <label htmlFor={inputId} className="min-w-0 flex-1 text-[11px] text-white/70">
          ألبوم اللقطات المحددة
          <input id={inputId} value={album} list={`${inputId}-options`} onChange={event => setAlbum(event.target.value)}
            placeholder="اسم جديد أو ألبوم موجود"
            className="mt-1 h-10 w-full rounded-xl bg-white/10 px-3 text-xs text-white outline-none focus:ring-2 focus:ring-primary/60" />
        </label>
        <datalist id={`${inputId}-options`}>{albums.map(name => <option key={name} value={name} />)}</datalist>
        <button type="submit" disabled={!count || !album.trim()}
          className="h-10 rounded-xl bg-primary px-3 text-xs font-bold text-primary-foreground disabled:opacity-40">تعيين الألبوم</button>
      </form>
    </div>
  );
}
