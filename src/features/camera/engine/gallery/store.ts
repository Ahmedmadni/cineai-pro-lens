// Metadata only; capture Blobs remain in the separate local repository.
const KEY = "cineai:gallery:v1";

export type GalleryEntry = { favorite: boolean; tags: string[]; album: string | null };
export type GalleryEntries = Record<string, GalleryEntry>;
export type GalleryRestoreMode = "merge" | "replace";
export type GalleryRestoreSummary = { matched: number; skipped: number; changed: number };
export type AlbumChangeMode = "rename" | "merge" | "unfile";
export type AlbumChangeSummary = { affected: number; target: string | null; existingInTarget: number };
export type TagChangeMode = "rename" | "merge" | "remove";
export type TagChangeSummary = { affected: number; target: string | null; existingInTarget: number; overlap: number };
export type SelectedTagMode = "add" | "remove";
export type SelectedTagSummary = { selected: number; affected: number; unchanged: number };
export const MAX_GALLERY_BACKUP_ENTRIES = 10_000;
type Listener = (entries: GalleryEntries) => void;
const listeners = new Set<Listener>();
export const emptyEntry = (): GalleryEntry => ({ favorite: false, tags: [], album: null });

function validEntry(value: unknown): value is GalleryEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as GalleryEntry;
  return typeof entry.favorite === "boolean" && Array.isArray(entry.tags) &&
    entry.tags.every(tag => typeof tag === "string") &&
    (entry.album === null || typeof entry.album === "string");
}

function normalize(entry: GalleryEntry): GalleryEntry {
  return { favorite: entry.favorite, tags: [...new Set(entry.tags.map(tag => tag.trim()).filter(Boolean))],
    album: entry.album?.trim() || null };
}

export function parseGalleryEntry(value: unknown): GalleryEntry {
  if (!validEntry(value)) throw new Error("بيانات تنظيم المعرض غير صالحة");
  return normalize(value);
}

export function validateGalleryEntries(value: unknown): GalleryEntries {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("ملف تنظيم المعرض غير صالح");
  const rows = Object.entries(value);
  if (rows.length > MAX_GALLERY_BACKUP_ENTRIES) throw new Error("تجاوز الملف الحد الأقصى لسجلات التنظيم");
  const result: GalleryEntries = Object.create(null);
  for (const [id, entry] of rows) {
    if (!id) throw new Error("معرف اللقطة غير صالح");
    result[id] = parseGalleryEntry(entry);
  }
  return result;
}

function read(strict = false): GalleryEntries {
  const result: GalleryEntries = Object.create(null);
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid gallery metadata");
    for (const [id, entry] of Object.entries(raw)) {
      if (!id || !validEntry(entry)) {
        if (strict) throw new Error("Invalid gallery entry");
        continue;
      }
      result[id] = normalize(entry);
    }
    return result;
  } catch {
    if (strict) throw new Error("تعذر قراءة تنظيم المعرض. لم يتم تعديل البيانات المحفوظة.");
    return result;
  }
}

function write(entries: GalleryEntries) {
  try { localStorage.setItem(KEY, JSON.stringify(entries)); }
  catch { throw new Error("تعذر حفظ تنظيم المعرض. تحقق من مساحة التخزين وأعد المحاولة."); }
  // Notify only after a successful write. One consumer cannot break another.
  for (const fn of listeners) { try { fn(read()); } catch { /* committed already */ } }
}

function update(id: string, change: (current: GalleryEntry) => GalleryEntry) {
  if (!id) throw new Error("معرف اللقطة غير صالح");
  const entries = read(true);
  const next = change(entries[id] ?? emptyEntry());
  if (!validEntry(next)) throw new Error("بيانات تنظيم المعرض غير صالحة");
  entries[id] = normalize(next);
  write(entries);
}

