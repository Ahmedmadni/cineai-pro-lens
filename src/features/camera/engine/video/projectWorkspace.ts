// Milestone 4 — Project workspace.
// A project is a searchable collection of media, edits, LUTs, metadata,
// exports and history. Persistence uses localStorage for MVP; the surface
// is intentionally storage-agnostic so it can migrate to IndexedDB or
// cloud sync without changing consumers.

export type ProjectMediaRef = { id: string; kind: "photo" | "video"; url: string; thumb?: string; createdAt: number };
export type ProjectEdit = { id: string; targetId: string; kind: string; params: Record<string, unknown>; createdAt: number };
export type ProjectExport = { id: string; targetId: string; format: string; createdAt: number };
export type ProjectHistoryEntry = { at: number; action: string; detail?: string };

export type Project = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  tags: string[];
  media: ProjectMediaRef[];
  edits: ProjectEdit[];
  luts: string[];
  exports: ProjectExport[];
  history: ProjectHistoryEntry[];
  version: number;
};

const KEY = "cineai:projects:v1";

function readAll(): Project[] {
  if (typeof localStorage === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
}
function writeAll(p: Project[]) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* quota */ } }

export const ProjectWorkspace = {
  list(): Project[] { return readAll().sort((a, b) => b.updatedAt - a.updatedAt); },
  get(id: string): Project | null { return readAll().find((p) => p.id === id) ?? null; },
  create(name: string, tags: string[] = []): Project {
    const p: Project = {
      id: crypto.randomUUID(), name,
      createdAt: Date.now(), updatedAt: Date.now(),
      tags, media: [], edits: [], luts: [], exports: [],
      history: [{ at: Date.now(), action: "created" }],
      version: 1,
    };
    writeAll([p, ...readAll()]);
    return p;
  },
  update(id: string, patch: Partial<Project>) {
    const all = readAll();
    const i = all.findIndex((p) => p.id === id);
    if (i < 0) return;
    const next: Project = { ...all[i], ...patch, updatedAt: Date.now(), version: all[i].version + 1 };
    next.history = [...(all[i].history ?? []), { at: Date.now(), action: "updated" }].slice(-50);
    all[i] = next; writeAll(all);
  },
  addMedia(id: string, m: ProjectMediaRef) {
    const p = this.get(id); if (!p) return;
    this.update(id, { media: [m, ...p.media] });
  },
  addExport(id: string, e: ProjectExport) {
    const p = this.get(id); if (!p) return;
    this.update(id, { exports: [e, ...p.exports] });
  },
  remove(id: string) { writeAll(readAll().filter((p) => p.id !== id)); },
  search(q: string): Project[] {
    const s = q.trim().toLowerCase(); if (!s) return this.list();
    return this.list().filter((p) => p.name.toLowerCase().includes(s) || p.tags.some((t) => t.toLowerCase().includes(s)));
  },
};
