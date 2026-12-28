// Wave C3 — Gallery V2 grid.
// Timeline groups (اليوم / أمس / تاريخ), search, filters, favorites,
// storage indicator and lightweight windowing for large libraries.
import { useEffect, useMemo, useRef, useState } from "react";
import { X, Search, Star, Video, Image as ImageIcon, HardDrive, CheckSquare, Square, ArchiveRestore, FolderCog, Tags, CalendarRange } from "lucide-react";
import type { Capture } from "../../types";
import { useGalleryLibrary } from "../../engine/gallery/useGalleryLibrary";
import { useGalleryStorage } from "../../engine/gallery/useGalleryStorage";
import { formatStorageBytes } from "../../engine/gallery/galleryStorage";
import { Button } from "@/components/ui/button";
import { filterGallery, galleryAlbums, galleryDayKey, galleryDayLabel, type GalleryFilter, type GalleryDateRange, type GallerySort, type GalleryQuery } from "../../engine/gallery/galleryQuery";
import type { GalleryEntry } from "../../engine/gallery/store";
import { GalleryBulkActions } from "./GalleryBulkActions";
import { ExportCenter } from "./ExportCenter";
import { ExportTasks, ExportTasksLauncher } from "./ExportTasks";
import { GalleryBackup } from "./GalleryBackup";
import { AlbumManager } from "./AlbumManager";
import { TagManager } from "./TagManager";
import { SelectedTagEditor } from "./SelectedTagEditor";
import { GalleryDateOptions } from "./GalleryDateOptions";
import { GalleryStorage } from "./GalleryStorage";

type Filter = GalleryFilter;

type Props = {
  captures: Capture[];
  onClose: () => void;
  onOpen: (c: Capture, query: GalleryQuery) => void;
};