function restorePlan(imported: GalleryEntries, captureIds: readonly string[], mode: GalleryRestoreMode) {
  if (mode !== "merge" && mode !== "replace") throw new Error("طريقة الاستعادة غير صالحة");
  const incoming = validateGalleryEntries(imported);
  const entries = read(true);
  const available = new Set(captureIds);
  let matched = 0, changed = 0;
  for (const [id, entry] of Object.entries(incoming)) {
    if (!available.has(id)) continue;
    matched++;
    const current = entries[id] ?? emptyEntry();
    const next = mode === "replace" ? entry : {
      favorite: current.favorite || entry.favorite,
      tags: [...new Set([...current.tags, ...entry.tags])],
      album: current.album ?? entry.album,
    };
    if (JSON.stringify(current) !== JSON.stringify(next)) {
      entries[id] = next;
      changed++;
    }
  }
  return { entries, summary: { matched, skipped: Object.keys(incoming).length - matched, changed } };
}

function albumChangePlan(source: string, target: string | null, mode: AlbumChangeMode) {
  if (!["rename", "merge", "unfile"].includes(mode)) throw new Error("عملية الألبوم غير صالحة");
  if (typeof source !== "string" || !source.trim()) throw new Error("اختر الألبوم المصدر");
  const from = source.trim();
  if (mode === "unfile" ? target !== null : typeof target !== "string" || !target.trim()) throw new Error("اختر اسم وجهة صالحًا");
  const to = mode === "unfile" ? null : target!.trim();
  const entries = read(true);
  const ids = Object.keys(entries).filter(id => entries[id].album === from);
  if (!ids.length) throw new Error("الألبوم المصدر لم يعد موجودًا. راجع الألبومات الحالية.");
  const existingInTarget = to ? Object.values(entries).filter(entry => entry.album === to).length : 0;
  if (to === from) return { entries, summary: { affected: 0, target: to, existingInTarget } };
  if (mode === "rename" && existingInTarget) throw new Error("يوجد ألبوم بهذا الاسم. اختر عملية دمج الألبومات.");
  if (mode === "merge" && !existingInTarget) throw new Error("ألبوم الوجهة لم يعد موجودًا. اختر ألبومًا حاليًا.");
  for (const id of ids) entries[id] = { ...entries[id], album: to };
  return { entries, summary: { affected: ids.length, target: to, existingInTarget } };
}

function tagChangePlan(source: string, target: string | null, mode: TagChangeMode) {
  if (!["rename", "merge", "remove"].includes(mode)) throw new Error("عملية الوسم غير صالحة");
  if (typeof source !== "string" || !source.trim()) throw new Error("اختر الوسم المصدر");
  const from = source.trim();
  if (mode === "remove" ? target !== null : typeof target !== "string" || !target.trim()) throw new Error("اختر اسم وجهة صالحًا");
  const to = mode === "remove" ? null : target!.trim();
  const entries = read(true);
  const ids = Object.keys(entries).filter(id => entries[id].tags.includes(from));
  if (!ids.length) throw new Error("الوسم المصدر لم يعد موجودًا. راجع الوسوم الحالية.");
  const existingInTarget = to ? Object.values(entries).filter(entry => entry.tags.includes(to)).length : 0;
  const overlap = to ? ids.filter(id => entries[id].tags.includes(to)).length : 0;
  if (to === from) return { entries, summary: { affected: 0, target: to, existingInTarget, overlap } };
  if (mode === "rename" && existingInTarget) throw new Error("يوجد وسم بهذا الاسم. اختر عملية دمج الوسوم.");
  if (mode === "merge" && !existingInTarget) throw new Error("وسم الوجهة لم يعد موجودًا. اختر وسمًا حاليًا.");
  for (const id of ids) {
    const tags = to === null ? entries[id].tags.filter(tag => tag !== from) : [...new Set(entries[id].tags.map(tag => tag === from ? to : tag))];
    entries[id] = { ...entries[id], tags };
  }
  return { entries, summary: { affected: ids.length, target: to, existingInTarget, overlap } };
}

function selectedTagPlan(ids: readonly string[], tag: string, mode: SelectedTagMode) {
  if (mode !== "add" && mode !== "remove") throw new Error("عملية الوسم غير صالحة");
  if (!Array.isArray(ids) || ids.some(id => typeof id !== "string" || !id)) throw new Error("معرف اللقطة غير صالح");
  if (typeof tag !== "string" || !tag.trim()) throw new Error("اكتب وسمًا صالحًا");
  const value = tag.trim();
  const unique = [...new Set(ids)];
  const entries = read(true);
  let affected = 0;
  for (const id of unique) {
    const current = entries[id] ?? emptyEntry();
    const hasTag = current.tags.includes(value);
    if (mode === "add" ? hasTag : !hasTag) continue;
    entries[id] = { ...current, tags: mode === "add" ? [...current.tags, value] : current.tags.filter(item => item !== value) };
    affected++;
  }
  return { entries, summary: { selected: unique.length, affected, unchanged: unique.length - affected } };
}

