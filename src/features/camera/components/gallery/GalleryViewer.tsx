import { X, Download, Trash2, Video } from "lucide-react";
import type { Capture } from "../../types";

type Props = {
  captures: Capture[];
  current: Capture;
  onClose: () => void;
  onSelect: (c: Capture) => void;
  onDelete: (id: string) => void;
  onDownload: (c: Capture) => void;
};

export function GalleryViewer({ captures, current, onClose, onSelect, onDelete, onDownload }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black" dir="rtl">
      <div className="flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-white/10" aria-label="إغلاق">
          <X className="h-5 w-5" />
        </button>
        <div className="text-center">
          <p className="text-xs font-bold text-white/80">{current.filter}</p>
          <p className="text-[10px] text-white/40">{current.mode} · {new Date(current.createdAt).toLocaleTimeString()}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => onDownload(current)} className="grid h-10 w-10 place-items-center rounded-full bg-white/10" aria-label="تنزيل">
            <Download className="h-5 w-5" />
          </button>
          <button onClick={() => onDelete(current.id)} className="grid h-10 w-10 place-items-center rounded-full bg-destructive/80" aria-label="حذف">
            <Trash2 className="h-5 w-5" />
          </button>
        </div>
      </div>
      <div className="flex flex-1 items-center justify-center p-4">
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
    </div>
  );
}
