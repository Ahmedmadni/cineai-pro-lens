import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GalleryStore, type TagChangeMode } from "./store";

const KEY = "cineai:gallery:v1";
const data = new Map<string, string>();
const storage = { getItem: (key: string) => data.get(key) ?? null,
  setItem: vi.fn((key: string, value: string) => { data.set(key, value); }) };
beforeEach(() => {
  data.clear(); storage.setItem.mockReset().mockImplementation((key, value) => { data.set(key, value); });
  vi.stubGlobal("localStorage", storage);
});
afterEach(() => vi.unstubAllGlobals());

describe("tag management", () => {
  it("previews without writes and renames every stored member while preserving other fields", () => {
    GalleryStore.set("visible", { tags: ["قبل", "A", "بعد"], album: "حفل", favorite: true });
    GalleryStore.set("archived", { tags: ["A"] });
    GalleryStore.set("outside", { tags: ["Other"] });
    storage.setItem.mockClear();
    expect(GalleryStore.previewTagChange(" A ", " موقع الرياض ", "rename")).toEqual({ affected: 2, target: "موقع الرياض", existingInTarget: 0, overlap: 0 });
    expect(storage.setItem).not.toHaveBeenCalled();
    const listener = vi.fn(); const unsubscribe = GalleryStore.subscribe(listener); listener.mockClear();
    try {
      GalleryStore.changeTag("A", "موقع الرياض", "rename");
      expect(storage.setItem).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledTimes(1);
      expect(GalleryStore.get("visible")).toEqual({ tags: ["قبل", "موقع الرياض", "بعد"], album: "حفل", favorite: true });
      expect(GalleryStore.get("archived").tags).toEqual(["موقع الرياض"]);
      expect(GalleryStore.get("outside").tags).toEqual(["Other"]);
    } finally { unsubscribe(); }
  });

  it("requires explicit merge and deduplicates overlapping tags without losing unrelated values", () => {
    GalleryStore.set("both", { tags: ["A", "B", "kept"], album: "album", favorite: true });
    GalleryStore.setMany(["source", "archived"], { tags: ["A"] });
    GalleryStore.set("destination", { tags: ["B"] });
    storage.setItem.mockClear();
    expect(() => GalleryStore.changeTag("A", "B", "rename")).toThrow("اختر عملية دمج");
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(GalleryStore.previewTagChange("A", "B", "merge")).toEqual({ affected: 3, target: "B", existingInTarget: 2, overlap: 1 });
    GalleryStore.changeTag("A", "B", "merge");
    expect(GalleryStore.get("both")).toEqual({ tags: ["B", "kept"], album: "album", favorite: true });
    expect(Object.values(GalleryStore.all()).filter(entry => entry.tags.includes("B"))).toHaveLength(4);
  });

  it("removes only the exact source tag and retains similar/case-distinct tags and records", () => {
    GalleryStore.set("one", { tags: ["AA", "A", "abc"], favorite: true, album: "kept" });
    GalleryStore.set("two", { tags: ["a"] });
    GalleryStore.set("archived", { tags: ["A"] });
    expect(GalleryStore.changeTag("A", null, "remove").affected).toBe(2);
    expect(GalleryStore.get("one")).toEqual({ tags: ["AA", "abc"], favorite: true, album: "kept" });
    expect(GalleryStore.get("two").tags).toEqual(["a"]);
    expect(GalleryStore.get("archived").tags).toEqual([]);
    expect(Object.keys(GalleryStore.all())).toHaveLength(3);
  });

  it("leaves the full store unchanged and sends no notification after quota failure", () => {
    GalleryStore.setMany(["one", "two"], { tags: ["A"] });
    const before = data.get(KEY);
    const listener = vi.fn(); const unsubscribe = GalleryStore.subscribe(listener); listener.mockClear();
    storage.setItem.mockImplementation(() => { throw new Error("quota"); });
    try {
      expect(() => GalleryStore.changeTag("A", "B", "rename")).toThrow("تعذر حفظ");
      expect(data.get(KEY)).toBe(before);
      expect(listener).not.toHaveBeenCalled();
    } finally { unsubscribe(); }
  });

  it("re-reads late field edits and newly tagged members at commit", () => {
    GalleryStore.set("one", { tags: ["A"] });
    expect(GalleryStore.previewTagChange("A", "B", "rename").affected).toBe(1);
    GalleryStore.set("one", { tags: ["A", "late"], album: "late album", favorite: true });
    GalleryStore.set("late-member", { tags: ["A"] });
    expect(GalleryStore.changeTag("A", "B", "rename").affected).toBe(2);
    expect(GalleryStore.get("one")).toEqual({ tags: ["B", "late"], album: "late album", favorite: true });
  });

  it("rejects destinations created or removed after preview", () => {
    GalleryStore.set("source", { tags: ["A"] });
    GalleryStore.previewTagChange("A", "B", "rename");
    GalleryStore.set("target", { tags: ["B"] });
    expect(() => GalleryStore.changeTag("A", "B", "rename")).toThrow("اختر عملية دمج");
    GalleryStore.previewTagChange("A", "B", "merge");
    GalleryStore.removeTag("target", "B");
    const before = data.get(KEY);
    expect(() => GalleryStore.changeTag("A", "B", "merge")).toThrow("الوجهة لم يعد موجودًا");
    expect(data.get(KEY)).toBe(before);
  });

  it("does not write same-name changes and rejects invalid or missing operation inputs", () => {
    GalleryStore.set("source", { tags: ["A"] });
    storage.setItem.mockClear();
    expect(GalleryStore.changeTag(" A ", " A ", "rename").affected).toBe(0);
    expect(() => GalleryStore.changeTag("A", " ", "rename")).toThrow();
    expect(() => GalleryStore.changeTag("A", null, "rename")).toThrow();
    expect(() => GalleryStore.changeTag("A", "B", "remove")).toThrow();
    expect(() => GalleryStore.changeTag("", "B", "rename")).toThrow();
    expect(() => GalleryStore.changeTag("missing", "B", "rename")).toThrow("المصدر لم يعد موجودًا");
    expect(() => GalleryStore.changeTag("A", "B", "bad" as TagChangeMode)).toThrow();
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("refuses to overwrite corrupt records outside the chosen tag", () => {
    const raw = JSON.stringify({ source: { tags: ["A"], album: null, favorite: false }, bad: 42 });
    data.set(KEY, raw);
    expect(() => GalleryStore.changeTag("A", "B", "rename")).toThrow("تعذر قراءة");
    expect(data.get(KEY)).toBe(raw);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("supports reserved names/IDs without prototype mutation", () => {
    GalleryStore.set("__proto__", { tags: ["constructor", "kept"] });
    GalleryStore.changeTag("constructor", "__proto__", "rename");
    expect(GalleryStore.get("__proto__").tags).toEqual(["__proto__", "kept"]);
    expect(Object.getPrototypeOf(GalleryStore.all())).toBeNull();
  });
});