export const GalleryStore = {
  all: () => read(),
  snapshot: () => read(true),
  previewSelectedTagChange(ids: readonly string[], tag: string, mode: SelectedTagMode): SelectedTagSummary {
    return selectedTagPlan(ids, tag, mode).summary;
  },
  changeSelectedTag(ids: readonly string[], tag: string, mode: SelectedTagMode): SelectedTagSummary {
    const plan = selectedTagPlan(ids, tag, mode);
    if (plan.summary.affected) write(plan.entries);
    return plan.summary;
  },
  previewTagChange(source: string, target: string | null, mode: TagChangeMode): TagChangeSummary {
    return tagChangePlan(source, target, mode).summary;
  },
  changeTag(source: string, target: string | null, mode: TagChangeMode): TagChangeSummary {
    const plan = tagChangePlan(source, target, mode);
    if (plan.summary.affected) write(plan.entries);
    return plan.summary;
  },
  previewAlbumChange(source: string, target: string | null, mode: AlbumChangeMode): AlbumChangeSummary {
    return albumChangePlan(source, target, mode).summary;
  },
  changeAlbum(source: string, target: string | null, mode: AlbumChangeMode): AlbumChangeSummary {
    // Re-read all album records at commit; never scope a rename to a search result.
    const plan = albumChangePlan(source, target, mode);
    if (plan.summary.affected) write(plan.entries);
    return plan.summary;
  },
  previewRestore(imported: GalleryEntries, captureIds: readonly string[], mode: GalleryRestoreMode): GalleryRestoreSummary {
    return restorePlan(imported, captureIds, mode).summary;
  },
  restore(imported: GalleryEntries, captureIds: readonly string[], mode: GalleryRestoreMode): GalleryRestoreSummary {
    // Re-read/recompute at commit time so edits after the preview are retained by merge mode.
    const plan = restorePlan(imported, captureIds, mode);
    if (plan.summary.changed) write(plan.entries);
    return plan.summary;
  },
  get: (id: string): GalleryEntry => read()[id] ?? emptyEntry(),
  set(id: string, patch: Partial<GalleryEntry>) { update(id, current => ({ ...current, ...patch })); },
  setMany(ids: readonly string[], patch: Partial<GalleryEntry>) {
    if (ids.length === 0) return;
    const unique = [...new Set(ids)];
    if (unique.some(id => typeof id !== "string" || !id)) throw new Error("معرف اللقطة غير صالح");
    const entries = read(true);
    // Validate the entire batch before the single durable write/notification.
    for (const id of unique) {
      const next = { ...(entries[id] ?? emptyEntry()), ...patch };
      if (!validEntry(next)) throw new Error("بيانات تنظيم المعرض غير صالحة");
      entries[id] = normalize(next);
    }
    write(entries);
  },
  toggleFavorite(id: string) { update(id, current => ({ ...current, favorite: !current.favorite })); },
  addTag(id: string, tag: string) {
    const trimmed = tag.trim();
    if (!trimmed) return;
    update(id, current => ({ ...current, tags: [...current.tags, trimmed] }));
  },
  removeTag(id: string, tag: string) {
    update(id, current => ({ ...current, tags: current.tags.filter(value => value !== tag.trim()) }));
  },
  remove(id: string) {
    const entries = read(true);
    delete entries[id];
    write(entries);
  },
  albums(): string[] {
    return [...new Set(Object.values(read()).flatMap(entry => entry.album ? [entry.album] : []))].sort();
  },
  subscribe(fn: Listener) {
    listeners.add(fn);
    fn(read());
    const onStorage = (event: StorageEvent) => {
      if (event.key === KEY || event.key === null) { try { fn(read()); } catch { /* subscriber isolation */ } }
    };
    if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(fn);
      if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
    };
  },
};

