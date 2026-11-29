// Wave C3 — Gallery V2 grid.
// Timeline groups (اليوم / أمس / تاريخ), search, filters, favorites,
// storage indicator and lightweight windowing for large libraries.
import { useEffect, useMemo, useRef, useState } from "react";
import { X, Search, Star, Video, Image as ImageIcon, HardDrive } from "lucide-react";
import type { Capture } from "../../types";
import { useGalleryLibrary, useStorageEstimate } from "../../engine/gallery/useGalleryLibrary";

type Filter = "all" | "photo" | "video" | "favorite";

type Props = {
  captures: Capture[];
  onClose: () => void;
  onOpen: (c: Capture) => void;
};

const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);

function groupLabel(key: string) {
  const today = dayKey(Date.now());
  const yesterday = dayKey(Date.now() - 86_400_000);
  if (key === today) return "اليوم";
  if (key === yesterday) return "أمس";
  return new Date(key).toLocaleDateString("ar", { day: "numeric", month: "long", year: "numeric" });
}

const fmtBytes = (b: number) => {
  if (!b) return "0 MB";
  const mb = b / 1024 / 1024;
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb.toFixed(0)} MB`;
};

export function GalleryGrid({ captures, onClose, onOpen }: Props) {
  const lib = useGalleryLibrary();
  const storage = useStorageEstimate();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const scrollRef = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(60);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return captures.filter((c) => {
      const e = lib.entry(c.id);
      if (filter === "photo" && c.type !== "photo") return false;
      if (filter === "video" && c.type !== "video") return false;
      if (filter === "favorite" && !e.favorite) return false;
      if (!q) return true;
      return (
        c.filter.toLowerCase().includes(q) ||
        c.mode.toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [captures, filter, lib, query]);

  // Windowing: render `limit` items and grow as the user reaches the bottom.
  useEffect(() => setLimit(60), [filter, query]);
  const visible = filtered.slice(0, limit);

  const groups = useMemo(() => {
    const map = new Map<string, Capture[]>();
    for (const c of visible) {
      const k = dayKey(c.createdAt);
      const arr = map.get(k);
      if (arr) arr.push(c);
      else map.set(k, [c]);
    }
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [visible]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight > el.scrollHeight - 400 && limit < filtered.length) {
      setLimit((l) => l + 60);
    }
  };

  const CHIPS: { id: Filter; label: string; Icon?: React.ComponentType<{ className?: string }> }[] = [
    { id: "all", label: "الكل" },
    { id: "photo", label: "صور", Icon: ImageIcon },
    { id: "video", label: "فيديو", Icon: Video },
    { id: "favorite", label: "المفضلة", Icon: Star },
  ];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background" dir="rtl">
      <div className="flex items-center gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button
          onClick={onClose}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white"
          aria-label="إغلاق المعرض"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث بالفلتر أو الوضع أو الوسم"
            className="h-10 w-full rounded-full bg-white/10 pr-9 pl-3 text-sm text-white placeholder:text-white/40 outline-none focus:ring-2 focus:ring-primary/60"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto px-3 pb-2 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }}>
        {CHIPS.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setFilter(id)}
            aria-pressed={filter === id}
            className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition ${
              filter === id ? "bg-primary text-primary-foreground" : "bg-white/10 text-white/70"
            }`}
          >
            {Icon && <Icon className="h-3.5 w-3.5" />}
            {label}
          </button>
        ))}
        <span className="mr-auto shrink-0 text-[10px] text-white/40">{filtered.length} عنصر</span>
      </div>

      <div ref={scrollRef} onScroll={onScroll} className="flex-1 overflow-y-auto px-3 pb-4">
        {groups.length === 0 && (
          <p className="py-16 text-center text-sm text-white/40">لا توجد عناصر مطابقة</p>
        )}
        {groups.map(([key, items]) => (
          <section key={key} className="mb-5">
            <h2 className="sticky top-0 z-10 bg-background/90 py-2 text-xs font-bold text-white/70 backdrop-blur">
              {groupLabel(key)}
            </h2>
            <div className="grid grid-cols-3 gap-1.5">
              {items.map((c) => {
                const e = lib.entry(c.id);
                return (
                  <button
                    key={c.id}
                    onClick={() => onOpen(c)}
                    className="relative aspect-square overflow-hidden rounded-lg bg-white/5"
                  >
                    {c.type === "photo" ? (
                      <img src={c.url} alt="" loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <video src={c.url} muted preload="metadata" className="h-full w-full object-cover" />
                    )}
                    {c.type === "video" && (
                      <Video className="absolute bottom-1 right-1 h-3.5 w-3.5 text-white drop-shadow" />
                    )}
                    {e.favorite && (
                      <Star className="absolute top-1 right-1 h-3.5 w-3.5 fill-primary text-primary" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {storage && (
        <div className="flex items-center gap-2 px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-[10px] text-white/50">
          <HardDrive className="h-3.5 w-3.5" />
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-primary"
              style={{ width: `${storage.quota ? Math.min(100, (storage.usage / storage.quota) * 100) : 0}%` }}
            />
          </div>
          <span>
            {fmtBytes(storage.usage)} / {fmtBytes(storage.quota)}
          </span>
        </div>
      )}
    </div>
  );
}