export function GalleryGrid({ captures, onClose, onOpen }: Props) {
  const lib = useGalleryLibrary();
  const storage = useGalleryStorage();
  const [showStorage, setShowStorage] = useState(false);
  const storageOpenerRef = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [album, setAlbum] = useState<string | null | undefined>(undefined);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(60);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);
  const [exportTargets, setExportTargets] = useState<Capture[] | null>(null);
  const [showExportTasks, setShowExportTasks] = useState(false);
  const [showBackup, setShowBackup] = useState(false);
  const [showAlbums, setShowAlbums] = useState(false);
  const [showTags, setShowTags] = useState(false);
  const [showSelectedTags, setShowSelectedTags] = useState(false);
  const [tag, setTag] = useState<string | undefined>(undefined);
  const [dateRange, setDateRange] = useState<GalleryDateRange>({ from: "", to: "" });
  const [sort, setSort] = useState<GallerySort>("newest");
  const [showDateOptions, setShowDateOptions] = useState(false);
  const hasDateOptions = !!dateRange.from || !!dateRange.to || sort !== "newest";

  const albums = useMemo(() => galleryAlbums(captures, lib.entries), [captures, lib.entries]);
  const currentQuery = useMemo<GalleryQuery>(() => ({ filter, query, album, tag, dateFrom: dateRange.from, dateTo: dateRange.to, sort }),
    [filter, query, album, tag, dateRange.from, dateRange.to, sort]);
  const filtered = useMemo(() => filterGallery(captures, lib.entries, currentQuery), [captures, lib.entries, currentQuery]);
  // An action always targets current matches, even before effect cleanup runs.
  const selectedIds = useMemo(() => filtered.filter(capture => selected.has(capture.id)).map(capture => capture.id), [filtered, selected]);
  useEffect(() => {
    setSelected(new Set());
    setNotice(null);
  }, [filter, query, album, tag, dateRange.from, dateRange.to, sort]);
  useEffect(() => {
    const available = new Set(filtered.map(capture => capture.id));
    setSelected(current => {
      const next = new Set([...current].filter(id => available.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [filtered]);
  const updateSelected = (patch: Partial<GalleryEntry>) => {
    setNotice(null);
    if (!selectedIds.length || !lib.setMany(selectedIds, patch)) return false;
    setNotice(`تم تحديث ${selectedIds.length} لقطة`);
    return true;
  };

  // Windowing: render `limit` items and grow as the user reaches the bottom.
  useEffect(() => {
    setLimit(60);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [filter, query, album, tag, dateRange.from, dateRange.to, sort]);
  const visible = filtered.slice(0, limit);

  const groups = useMemo(() => {
    const map = new Map<string, Capture[]>();
    for (const c of visible) {
      const k = galleryDayKey(c.createdAt);
      const arr = map.get(k);
      if (arr) arr.push(c);
      else map.set(k, [c]);
    }
    // Preserve the query order for both day groups and captures within each day.
    return [...map.entries()];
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
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث بالفلتر أو الوضع أو الوسم أو الألبوم"
            aria-label="البحث في المعرض"
            className="h-10 w-full rounded-full bg-white/10 pr-9 pl-3 text-sm text-white placeholder:text-white/40 outline-none focus:ring-2 focus:ring-primary/60"
          />
        </div>
        <ExportTasksLauncher onClick={() => setShowExportTasks(true)} />
        <button type="button" aria-pressed={selecting} aria-label={selecting ? "إنهاء التحديد" : "تحديد لقطات"}
          onClick={() => { setSelecting(value => !value); setSelected(new Set()); setNotice(null); }}
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${selecting ? "bg-primary text-primary-foreground" : "bg-white/10 text-white"}`}>
          <CheckSquare className="h-5 w-5" />
        </button>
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
        <button type="button" onClick={() => setShowTags(true)} aria-label="إدارة الوسوم" className="flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white/70"><Tags className="h-3.5 w-3.5" /> الوسوم</button>
        {tag && <button type="button" aria-label="مسح فلتر الوسم" onClick={() => setTag(undefined)} className="flex shrink-0 items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs text-primary-foreground"><span className="max-w-32 truncate">{tag}</span><X className="h-3 w-3" /></button>}
        {hasDateOptions && <button type="button" aria-label="مسح التاريخ والترتيب" onClick={() => { setDateRange({ from: "", to: "" }); setSort("newest"); }} className="flex shrink-0 items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs text-primary-foreground"><span>{dateRange.from || dateRange.to ? `${dateRange.from || "البداية"} — ${dateRange.to || "النهاية"} · ` : ""}{sort === "oldest" ? "الأقدم أولًا" : "الأحدث أولًا"}</span><X className="h-3 w-3" /></button>}
        <span aria-live="polite" aria-atomic="true" className="mr-auto shrink-0 text-[10px] text-white/40">{filtered.length} عنصر</span>
      </div>

      <div className="flex items-center gap-2 px-3 pb-3">
        <label htmlFor="gallery-album-filter" className="text-xs text-white/70">الألبوم</label>
        <select
          id="gallery-album-filter"
          value={album === undefined ? "all" : album === null ? "unfiled" : `album:${album}`}
          onChange={event => {
            const value = event.target.value;
            setAlbum(value === "all" ? undefined : value === "unfiled" ? null : value.slice(6));
          }}
          className="min-w-0 flex-1 rounded-xl bg-background px-3 py-2 text-xs text-white ring-1 ring-white/20 focus:ring-primary"
        >
          <option value="all">كل الألبومات</option>
          <option value="unfiled">بدون ألبوم</option>
          {typeof album === "string" && !albums.includes(album) && <option value={`album:${album}`}>{album} (فارغ)</option>}
          {albums.map(name => <option key={name} value={`album:${name}`}>{name}</option>)}
        </select>
        <button type="button" onClick={() => setShowDateOptions(true)} aria-label="التاريخ والترتيب" aria-pressed={hasDateOptions}
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${hasDateOptions ? "bg-primary text-primary-foreground" : "bg-white/10 text-white"}`}><CalendarRange className="h-5 w-5" /></button>
        <button type="button" onClick={() => setShowAlbums(true)} aria-label="إدارة الألبومات"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white"><FolderCog className="h-5 w-5" /></button>
        <button type="button" onClick={() => setShowBackup(true)} aria-label="نسخ تنظيم المعرض واستعادته"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white"><ArchiveRestore className="h-5 w-5" /></button>
      </div>

      {selecting && <GalleryBulkActions count={selectedIds.length} matchingCount={filtered.length} albums={lib.albums}
        onTags={() => setShowSelectedTags(true)}
        onExport={() => { if (selectedIds.length) setExportTargets(filtered.filter(capture => selected.has(capture.id))); }}
        onSelectAll={() => setSelected(new Set(filtered.map(capture => capture.id)))} onClear={() => setSelected(new Set())} onUpdate={updateSelected} />}
      {lib.error && <p role="alert" className="mx-3 my-2 rounded-xl bg-destructive/15 p-3 text-xs text-white">{lib.error}</p>}
      {notice && <p role="status" className="mx-3 my-2 text-xs text-primary">{notice}</p>}

      <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {groups.length === 0 && (
          <div className="py-16 text-center text-sm text-white/40">
            <p>لا توجد عناصر مطابقة</p>
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="glass-chip mt-3 rounded-full px-3 py-1.5 text-xs font-semibold text-white/80"
              >
                مسح البحث
              </button>
            )}
          </div>
        )}
        {groups.map(([key, items]) => (
          <section key={key} className="mb-5">
            <h2 className="sticky top-0 z-10 bg-background/90 py-2 text-xs font-bold text-white/70 backdrop-blur">
              {galleryDayLabel(key)}
            </h2>
            <div className="grid grid-cols-3 gap-1.5">
              {items.map((c) => {
                const e = lib.entry(c.id);
                return (
                  <button
                    key={c.id}
                    onClick={() => {
                      if (!selecting) { onOpen(c, currentQuery); return; }
                      setSelected(current => {
                        const next = new Set(current);
                        if (next.has(c.id)) next.delete(c.id); else next.add(c.id);
                        return next;
                      });
                      setNotice(null);
                    }}
                    role={selecting ? "checkbox" : undefined}
                    aria-checked={selecting ? selected.has(c.id) : undefined}
                    aria-label={`${c.type === "photo" ? "صورة" : "فيديو"} · ${c.filter} · ${new Date(c.createdAt).toLocaleString("ar")}`}
                    className={`relative aspect-square overflow-hidden rounded-lg bg-white/5 ${selecting && selected.has(c.id) ? "ring-2 ring-primary ring-inset" : ""}`}
                  >
                    {c.type === "photo" ? (
                      <img src={c.url} alt="" loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <video src={c.url} muted preload="none" className="h-full w-full object-cover" />
                    )}
                    {c.type === "video" && (
                      <Video className="absolute bottom-1 right-1 h-3.5 w-3.5 text-white drop-shadow" />
                    )}
                    {e.favorite && (
                      <Star className="absolute top-1 right-1 h-3.5 w-3.5 fill-primary text-primary" />
                    )}
                    {selecting && <span className="absolute top-1 left-1 rounded bg-black/70 p-0.5 text-white">
                      {selected.has(c.id) ? <CheckSquare className="h-5 w-5 text-primary" /> : <Square className="h-5 w-5" />}
                    </span>}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {exportTargets && <ExportCenter captures={exportTargets} onClose={() => setExportTargets(null)} />}
      {showDateOptions && <GalleryDateOptions range={dateRange} sort={sort} onClose={() => setShowDateOptions(false)} onApply={(range, order) => { setDateRange(range); setSort(order); setShowDateOptions(false); }} />}
      {showSelectedTags && <SelectedTagEditor ids={selectedIds} onClose={() => setShowSelectedTags(false)} onApplied={summary => setNotice(`تم تعديل وسوم ${summary.affected} لقطة`)} />}
      {showExportTasks && <ExportTasks onClose={() => setShowExportTasks(false)} />}
      {showBackup && <GalleryBackup captures={captures} onClose={() => setShowBackup(false)} />}
      {showAlbums && <AlbumManager captures={captures} initialAlbum={typeof album === "string" ? album : undefined} onClose={() => setShowAlbums(false)} onChanged={(source, target) => {
        if (album === source) setAlbum(target);
        setSelected(new Set());
      }} />}
      {showTags && <TagManager captures={captures} initialTag={tag} onClose={() => setShowTags(false)} onView={value => { setTag(value); setShowTags(false); }} onChanged={(source, target) => {
        if (tag === source) setTag(target ?? undefined);
        setSelected(new Set()); setNotice(null);
      }} />}
      <div className="shrink-0 px-3 py-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <Button type="button" variant="camera" aria-label="مساحة التخزين" onClick={event => { storageOpenerRef.current = event.currentTarget; setShowStorage(true); }} className="h-auto min-h-10 w-full gap-2 whitespace-normal rounded-xl bg-camera-control px-3 py-2 text-xs">
          <HardDrive className="size-4 shrink-0" /><span className="min-w-0">مساحة التخزين · {storage.loading ? "جارٍ قراءة التقدير…" : storage.estimate?.status === "ready" ? <bdi>{formatStorageBytes(storage.estimate.usage)} / {formatStorageBytes(storage.estimate.quota)}</bdi> : "التقدير غير متاح"}</span>
        </Button>
      </div>
      {showStorage && <GalleryStorage captures={captures} matches={filtered} storage={storage} returnFocus={storageOpenerRef.current} onClose={() => setShowStorage(false)} />}
    </div>
  );
}

