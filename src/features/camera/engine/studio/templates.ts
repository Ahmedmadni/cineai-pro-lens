// Milestone 5 — Creative templates.
// Reusable templates for photo/video styles, LUT combos, export presets
// and social formats. Persisted in localStorage; shape is portable so
// exports can move to cloud sync later.

export type TemplateKind = "photo-style" | "video-style" | "lut-combo" | "export-preset" | "social-format";

export type Template = {
  id: string;
  name: string;
  kind: TemplateKind;
  createdAt: number;
  updatedAt: number;
  tags: string[];
  data: Record<string, unknown>;
  favorite?: boolean;
};

const KEY = "cineai:studio:templates:v1";

function readAll(): Template[] {
  if (typeof localStorage === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
}
function writeAll(list: Template[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* quota */ }
}

export const Templates = {
  list(): Template[] { return readAll().sort((a, b) => b.updatedAt - a.updatedAt); },
  byKind(kind: TemplateKind) { return this.list().filter((t) => t.kind === kind); },
  save(input: Omit<Template, "id" | "createdAt" | "updatedAt">): Template {
    const t: Template = {
      ...input, id: crypto.randomUUID(),
      createdAt: Date.now(), updatedAt: Date.now(),
    };
    writeAll([t, ...readAll()]); return t;
  },
  update(id: string, patch: Partial<Template>) {
    const all = readAll();
    const i = all.findIndex((t) => t.id === id); if (i < 0) return;
    all[i] = { ...all[i], ...patch, updatedAt: Date.now() };
    writeAll(all);
  },
  toggleFavorite(id: string) {
    const t = readAll().find((x) => x.id === id); if (!t) return;
    this.update(id, { favorite: !t.favorite });
  },
  remove(id: string) { writeAll(readAll().filter((t) => t.id !== id)); },
  export(id: string): string | null {
    const t = readAll().find((x) => x.id === id); return t ? JSON.stringify(t) : null;
  },
  import(json: string): Template | null {
    try {
      const parsed = JSON.parse(json) as Template;
      return this.save({ name: parsed.name, kind: parsed.kind, tags: parsed.tags ?? [], data: parsed.data });
    } catch { return null; }
  },
};
