import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GalleryStore, emptyEntry, type GalleryEntries, type GalleryRestoreMode } from "./store";
import { MAX_GALLERY_BACKUP_BYTES, parseGalleryBackup, readGalleryBackup, serializeGalleryBackup } from "./backup";

const KEY = "cineai:gallery:v1";
const data = new Map<string, string>();
const storage = { getItem: (key: string) => data.get(key) ?? null,
  setItem: vi.fn((key: string, value: string) => { data.set(key, value); }) };
beforeEach(() => { data.clear(); storage.setItem.mockReset().mockImplementation((key, value) => { data.set(key, value); }); vi.stubGlobal("localStorage", storage); });
afterEach(() => vi.unstubAllGlobals());
const entry = (album: string | null = null) => ({ ...emptyEntry(), album });

describe("gallery organization files", () => {
  it("round-trips versioned Arabic metadata with normalized tags and reserved IDs", () => {
    const original = JSON.parse('{"one":{"favorite":true,"tags":[" عمارة ","عمارة"],"album":" الرياض "},"__proto__":{"favorite":false,"tags":[],"album":null}}');
    const text = serializeGalleryBackup(original, 0);
    const result = parseGalleryBackup(text);
    expect(JSON.parse(text)).toMatchObject({ app: "cineai-camera-pro", version: 1, kind: "gallery-organization", exportedAt: "1970-01-01T00:00:00.000Z" });
    expect(result.entries.one).toEqual({ favorite: true, tags: ["عمارة"], album: "الرياض" });
    expect(result.entries.__proto__).toEqual(emptyEntry());
    expect(Object.getPrototypeOf(result.entries)).toBeNull();
    expect(result.legacy).toBe(false);
    expect(original.one.album).toBe(" الرياض ");
  });

  it("accepts legacy smart-archive files, including IDs named app and entries", () => {
    const result = parseGalleryBackup(JSON.stringify({ app: entry("قديم"), entries: entry("عمل") }));
    expect(result.legacy).toBe(true);
    expect(result.exportedAt).toBeNull();
    expect(result.entries.app.album).toBe("قديم");
  });

  it.each(["{broken", "null", "[]", "42", '{"one":{"favorite":true,"tags":null,"album":null}}'])("rejects invalid files without writing storage: %s", text => {
    expect(() => parseGalleryBackup(text)).toThrow();
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it.each([{ app: "other" }, { version: 2 }, { kind: "other" }, { exportedAt: "bad" }])("rejects incompatible envelopes %s", patch => {
    const value = { ...JSON.parse(serializeGalleryBackup({ one: entry() })), ...patch };
    expect(() => parseGalleryBackup(JSON.stringify(value))).toThrow("غير مدعوم");
  });

  it("checks file byte size before reading and counts UTF-8 bytes rather than characters", async () => {
    const text = vi.fn(async () => "{}");
    await expect(readGalleryBackup({ size: MAX_GALLERY_BACKUP_BYTES + 1, text })).rejects.toThrow();
    await expect(readGalleryBackup({ size: 0, text })).rejects.toThrow();
    expect(text).not.toHaveBeenCalled();
    expect(() => parseGalleryBackup("ع".repeat(MAX_GALLERY_BACKUP_BYTES / 2 + 1))).toThrow("2 ميجابايت");
  });

  it("rejects an excessive record count and accepts an optional UTF-8 BOM", () => {
    const entries = Object.fromEntries(Array.from({ length: 10_001 }, (_, i) => [String(i), entry()]));
    expect(() => parseGalleryBackup(JSON.stringify(entries))).toThrow("الحد الأقصى");
    expect(parseGalleryBackup("\uFEFF" + JSON.stringify({ one: entry() })).entries.one).toEqual(entry());
  });
});

describe("gallery restore ownership", () => {
  it("previews without writes, then merges matched captures in one durable write", () => {
    GalleryStore.set("one", { favorite: true, tags: ["قديم"], album: "حالي" });
    GalleryStore.set("outside", { album: "يبقى" });
    storage.setItem.mockClear();
    const incoming: GalleryEntries = { one: { favorite: false, tags: ["جديد", "قديم"], album: "مستورد" }, two: { ...entry("ثان"), favorite: true }, missing: entry("غائب") };
    expect(GalleryStore.previewRestore(incoming, ["one", "two"], "merge")).toEqual({ matched: 2, skipped: 1, changed: 2 });
    expect(storage.setItem).not.toHaveBeenCalled();
    const listener = vi.fn();
    const unsubscribe = GalleryStore.subscribe(listener);
    listener.mockClear();
    try {
      expect(GalleryStore.restore(incoming, ["one", "two"], "merge")).toEqual({ matched: 2, skipped: 1, changed: 2 });
      expect(storage.setItem).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledTimes(1);
      expect(GalleryStore.get("one")).toEqual({ favorite: true, tags: ["قديم", "جديد"], album: "حالي" });
      expect(GalleryStore.get("two").favorite).toBe(true);
      expect(GalleryStore.get("outside").album).toBe("يبقى");
      expect(GalleryStore.all()).not.toHaveProperty("missing");
    } finally { unsubscribe(); }
  });

  it("replaces all fields only for matching IDs, including false favorites and null albums", () => {
    GalleryStore.set("one", { favorite: true, tags: ["قديم"], album: "حالي" });
    GalleryStore.set("two", { album: "يبقى" });
    GalleryStore.restore({ one: entry(), missing: entry("غائب") }, ["one", "two"], "replace");
    expect(GalleryStore.get("one")).toEqual(entry());
    expect(GalleryStore.get("two").album).toBe("يبقى");
    expect(GalleryStore.all()).not.toHaveProperty("missing");
  });

  it("recomputes merge against edits made after preview", () => {
    const incoming = { one: { ...entry("مستورد"), tags: ["مستورد"] } };
    GalleryStore.previewRestore(incoming, ["one"], "merge");
    GalleryStore.set("one", { tags: ["تعديل متأخر"], album: "تعديل حالي" });
    GalleryStore.restore(incoming, ["one"], "merge");
    expect(GalleryStore.get("one")).toEqual({ favorite: false, tags: ["تعديل متأخر", "مستورد"], album: "تعديل حالي" });
  });

  it("retains the complete current store and emits nothing after a quota failure", () => {
    GalleryStore.setMany(["one", "two"], { album: "قديم" });
    const before = data.get(KEY);
    const listener = vi.fn();
    const unsubscribe = GalleryStore.subscribe(listener);
    listener.mockClear();
    storage.setItem.mockImplementation(() => { throw new Error("quota"); });
    try {
      expect(() => GalleryStore.restore({ one: entry("جديد"), two: entry("جديد") }, ["one", "two"], "replace")).toThrow("تعذر حفظ");
      expect(data.get(KEY)).toBe(before);
      expect(listener).not.toHaveBeenCalled();
    } finally { unsubscribe(); }
  });

  it("does not export a misleading partial snapshot or overwrite corrupt current storage", () => {
    const raw = '{"bad":42}';
    data.set(KEY, raw);
    expect(() => GalleryStore.snapshot()).toThrow("تعذر قراءة");
    expect(() => GalleryStore.restore({ one: entry() }, ["one"], "replace")).toThrow("تعذر قراءة");
    expect(data.get(KEY)).toBe(raw);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("performs no write for unmatched or unchanged records and validates every imported record", () => {
    expect(GalleryStore.restore({ one: entry() }, ["one"], "merge")).toEqual({ matched: 1, skipped: 0, changed: 0 });
    expect(GalleryStore.restore({ one: entry("data") }, ["two"], "replace")).toEqual({ matched: 0, skipped: 1, changed: 0 });
    const bad = { one: entry(), missing: { favorite: true, tags: [7], album: null } } as unknown as GalleryEntries;
    expect(() => GalleryStore.restore(bad, ["one"], "merge")).toThrow();
    expect(() => GalleryStore.restore({ one: entry() }, ["one"], "invalid" as GalleryRestoreMode)).toThrow();
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("restores reserved IDs without prototype changes or mutating the imported object", () => {
    const incoming = JSON.parse('{"__proto__":{"favorite":true,"tags":["وسم"],"album":"خاص"}}');
    const original = JSON.stringify(incoming);
    GalleryStore.restore(incoming, ["__proto__"], "merge");
    expect(GalleryStore.get("__proto__").favorite).toBe(true);
    expect(Object.getPrototypeOf(GalleryStore.all())).toBeNull();
    expect(JSON.stringify(incoming)).toBe(original);
  });
});
