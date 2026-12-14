// Metadata only; capture Blobs remain in the separate local repository.
const KEY = "cineai:gallery:v1";

export type GalleryEntry = { favorite: boolean; tags: string[]; album: string | null };
export type GalleryEntries = Record<string, GalleryEntry>;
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

export const GalleryStore = {
  all: () => read(),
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

