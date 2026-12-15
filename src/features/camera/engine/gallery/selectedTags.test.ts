import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GalleryStore, type SelectedTagMode } from "./store";

const KEY = "cineai:gallery:v1";
const data = new Map<string, string>();
const storage = { getItem: (key: string) => data.get(key) ?? null,
  setItem: vi.fn((key: string, value: string) => { data.set(key, value); }) };
beforeEach(() => {
  data.clear(); storage.setItem.mockReset().mockImplementation((key, value) => { data.set(key, value); });
  vi.stubGlobal("localStorage", storage);
});
afterEach(() => vi.unstubAllGlobals());

describe("selected capture tags", () => {
  it("previews heterogeneous tags without writes and commits only selected records once", () => {
    GalleryStore.set("one", { tags: ["kept", "session"], favorite: true, album: "A" });
    GalleryStore.set("two", { tags: ["different"], album: "B" });
    GalleryStore.set("outside", { tags: ["archived"], favorite: true });
    storage.setItem.mockClear();
    expect(GalleryStore.previewSelectedTagChange(["one", "two"], "session", "add")).toEqual({ selected: 2, affected: 1, unchanged: 1 });
    expect(storage.setItem).not.toHaveBeenCalled();
    const listener = vi.fn(); const unsubscribe = GalleryStore.subscribe(listener); listener.mockClear();
    try {
      expect(GalleryStore.changeSelectedTag(["one", "two"], "session", "add")).toEqual({ selected: 2, affected: 1, unchanged: 1 });
      expect(storage.setItem).toHaveBeenCalledTimes(1); expect(listener).toHaveBeenCalledTimes(1);
      expect(GalleryStore.get("one")).toEqual({ tags: ["kept", "session"], favorite: true, album: "A" });
      expect(GalleryStore.get("two")).toEqual({ tags: ["different", "session"], favorite: false, album: "B" });
      expect(GalleryStore.get("outside").tags).toEqual(["archived"]);
    } finally { unsubscribe(); }
  });

  it("removes an exact tag while preserving similar strings, case and unselected members", () => {
    GalleryStore.set("one", { tags: ["A", "AA", "a", "A,B"], favorite: true, album: "album" });
    GalleryStore.set("two", { tags: ["AA"] });
    GalleryStore.set("outside", { tags: ["A"] });
    expect(GalleryStore.changeSelectedTag(["one", "two"], " A ", "remove")).toEqual({ selected: 2, affected: 1, unchanged: 1 });
    expect(GalleryStore.get("one")).toEqual({ tags: ["AA", "a", "A,B"], favorite: true, album: "album" });
    expect(GalleryStore.get("outside").tags).toEqual(["A"]);
  });

  it("deduplicates IDs and trims a single tag without splitting punctuation", () => {
    expect(GalleryStore.changeSelectedTag(["one", "one"], " الرياض، عميل ", "add")).toEqual({ selected: 1, affected: 1, unchanged: 0 });
    expect(GalleryStore.get("one").tags).toEqual(["الرياض، عميل"]);
    storage.setItem.mockClear();
    expect(GalleryStore.changeSelectedTag(["one", "one"], "الرياض، عميل", "add").affected).toBe(0);
    expect(GalleryStore.changeSelectedTag(["one"], "other", "remove").affected).toBe(0);
    expect(GalleryStore.changeSelectedTag([], "A", "add")).toEqual({ selected: 0, affected: 0, unchanged: 0 });
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("creates default metadata only when adding to a previously unclassified capture", () => {
    GalleryStore.changeSelectedTag(["unclassified"], "A", "remove");
    expect(Object.hasOwn(GalleryStore.all(), "unclassified")).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
    GalleryStore.changeSelectedTag(["unclassified"], "A", "add");
    expect(GalleryStore.get("unclassified")).toEqual({ favorite: false, album: null, tags: ["A"] });
  });

  it("retains data and emits no notification if the single durable write fails", () => {
    GalleryStore.setMany(["one", "two"], { tags: ["kept"] });
    const before = data.get(KEY);
    const listener = vi.fn(); const unsubscribe = GalleryStore.subscribe(listener); listener.mockClear();
    storage.setItem.mockImplementation(() => { throw new Error("quota"); });
    try {
      expect(() => GalleryStore.changeSelectedTag(["one", "two"], "A", "add")).toThrow("تعذر حفظ");
      expect(data.get(KEY)).toBe(before); expect(listener).not.toHaveBeenCalled();
    } finally { unsubscribe(); }
  });

  it("re-reads late tags and fields instead of applying a stale preview patch", () => {
    GalleryStore.set("one", { tags: ["A"] });
    GalleryStore.set("two", { tags: ["kept"] });
    expect(GalleryStore.previewSelectedTagChange(["one", "two"], "A", "remove").affected).toBe(1);
    GalleryStore.set("one", { tags: ["late"], favorite: true, album: "late" });
    GalleryStore.set("two", { tags: ["A", "kept", "new"] });
    expect(GalleryStore.changeSelectedTag(["one", "two"], "A", "remove").affected).toBe(1);
    expect(GalleryStore.get("one")).toEqual({ tags: ["late"], favorite: true, album: "late" });
    expect(GalleryStore.get("two").tags).toEqual(["kept", "new"]);
  });

  it("does not overwrite corrupt unrelated storage", () => {
    const raw = JSON.stringify({ one: { tags: [], favorite: true, album: null }, corrupt: 1 });
    data.set(KEY, raw);
    expect(() => GalleryStore.previewSelectedTagChange(["one"], "A", "add")).toThrow("تعذر قراءة");
    expect(() => GalleryStore.changeSelectedTag(["one"], "A", "add")).toThrow("تعذر قراءة");
    expect(data.get(KEY)).toBe(raw); expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("validates the entire ID batch before making any change", () => {
    expect(() => GalleryStore.changeSelectedTag(["valid", ""], "A", "add")).toThrow("معرف");
    expect(() => GalleryStore.changeSelectedTag(["valid", 7] as string[], "A", "add")).toThrow("معرف");
    expect(() => GalleryStore.changeSelectedTag(null as unknown as string[], "A", "add")).toThrow("معرف");
    expect(storage.setItem).not.toHaveBeenCalled(); expect(GalleryStore.all()).toEqual({});
  });

  it("rejects invalid tags and modes without writing", () => {
    expect(() => GalleryStore.changeSelectedTag(["one"], " ", "add")).toThrow("وسمًا صالحًا");
    expect(() => GalleryStore.changeSelectedTag(["one"], null as unknown as string, "add")).toThrow();
    expect(() => GalleryStore.changeSelectedTag(["one"], "A", "replace" as SelectedTagMode)).toThrow("عملية");
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("handles reserved IDs and tags without changing prototypes", () => {
    GalleryStore.changeSelectedTag(["__proto__", "constructor"], "__proto__", "add");
    expect(Object.getPrototypeOf(GalleryStore.all())).toBeNull();
    expect(GalleryStore.get("__proto__").tags).toEqual(["__proto__"]);
    GalleryStore.changeSelectedTag(["constructor"], "__proto__", "remove");
    expect(GalleryStore.get("constructor").tags).toEqual([]);
    expect(GalleryStore.get("__proto__").tags).toEqual(["__proto__"]);
  });
});
