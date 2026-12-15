import { afterEach, describe, expect, it, vi } from "vitest";
import type { Capture } from "../../types";
import { filterGallery, galleryDatePreset, galleryDateRangeError } from "./galleryQuery";

const shot = (id: string, timestamp: string | number): Capture => ({ id, type: "photo", createdAt: typeof timestamp === "number" ? timestamp : Date.parse(timestamp), blob: new Blob(), url: "blob:test", filter: "Golden", mode: "photo" });
const ids = (captures: Capture[]) => captures.map(capture => capture.id);
const base = { filter: "all" as const, query: "" };
afterEach(() => vi.unstubAllEnvs());

describe("gallery shooting periods and order", () => {
  it("includes a complete local day at both boundaries instead of using UTC dates", () => {
    vi.stubEnv("TZ", "Asia/Riyadh");
    const captures = [shot("before", "2026-12-13T20:59:59.999Z"), shot("start", "2026-12-13T21:00:00Z"), shot("end", "2026-12-14T20:59:59.999Z"), shot("after", "2026-12-14T21:00:00Z")];
    expect(ids(filterGallery(captures, {}, { ...base, dateFrom: "2026-12-14", dateTo: "2026-12-14" }))).toEqual(["end", "start"]);
  });

  it("supports either open boundary and keeps all captures when both are empty", () => {
    vi.stubEnv("TZ", "UTC");
    const captures = [shot("early", "2026-01-01T12:00Z"), shot("late", "2026-01-03T12:00Z")];
    expect(ids(filterGallery(captures, {}, { ...base, dateFrom: "2026-01-02" }))).toEqual(["late"]);
    expect(ids(filterGallery(captures, {}, { ...base, dateTo: "2026-01-02" }))).toEqual(["early"]);
    expect(ids(filterGallery(captures, {}, { ...base, dateFrom: "", dateTo: "" }))).toEqual(["late", "early"]);
  });

  it("intersects periods with type, exact tag, album, text and favorite queries", () => {
    vi.stubEnv("TZ", "UTC");
    const captures = [shot("one", "2026-01-01T12:00Z"), shot("two", "2026-01-02T12:00Z"), { ...shot("three", "2026-01-02T12:00Z"), type: "video" as const }];
    const entry = { tags: ["عميل"], album: "عمل", favorite: true };
    const entries = { one: entry, two: entry, three: entry };
    expect(ids(filterGallery(captures, entries, { filter: "photo", query: "GOLDEN", album: "عمل", tag: "عميل", dateFrom: "2026-01-02" }))).toEqual(["two"]);
    expect(ids(filterGallery(captures, entries, { filter: "favorite", query: "عميل", dateTo: "2026-01-01" }))).toEqual(["one"]);
  });

  it("sorts day and within-day timestamps in either direction without mutating input", () => {
    const captures = [shot("middle", 20), shot("early", 10), shot("late", 30)];
    expect(ids(filterGallery(captures, {}, { ...base, sort: "oldest" }))).toEqual(["early", "middle", "late"]);
    expect(ids(filterGallery(captures, {}, base))).toEqual(["late", "middle", "early"]);
    expect(ids(captures)).toEqual(["middle", "early", "late"]);
  });

  it("keeps equal-timestamp captures in their input order", () => {
    const captures = [shot("one", 10), shot("two", 10)];
    expect(ids(filterGallery(captures, {}, { ...base, sort: "oldest" }))).toEqual(["one", "two"]);
    expect(ids(filterGallery(captures, {}, base))).toEqual(["one", "two"]);
  });

  it("keeps unknown dates last in either order and excludes them only when a bound is active", () => {
    const captures = [shot("bad", NaN), shot("late", 30), shot("overflow", 9e15), shot("early", 10)];
    expect(ids(filterGallery(captures, {}, base))).toEqual(["late", "early", "bad", "overflow"]);
    expect(ids(filterGallery(captures, {}, { ...base, sort: "oldest" }))).toEqual(["early", "late", "bad", "overflow"]);
    expect(ids(filterGallery(captures, {}, { ...base, dateFrom: "1970-01-01" }))).toEqual(["late", "early"]);
  });

  it("rejects inverted or malformed date ranges instead of broadening results", () => {
    const captures = [shot("one", "2026-01-01T12:00Z")];
    expect(galleryDateRangeError({ from: "2026-02-01", to: "2026-01-01" })).toContain("البداية");
    for (const from of ["2026-2-01", "2026-02-30", "2026-13-01", "2026-01-00", "0000-01-01", "2026-01-01T00:00Z"]) {
      expect(galleryDateRangeError({ from, to: "" })).not.toBeNull();
      expect(filterGallery(captures, {}, { ...base, dateFrom: from })).toEqual([]);
    }
    expect(filterGallery(captures, {}, { ...base, dateFrom: "2026-02-01", dateTo: "2026-01-01" })).toEqual([]);
    expect(filterGallery(captures, {}, { ...base, dateTo: "bad" })).toEqual([]);
  });

  it("validates leap years including century boundaries", () => {
    for (const from of ["2024-02-29", "2000-02-29", "0001-01-01", "9999-12-31"]) expect(galleryDateRangeError({ from, to: from })).toBeNull();
    for (const from of ["2026-02-29", "1900-02-29", "2100-02-29", "2026-04-31"]) expect(galleryDateRangeError({ from, to: "" })).not.toBeNull();
    expect(galleryDateRangeError({ from: "", to: "" })).toBeNull();
  });

  it("builds local presets including today and six earlier calendar days", () => {
    vi.stubEnv("TZ", "Asia/Riyadh");
    const now = Date.parse("2026-12-31T22:00Z");
    expect(galleryDatePreset("today", now)).toEqual({ from: "2027-01-01", to: "2027-01-01" });
    expect(galleryDatePreset("week", now)).toEqual({ from: "2026-12-26", to: "2027-01-01" });
  });

  it("uses calendar arithmetic across spring and autumn DST changes", () => {
    vi.stubEnv("TZ", "America/New_York");
    expect(galleryDatePreset("week", Date.parse("2026-03-09T04:30Z"))).toEqual({ from: "2026-03-03", to: "2026-03-09" });
    expect(galleryDatePreset("week", Date.parse("2026-11-02T04:30Z"))).toEqual({ from: "2026-10-26", to: "2026-11-01" });
    const captures = [shot("early", "2026-11-01T05:30Z"), shot("late", "2026-11-01T06:30Z")];
    expect(ids(filterGallery(captures, {}, { ...base, dateFrom: "2026-11-01", dateTo: "2026-11-01", sort: "oldest" }))).toEqual(["early", "late"]);
  });
});
