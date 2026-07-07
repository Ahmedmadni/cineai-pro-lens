// Milestone 5 — AI Asset Library.
// Centralized organization for presets, LUTs, templates, captions,
// music placeholders and thumbnail concepts. Search + tags + favorites.

export type AssetKind =
  | "preset" | "lut" | "template" | "caption" | "music" | "thumbnail";

export type Asset = {
  id: string;
  kind: AssetKind;
  name: string;
  tags: string[];
  createdAt: number;
  favorite?: boolean;
  payload: Record<string, unknown>;
};

const KEY = "cineai:studio:assets:v1";

function readAll(): Asset[] {
  if (typeof localStorage === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
}
function writeAll(list: Asset[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* quota */ }
}

export const AssetLibrary = {
  list(): Asset[] { return readAll().sort((a, b) => b.createdAt - a.createdAt); },
  add(input: Omit<Asset, "id" | "createdAt">): Asset {
    const a: Asset = { ...input, id: crypto.randomUUID(), createdAt: Date.now() };
    writeAll([a, ...readAll()]); return a;
  },
  remove(id: string) { writeAll(readAll().filter((a) => a.id !== id)); },
  toggleFavorite(id: string) {
    const all = readAll();
    const i = all.findIndex((a) => a.id === id); if (i < 0) return;
    all[i] = { ...all[i], favorite: !all[i].favorite };
    writeAll(all);
  },
  search(q: string, kind?: AssetKind): Asset[] {
    const s = q.trim().toLowerCase();
    return this.list().filter((a) => {
      if (kind && a.kind !== kind) return false;
      if (!s) return true;
      return a.name.toLowerCase().includes(s) || a.tags.some((t) => t.toLowerCase().includes(s));
    });
  },
  favorites(): Asset[] { return this.list().filter((a) => a.favorite); },
};
