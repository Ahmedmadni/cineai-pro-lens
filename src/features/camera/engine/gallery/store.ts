// Wave C3 — Gallery library store.
// Persists per-capture library state (favorites, tags, albums) in
// localStorage. Blobs stay in memory / MediaStore; this is metadata only.

const KEY = "cineai:gallery:v1";

export type GalleryEntry = {
  favorite: boolean;
  tags: string[];
  album: string | null;
};

type Store = Record<string, GalleryEntry>;

type Listener = (s: Store) => void;

const listeners = new Set<Listener>();

function read(): Store {
  if (typeof localStorage === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Store;
  } catch {
    return {};
  }
}

function write(s: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* quota */
  }
  for (const fn of listeners) {
    try {
      fn(s);
    } catch {
      /* ignore */
    }
  }
}

export const emptyEntry = (): GalleryEntry => ({ favorite: false, tags: [], album: null });

export const GalleryStore = {
  all(): Store {
    return read();
  },
  get(id: string): GalleryEntry {
    return read()[id] ?? emptyEntry();
  },
  set(id: string, patch: Partial<GalleryEntry>) {
    const s = read();
    s[id] = { ...(s[id] ?? emptyEntry()), ...patch };
    write(s);
  },
  toggleFavorite(id: string) {
    const cur = this.get(id);
    this.set(id, { favorite: !cur.favorite });
  },
  addTag(id: string, tag: string) {
    const cur = this.get(id);
    if (!tag.trim() || cur.tags.includes(tag)) return;
    this.set(id, { tags: [...cur.tags, tag.trim()] });
  },
  removeTag(id: string, tag: string) {
    const cur = this.get(id);
    this.set(id, { tags: cur.tags.filter((t) => t !== tag) });
  },
  remove(id: string) {
    const s = read();
    delete s[id];
    write(s);
  },
  albums(): string[] {
    const s = read();
    return [...new Set(Object.values(s).map((e) => e.album).filter(Boolean) as string[])].sort();
  },
  subscribe(fn: Listener) {
    listeners.add(fn);
    fn(read());
    return () => {
      listeners.delete(fn);
    };
  },
};
