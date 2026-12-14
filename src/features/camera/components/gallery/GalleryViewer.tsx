import { useState } from "react";
import { X, Download, Trash2, Video, Grid3X3, Info, Upload, Star } from "lucide-react";
import type { Capture } from "../../types";
import { useGalleryLibrary } from "../../engine/gallery/useGalleryLibrary";
import { MetadataInspector } from "./MetadataInspector";
import { ExportCenter } from "./ExportCenter";

type Props = {
  captures: Capture[];
  current: Capture;
  onClose: () => void;
  onSelect: (c: Capture) => void;
  onDelete: (id: string) => void;
  onDownload: (c: Capture) => void;
  onOpenGrid?: () => void;
};

export function GalleryViewer({ captures, current, onClose, onSelect, onDelete, onDownload, onOpenGrid }: Props) {
  const lib = useGalleryLibrary();
  const [showMeta, setShowMeta] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const fav = lib.entry(current.id).favorite;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black" dir="rtl">
      <div className="flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex gap-2">
          <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-white/10" aria-label="إغلاق">
            <X className="h-5 w-5" />
          </button>
          {onOpenGrid && (
            <button onClick={onOpenGrid} className="grid h-10 w-10 place-items-center rounded-full bg-white/10" aria-label="عرض الشبكة">
              <Grid3X3 className="h-5 w-5" />
            </button>
          )}
        </div>
        <div className="text-center">
          <p className="text-xs font-bold text-white/80">{current.filter}</p>
          <p className="text-[10px] text-white/40">{current.mode} · {new Date(current.createdAt).toLocaleTimeString()}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => lib.toggleFavorite(current.id)} className="grid h-10 w-10 place-items-center rounded-full bg-white/10" aria-label="مفضلة" aria-pressed={fav}>
            <Star className={`h-5 w-5 ${fav ? "fill-primary text-primary" : ""}`} />
          </button>
          <button onClick={() => setShowMeta(true)} className="grid h-10 w-10 place-items-center rounded-full bg-white/10" aria-label="التفاصيل">
            <Info className="h-5 w-5" />
          </button>
          <button onClick={() => setShowExport(true)} className="grid h-10 w-10 place-items-center rounded-full bg-white/10" aria-label="تصدير">
            <Upload className="h-5 w-5" />
          </button>
          <button onClick={() => onDownload(current)} className="grid h-10 w-10 place-items-center rounded-full bg-white/10" aria-label="تنزيل">
            <Download className="h-5 w-5" />
          </button>
          <button onClick={() => onDelete(current.id)} className="grid h-10 w-10 place-items-center rounded-full bg-destructive/80" aria-label="حذف">
            <Trash2 className="h-5 w-5" />
          </button>
        </div>
      </div>
      {lib.error && <p role="alert" className="mx-4 rounded-xl bg-destructive/15 p-3 text-xs text-white">{lib.error}</p>}
      <div className="flex min-h-0 flex-1 items-center justify-center p-4">
        {current.type === "photo" ? (
          <img src={current.url} alt="" className="max-h-full max-w-full object-contain" />
        ) : (
          <video src={current.url} controls autoPlay className="max-h-full max-w-full" />
        )}
      </div>
      <div className="flex gap-2 overflow-x-auto p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }}>
        {captures.map((c) => (
          <button
            key={c.id}
            onClick={() => onSelect(c)}
            className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition ${
              c.id === current.id ? "border-primary" : "border-transparent"
            }`}
          >
            {c.type === "photo" ? (
              <img src={c.url} alt="" className="h-full w-full object-cover" />
            ) : (
              <>
                <video src={c.url} muted className="h-full w-full object-cover" />
                <Video className="absolute right-1 top-1 h-3 w-3" />
              </>
            )}
          </button>
        ))}
      </div>

      {showMeta && <MetadataInspector capture={current} onClose={() => setShowMeta(false)} />}
      {showExport && <ExportCenter capture={current} onClose={() => setShowExport(false)} />}
    </div>
  );
}

