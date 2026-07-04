// Wave C2 — Sidecar metadata storage.
// Persists per-capture metadata to localStorage keyed by captureId.
import type { CaptureMetadata } from "./schema";

const KEY = "cineai:meta:v1";

type Store = Record<string, CaptureMetadata>;

function read(): Store {
  if (typeof localStorage === "undefined") return {};
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; }
}
function write(s: Store) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* quota */ }
}

export const MetadataStore = {
  get(id: string): CaptureMetadata | null { return read()[id] ?? null; },
  put(meta: CaptureMetadata) { const s = read(); s[meta.captureId] = meta; write(s); },
  update(id: string, patch: Partial<CaptureMetadata>) {
    const s = read(); if (!s[id]) return;
    s[id] = { ...s[id], ...patch }; write(s);
  },
  remove(id: string) { const s = read(); delete s[id]; write(s); },
  exportJson(id: string): string | null {
    const m = this.get(id); return m ? JSON.stringify(m, null, 2) : null;
  },
};
