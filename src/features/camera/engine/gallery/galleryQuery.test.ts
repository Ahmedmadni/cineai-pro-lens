import { afterEach, describe, expect, it, vi } from "vitest";
import type { Capture } from "../../types";
import { emptyEntry } from "./store";
import { filterGallery, galleryAlbums, galleryDayKey, galleryDayLabel } from "./galleryQuery";

const shot = (id: string, type: "photo" | "video", createdAt: number): Capture => ({
  id, type, createdAt, blob: new Blob([id]), url: `blob:${id}`, filter: "Golden", mode: type,
});
const captures = [shot("one", "photo", 10), shot("two", "video", 30), shot("three", "photo", 20)];
const entries = { one: { favorite: true, tags: ["موقع الرياض"], album: "أعمال" },
  two: { ...emptyEntry(), album: "أعمال" }, three: emptyEntry(),
  deleted: { ...emptyEntry(), album: "ألبوم قديم" } };
afterEach(() => vi.unstubAllEnvs());

describe("gallery album queries", () => {
  it("combines an exact tag with album, media and text filters", () => {
    expect(filterGallery(captures, entries, { filter: "photo", query: "GOLDEN", album: "أعمال", tag: "موقع الرياض" }).map(c => c.id)).toEqual(["one"]);
    expect(filterGallery(captures, entries, { filter: "video", query: "", tag: "موقع الرياض" })).toEqual([]);
  });
  it("keeps exact-tag browsing distinct from fuzzy text search", () => {
    expect(filterGallery(captures, entries, { filter: "all", query: "موقع" })).toHaveLength(1);
    expect(filterGallery(captures, entries, { filter: "all", query: "", tag: "موقع" })).toEqual([]);
  });
  it("combines type, favorite, album and tag searches", () => {
    expect(filterGallery(captures, entries, { filter: "favorite", query: " الرياض ", album: "أعمال" }).map(c => c.id)).toEqual(["one"]);
    expect(filterGallery(captures, entries, { filter: "video", query: "", album: "أعمال" }).map(c => c.id)).toEqual(["two"]);
    expect(filterGallery(captures, entries, { filter: "photo", query: "", album: "أعمال" }).map(c => c.id)).toEqual(["one"]);
  });
  it("searches album names as well as filter names without case sensitivity", () => {
    expect(filterGallery(captures, entries, { filter: "all", query: "أعمال" }).map(c => c.id)).toEqual(["two", "one"]);
    expect(filterGallery(captures, entries, { filter: "all", query: "GOLDEN" })).toHaveLength(3);
  });
  it("distinguishes all albums, unfiled captures and an album literally named all", () => {
    expect(filterGallery(captures, entries, { filter: "all", query: "", album: null }).map(c => c.id)).toEqual(["three"]);
    expect(filterGallery(captures, entries, { filter: "all", query: "", album: "all" })).toEqual([]);
    expect(filterGallery(captures, entries, { filter: "all", query: "" })).toHaveLength(3);
  });
  it("lists only albums with existing captures and sorts a copy newest first", () => {
    expect(galleryAlbums(captures, entries)).toEqual(["أعمال"]);
    expect(filterGallery(captures, entries, { filter: "all", query: "" }).map(c => c.id)).toEqual(["two", "three", "one"]);
    expect(captures.map(c => c.id)).toEqual(["one", "two", "three"]);
  });
  it("treats captures without metadata, including reserved IDs, as unfiled", () => {
    const unknown = [shot("constructor", "photo", 1)];
    expect(filterGallery(unknown, {}, { filter: "all", query: "", album: null })).toHaveLength(1);
    expect(galleryAlbums(unknown, {})).toEqual([]);
  });
});

describe("local gallery dates", () => {
  it("groups captures by Riyadh's day rather than the UTC day", () => {
    vi.stubEnv("TZ", "Asia/Riyadh");
    const midnight = Date.parse("2026-12-13T22:30:00Z");
    expect(galleryDayKey(midnight)).toBe("2026-12-14");
    expect(galleryDayLabel("2026-12-14", midnight)).toBe("اليوم");
    expect(galleryDayLabel("2026-12-13", midnight)).toBe("أمس");
    expect(galleryDayKey(NaN)).toBe("");
    expect(galleryDayLabel("", midnight)).toBe("تاريخ غير معروف");
  });
  it("finds yesterday by calendar day across a daylight-saving transition", () => {
    vi.stubEnv("TZ", "America/New_York");
    const evening = Date.parse("2026-03-09T03:30:00Z");
    expect(galleryDayKey(evening)).toBe("2026-03-08");
    expect(galleryDayLabel("2026-03-07", evening)).toBe("أمس");
  });
});
