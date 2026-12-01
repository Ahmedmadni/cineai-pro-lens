// Wave C2 — LUT persistence + registry.
// Runtime LUT data (Float32Array) lives in memory. Only lightweight metadata
// (id, name, format, size, category) is persisted to localStorage — the full
// grid is too large. Imported LUTs are re-parsed from the original text
// stored alongside their entry.
import type { Lut } from "./types";
import { BUILTIN_LUTS } from "./presets";
import { parseCube } from "./parseCube";
import { parse3dl } from "./parse3dl";
import { decodePersistedLuts, type PersistedLut } from "./persistedLut";

const STORAGE_KEY = "cineai:luts:v1";

export class LutStore {
  private luts = new Map<string, Lut>();
  private listeners = new Set<() => void>();

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private notify() { for (const listener of this.listeners) { try { listener(); } catch { /* A UI listener must not turn a committed write into a reported failure. */ } } }

  constructor() {
    for (const l of BUILTIN_LUTS) this.luts.set(l.id, l);
    this.hydrate();
  }

  list(): Lut[] { return [...this.luts.values()]; }
  get(id: string | null): Lut | null { return id ? this.luts.get(id) ?? null : null; }

  import(text: string, name: string, format: "cube" | "3dl", category?: string): Lut {
    const lut = format === "cube" ? parseCube(text, name) : parse3dl(text, name);
    if (category) lut.category = category;
    // Persist first: never present an import as durable if local storage rejected it.
    this.persist(lut, text);
    this.luts.set(lut.id, lut);
    this.notify();
    return lut;
  }

  remove(id: string) {
    const l = this.luts.get(id);
    if (!l || l.builtIn) return;
    const raw = this.readPersisted(true).filter((p) => p.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(raw));
    this.luts.delete(id);
    this.notify();
  }

  private persist(lut: Lut, source: string) {
    const arr = this.readPersisted(true);
    if (arr.some(p => p.id === lut.id) || this.luts.has(lut.id)) throw new Error("معرف LUT مكرر");
    arr.push({
      id: lut.id, name: lut.name, format: lut.format,
      category: lut.category, source, createdAt: lut.createdAt,
    });
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(arr)); }
    catch { throw new Error("تعذر حفظ LUT محليًا؛ تحقق من مساحة التخزين"); }
  }

  private readPersisted(strict = false): PersistedLut[] {
    try {
      return decodePersistedLuts(localStorage.getItem(STORAGE_KEY), strict);
    } catch {
      if (strict) throw new Error("تعذر قراءة مكتبة LUT بأمان؛ لم تُعدّل البيانات القديمة");
      return [];
    }
  }

  private hydrate() {
    for (const p of this.readPersisted()) {
      try {
        const lut = p.format === "cube" ? parseCube(p.source, p.name) : parse3dl(p.source, p.name);
        if (this.luts.has(p.id)) continue;
        lut.id = p.id; lut.category = p.category; lut.createdAt = p.createdAt;
        this.luts.set(lut.id, lut);
      } catch { /* skip corrupt */ }
    }
  }
}

let singleton: LutStore | null = null;
export function getLutStore(): LutStore {
  if (!singleton) singleton = new LutStore();
  return singleton;
}
