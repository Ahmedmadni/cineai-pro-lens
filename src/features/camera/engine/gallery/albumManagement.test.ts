import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GalleryStore, type AlbumChangeMode } from "./store";

const KEY = "cineai:gallery:v1";
const data = new Map<string, string>();
const storage = { getItem: (key: string) => data.get(key) ?? null,
  setItem: vi.fn((key: string, value: string) => { data.set(key, value); }) };
beforeEach(() => {
  data.clear();
  storage.setItem.mockReset().mockImplementation((key, value) => { data.set(key, value); });
  vi.stubGlobal("localStorage", storage);
});
afterEach(() => vi.unstubAllGlobals());

describe("album management", () => {
  it("previews without writing and renames all stored members in one notification", () => {
    GalleryStore.set("visible", { album: "A", favorite: true, tags: ["موقع"] });
    GalleryStore.set("archived", { album: "A", tags: ["أرشيف"] });
    GalleryStore.set("outside", { album: "Other" });
    storage.setItem.mockClear();
    expect(GalleryStore.previewAlbumChange("A", " حفل الرياض ", "rename")).toEqual({ affected: 2, target: "حفل الرياض", existingInTarget: 0 });
    expect(storage.setItem).not.toHaveBeenCalled();
    const listener = vi.fn();
    const unsubscribe = GalleryStore.subscribe(listener);
    listener.mockClear();
    try {
      expect(GalleryStore.changeAlbum("A", " حفل الرياض ", "rename").affected).toBe(2);
      expect(storage.setItem).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledTimes(1);
      expect(GalleryStore.get("visible")).toEqual({ album: "حفل الرياض", favorite: true, tags: ["موقع"] });
      expect(GalleryStore.get("archived").album).toBe("حفل الرياض");
      expect(GalleryStore.get("outside").album).toBe("Other");
    } finally { unsubscribe(); }
  });

  it("rejects rename collisions but permits an explicit merge without changing destination fields", () => {
    GalleryStore.setMany(["one", "two"], { album: "A", tags: ["source"] });
    GalleryStore.set("target", { album: "B", favorite: true, tags: ["destination"] });
    storage.setItem.mockClear();
    expect(() => GalleryStore.changeAlbum("A", "B", "rename")).toThrow("اختر عملية دمج");
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(GalleryStore.previewAlbumChange("A", "B", "merge")).toEqual({ affected: 2, target: "B", existingInTarget: 1 });
    GalleryStore.changeAlbum("A", "B", "merge");
    expect(GalleryStore.get("one").album).toBe("B");
    expect(GalleryStore.get("two").tags).toEqual(["source"]);
    expect(GalleryStore.get("target")).toEqual({ album: "B", favorite: true, tags: ["destination"] });
  });

  it("unfiles members while retaining all metadata and unrelated album records", () => {
    GalleryStore.set("one", { album: "A", favorite: true, tags: ["kept"] });
    GalleryStore.set("outside", { album: "Other" });
    expect(GalleryStore.changeAlbum("A", null, "unfile").affected).toBe(1);
    expect(GalleryStore.get("one")).toEqual({ album: null, favorite: true, tags: ["kept"] });
    expect(Object.keys(GalleryStore.all())).toEqual(["one", "outside"]);
    expect(GalleryStore.get("outside").album).toBe("Other");
  });

  it("preserves the full store and sends no update on quota failure", () => {
    GalleryStore.setMany(["one", "two"], { album: "A" });
    const before = data.get(KEY);
    const listener = vi.fn();
    const unsubscribe = GalleryStore.subscribe(listener);
    listener.mockClear();
    storage.setItem.mockImplementation(() => { throw new Error("quota"); });
    try {
      expect(() => GalleryStore.changeAlbum("A", "B", "rename")).toThrow("تعذر حفظ");
      expect(data.get(KEY)).toBe(before);
      expect(listener).not.toHaveBeenCalled();
    } finally { unsubscribe(); }
  });

  it("re-reads membership and field edits made after preview", () => {
    GalleryStore.set("one", { album: "A", tags: ["old"] });
    expect(GalleryStore.previewAlbumChange("A", "B", "rename").affected).toBe(1);
    GalleryStore.set("one", { tags: ["late edit"], favorite: true });
    GalleryStore.set("late-member", { album: "A" });
    expect(GalleryStore.changeAlbum("A", "B", "rename").affected).toBe(2);
    expect(GalleryStore.get("one")).toEqual({ album: "B", favorite: true, tags: ["late edit"] });
    expect(GalleryStore.get("late-member").album).toBe("B");
  });

  it("detects a newly created destination before committing a rename", () => {
    GalleryStore.set("one", { album: "A" });
    GalleryStore.previewAlbumChange("A", "B", "rename");
    GalleryStore.set("other", { album: "B" });
    const before = data.get(KEY);
    expect(() => GalleryStore.changeAlbum("A", "B", "rename")).toThrow("اختر عملية دمج");
    expect(data.get(KEY)).toBe(before);
  });

  it("rejects a disappeared merge destination and never recreates a missing source", () => {
    GalleryStore.set("one", { album: "A" });
    GalleryStore.set("other", { album: "B" });
    GalleryStore.previewAlbumChange("A", "B", "merge");
    GalleryStore.changeAlbum("B", null, "unfile");
    const before = data.get(KEY);
    expect(() => GalleryStore.changeAlbum("A", "B", "merge")).toThrow("الوجهة لم يعد موجودًا");
    expect(() => GalleryStore.changeAlbum("missing", "C", "rename")).toThrow("المصدر لم يعد موجودًا");
    expect(data.get(KEY)).toBe(before);
  });

  it("does not write no-op changes and rejects empty/invalid operation targets", () => {
    GalleryStore.set("one", { album: "A" });
    storage.setItem.mockClear();
    expect(GalleryStore.changeAlbum(" A ", " A ", "rename").affected).toBe(0);
    expect(() => GalleryStore.changeAlbum("A", "  ", "rename")).toThrow();
    expect(() => GalleryStore.changeAlbum("A", null, "rename")).toThrow();
    expect(() => GalleryStore.changeAlbum("A", "B", "unfile")).toThrow();
    expect(() => GalleryStore.changeAlbum("", "B", "rename")).toThrow();
    expect(() => GalleryStore.changeAlbum("A", "B", "bad" as AlbumChangeMode)).toThrow();
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("refuses to overwrite malformed records even outside the selected album", () => {
    const raw = JSON.stringify({ one: { album: "A", favorite: false, tags: [] }, bad: { tags: null } });
    data.set(KEY, raw);
    expect(() => GalleryStore.changeAlbum("A", "B", "rename")).toThrow("تعذر قراءة");
    expect(data.get(KEY)).toBe(raw);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("supports reserved album names and capture IDs without prototype mutation", () => {
    GalleryStore.set("__proto__", { album: " A " });
    GalleryStore.changeAlbum("A", "__proto__", "rename");
    expect(GalleryStore.get("__proto__").album).toBe("__proto__");
    expect(Object.getPrototypeOf(GalleryStore.all())).toBeNull();
  });
});
