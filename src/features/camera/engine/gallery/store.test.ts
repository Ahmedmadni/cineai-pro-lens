import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { GalleryStore, emptyEntry } from "./store";
import { useGalleryLibrary } from "./useGalleryLibrary";

const KEY = "cineai:gallery:v1";
const data = new Map<string, string>();
const storage = {
  getItem: vi.fn((key: string) => data.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => { data.set(key, value); }),
};
const subscriptions: Array<() => void> = [];
const watch = (fn: Parameters<typeof GalleryStore.subscribe>[0]) => { subscriptions.push(GalleryStore.subscribe(fn)); };

beforeEach(() => {
  data.clear();
  storage.getItem.mockClear();
  storage.setItem.mockReset().mockImplementation((key, value) => { data.set(key, value); });
  vi.stubGlobal("localStorage", storage);
});
afterEach(() => {
  subscriptions.splice(0).forEach(unsubscribe => unsubscribe());
  vi.unstubAllGlobals();
});

describe("durable gallery organization", () => {
  it("updates a deduplicated batch in one write and notification while preserving other metadata", () => {
    GalleryStore.set("one", { tags: ["موقع"], favorite: true, album: "قديم" });
    GalleryStore.set("two", { tags: ["عميل"] });
    GalleryStore.set("outside", { album: "لا يتغير" });
    const listener = vi.fn();
    watch(listener);
    listener.mockClear();
    storage.setItem.mockClear();
    GalleryStore.setMany(["one", "two", "one"], { album: "  حفل العميل  " });
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(GalleryStore.get("one")).toEqual({ favorite: true, tags: ["موقع"], album: "حفل العميل" });
    expect(GalleryStore.get("two")).toEqual({ favorite: false, tags: ["عميل"], album: "حفل العميل" });
    expect(GalleryStore.get("outside").album).toBe("لا يتغير");
  });

  it("applies explicit favorite values and removes album assignments for the entire batch", () => {
    GalleryStore.set("one", { favorite: true, album: "تصوير" });
    GalleryStore.set("two", { favorite: false, album: "تصوير" });
    GalleryStore.setMany(["one", "two"], { favorite: true });
    expect([GalleryStore.get("one").favorite, GalleryStore.get("two").favorite]).toEqual([true, true]);
    GalleryStore.setMany(["one", "two"], { album: null });
    expect([GalleryStore.get("one").album, GalleryStore.get("two").album]).toEqual([null, null]);
    expect(GalleryStore.get("one").favorite).toBe(true);
  });

  it("leaves every batch member unchanged on storage failure", () => {
    GalleryStore.setMany(["one", "two"], { album: "قديم" });
    const raw = data.get(KEY);
    const listener = vi.fn();
    watch(listener);
    listener.mockClear();
    storage.setItem.mockImplementation(() => { throw new Error("quota"); });
    expect(() => GalleryStore.setMany(["one", "two"], { album: "جديد", favorite: true })).toThrow("تعذر حفظ");
    expect(data.get(KEY)).toBe(raw);
    expect(listener).not.toHaveBeenCalled();
    expect(GalleryStore.get("one").favorite).toBe(false);
    expect(GalleryStore.get("two").favorite).toBe(false);
  });

  it("rejects a batch containing an invalid ID or patch before publishing any changes", () => {
    GalleryStore.setMany(["one", "two"], { album: "قديم" });
    const raw = data.get(KEY);
    storage.setItem.mockClear();
    expect(() => GalleryStore.setMany(["one", ""], { album: "جديد" })).toThrow();
    expect(() => GalleryStore.setMany(["one", "two"], { album: undefined })).toThrow();
    expect(data.get(KEY)).toBe(raw);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("refuses to overwrite corrupt unrelated records during a batch update", () => {
    const raw = JSON.stringify({ one: emptyEntry(), unrelated: { tags: null } });
    data.set(KEY, raw);
    expect(() => GalleryStore.setMany(["one", "two"], { favorite: true })).toThrow("تعذر قراءة");
    expect(data.get(KEY)).toBe(raw);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("performs no read or write for an empty selection", () => {
    GalleryStore.setMany([], { album: "عمل" });
    expect(storage.getItem).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("safely updates a batch with reserved property names", () => {
    GalleryStore.setMany(["__proto__", "constructor"], { favorite: true });
    expect(GalleryStore.get("__proto__").favorite).toBe(true);
    expect(GalleryStore.get("constructor").favorite).toBe(true);
    expect(Object.getPrototypeOf(GalleryStore.all())).toBeNull();
  });

  it("persists albums, tags and favorites without changing other captures", () => {
    GalleryStore.set("one", { album: "  رحلة الرياض  " });
    GalleryStore.addTag("one", "  عمارة  ");
    GalleryStore.addTag("one", "عمارة");
    GalleryStore.toggleFavorite("one");
    GalleryStore.set("two", { album: "عمل" });
    expect(GalleryStore.get("one")).toEqual({ album: "رحلة الرياض", tags: ["عمارة"], favorite: true });
    expect(GalleryStore.get("two")).toEqual({ ...emptyEntry(), album: "عمل" });
    GalleryStore.set("one", { album: " " });
    expect(GalleryStore.get("one").album).toBeNull();
    expect(GalleryStore.get("one").favorite).toBe(true);
  });

  it("keeps stored metadata and subscriber state unchanged on a quota failure", () => {
    GalleryStore.set("one", { album: "قديم" });
    const before = data.get(KEY);
    const listener = vi.fn();
    watch(listener);
    listener.mockClear();
    storage.setItem.mockImplementation(() => { throw new Error("quota"); });
    expect(() => GalleryStore.set("one", { album: "جديد" })).toThrow("تعذر حفظ");
    expect(listener).not.toHaveBeenCalled();
    expect(data.get(KEY)).toBe(before);
    expect(GalleryStore.get("one").album).toBe("قديم");
  });

  it.each(["{broken", "null", "[]", '{"bad":{"favorite":true,"tags":null,"album":null}}'])(
    "does not overwrite unreadable or invalid metadata: %s", raw => {
      data.set(KEY, raw);
      expect(() => GalleryStore.toggleFavorite("new")).toThrow("تعذر قراءة");
      expect(data.get(KEY)).toBe(raw);
      expect(storage.setItem).not.toHaveBeenCalled();
      expect(() => GalleryStore.albums()).not.toThrow();
    });

  it("can display valid entries next to a malformed entry without rewriting storage", () => {
    const raw = JSON.stringify({ valid: { favorite: true, tags: ["tag"], album: "عمل" }, bad: 42 });
    data.set(KEY, raw);
    expect(GalleryStore.get("valid").album).toBe("عمل");
    expect(GalleryStore.get("bad")).toEqual(emptyEntry());
    expect(() => GalleryStore.remove("bad")).toThrow();
    expect(data.get(KEY)).toBe(raw);
  });

  it("handles reserved property names as capture IDs without prototype mutation", () => {
    GalleryStore.set("__proto__", { album: "خاص" });
    GalleryStore.set("constructor", { favorite: true });
    expect(GalleryStore.get("__proto__").album).toBe("خاص");
    expect(GalleryStore.get("constructor").favorite).toBe(true);
    expect(Object.getPrototypeOf(GalleryStore.all())).toBeNull();
    expect(GalleryStore.get("toString")).toEqual(emptyEntry());
  });

  it("isolates listener snapshots and listener failures after durable writes", () => {
    let ready = false;
    watch(entries => {
      if (entries.one) entries.one.tags.push("transient");
      if (ready) throw new Error("consumer failed");
    });
    const listener = vi.fn();
    watch(listener);
    ready = true;
    expect(() => GalleryStore.addTag("one", "saved")).not.toThrow();
    expect(GalleryStore.get("one").tags).toEqual(["saved"]);
    expect(listener.mock.lastCall?.[0].one.tags).toEqual(["saved"]);
  });

  it("refreshes another window's changes and removes its storage listener on unsubscribe", () => {
    const target = new EventTarget();
    const remove = vi.spyOn(target, "removeEventListener");
    vi.stubGlobal("window", target);
    const listener = vi.fn();
    const unsubscribe = GalleryStore.subscribe(listener);
    listener.mockClear();
    data.set(KEY, JSON.stringify({ one: { ...emptyEntry(), album: "مشترك" } }));
    target.dispatchEvent(Object.assign(new Event("storage"), { key: "unrelated" }));
    expect(listener).not.toHaveBeenCalled();
    target.dispatchEvent(Object.assign(new Event("storage"), { key: KEY }));
    expect(listener.mock.lastCall?.[0].one.album).toBe("مشترك");
    unsubscribe();
    expect(remove).toHaveBeenCalledTimes(1);
    listener.mockClear();
    GalleryStore.toggleFavorite("one");
    target.dispatchEvent(Object.assign(new Event("storage"), { key: KEY }));
    expect(listener).not.toHaveBeenCalled();
  });

  it("does not read browser storage while server-rendering the React binding", () => {
    function Snapshot() {
      const library = useGalleryLibrary();
      return createElement("span", null, library.albums.length);
    }
    expect(renderToString(createElement(Snapshot))).toBe("<span>0</span>");
    expect(storage.getItem).not.toHaveBeenCalled();
  });

  it("survives unavailable storage for display and rejects mutations", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(GalleryStore.get("one")).toEqual(emptyEntry());
    expect(() => GalleryStore.set("one", { album: "عمل" })).toThrow("تعذر قراءة");
  });
});
