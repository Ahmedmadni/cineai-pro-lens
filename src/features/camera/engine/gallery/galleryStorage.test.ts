import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Capture } from "../../types";
import { formatStorageBytes, galleryStorageSize, readGalleryStorageEstimate } from "./galleryStorage";
import { useGalleryStorage } from "./useGalleryStorage";

const capture = (type: Capture["type"], text: string): Capture => ({ id: text, type, blob: new Blob([text]), url: "blob:local", filter: "none", mode: type, createdAt: 1 });
afterEach(() => vi.unstubAllGlobals());

describe("loaded gallery media sizes", () => {
  it("counts all original photo/video bytes including captures beyond the visible grid", () => {
    const captures = Array.from({ length: 80 }, (_, i) => capture(i % 2 ? "photo" : "video", "abc"));
    expect(galleryStorageSize(captures)).toEqual({ photos: { count: 40, bytes: 120, unknown: 0 }, videos: { count: 40, bytes: 120, unknown: 0 }, total: { count: 80, bytes: 240, unknown: 0 } });
    expect(galleryStorageSize(captures.slice(0, 2)).total).toEqual({ count: 2, bytes: 6, unknown: 0 });
  });
  it("uses Blob lengths without reading media, fetching URLs or trusting metadata sizes", () => {
    const photo = { ...capture("photo", "أصل"), localFile: "file.capture", bytes: 9000 };
    const read = vi.spyOn(photo.blob, "arrayBuffer");
    vi.stubGlobal("fetch", vi.fn(() => { throw new Error("no reads"); }));
    const before = { ...photo };
    expect(galleryStorageSize([photo]).total).toEqual({ count: 1, bytes: photo.blob.size, unknown: 0 });
    expect(read).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled(); expect(photo).toEqual(before);
  });
  it("distinguishes empty libraries and zero-length files from unavailable bytes", () => {
    expect(galleryStorageSize([]).total).toEqual({ count: 0, bytes: 0, unknown: 0 });
    const missing = { ...capture("video", "x"), blob: undefined } as unknown as Capture;
    expect(galleryStorageSize([capture("photo", ""), missing])).toEqual({ photos: { count: 1, bytes: 0, unknown: 0 }, videos: { count: 1, bytes: 0, unknown: 1 }, total: { count: 2, bytes: 0, unknown: 1 } });
  });
  it("formats small and large files without rounding small captures to zero MB", () => {
    expect([0, 1, 1023, 1024, 1280, 1024 ** 2, 1024 ** 3, 1024 ** 4].map(formatStorageBytes)).toEqual(["0 B", "1 B", "1,023 B", "1 KiB", "1.3 KiB", "1 MiB", "1 GiB", "1 TiB"]);
  });
  it("never formats missing or invalid sizes as zero", () => {
    for (const value of [null, NaN, Infinity, -1]) expect(formatStorageBytes(value)).toBe("غير معروف");
  });
});

describe("origin storage estimates", () => {
  it("handles SSR without a browser storage API", async () => {
    vi.stubGlobal("navigator", undefined);
    expect(await readGalleryStorageEstimate()).toEqual({ status: "unsupported" });
  });
  it("handles a missing estimate API", async () => {
    vi.stubGlobal("navigator", { storage: {} });
    expect(await readGalleryStorageEstimate()).toEqual({ status: "unsupported" });
  });
  it("preserves genuine zero usage and the StorageManager receiver", async () => {
    const storage = { estimate() { expect(this).toBe(storage); return Promise.resolve({ usage: 0, quota: 100 }); } };
    vi.stubGlobal("navigator", { storage });
    expect(await readGalleryStorageEstimate()).toEqual({ status: "ready", usage: 0, quota: 100, percent: 0 });
  });
  it("does not invent missing usage or quota", async () => {
    const estimate = vi.fn().mockResolvedValueOnce({ quota: 1024 }).mockResolvedValueOnce({ usage: 2 }).mockResolvedValueOnce({});
    vi.stubGlobal("navigator", { storage: { estimate } });
    expect(await readGalleryStorageEstimate()).toEqual({ status: "ready", usage: null, quota: 1024, percent: null });
    expect(await readGalleryStorageEstimate()).toEqual({ status: "ready", usage: 2, quota: null, percent: null });
    expect(await readGalleryStorageEstimate()).toEqual({ status: "ready", usage: null, quota: null, percent: null });
  });
  it("rejects malformed negative, nonfinite and nonnumeric estimates", async () => {
    for (const value of [-1, NaN, Infinity, "42", null]) {
      vi.stubGlobal("navigator", { storage: { estimate: async () => ({ usage: value, quota: value }) } });
      expect(await readGalleryStorageEstimate()).toEqual({ status: "ready", usage: null, quota: null, percent: null });
    }
  });
  it("avoids fabricated percentages for zero or inconsistent quotas", async () => {
    const estimate = vi.fn().mockResolvedValueOnce({ usage: 0, quota: 0 }).mockResolvedValueOnce({ usage: 200, quota: 100 }).mockResolvedValueOnce({ usage: 25, quota: 100 });
    vi.stubGlobal("navigator", { storage: { estimate } });
    expect(await readGalleryStorageEstimate()).toEqual({ status: "ready", usage: 0, quota: 0, percent: null });
    expect(await readGalleryStorageEstimate()).toEqual({ status: "ready", usage: 200, quota: 100, percent: null });
    expect(await readGalleryStorageEstimate()).toEqual({ status: "ready", usage: 25, quota: 100, percent: 25 });
  });
  it("settles rejected and synchronously throwing reads as retryable failures", async () => {
    const estimate = vi.fn().mockRejectedValueOnce(new Error("storage denied")).mockImplementationOnce(() => { throw new Error("estimate failed"); });
    vi.stubGlobal("navigator", { storage: { estimate } });
    expect(await readGalleryStorageEstimate()).toEqual({ status: "failed" });
    expect(await readGalleryStorageEstimate()).toEqual({ status: "failed" });
  });
  it("handles a blocked StorageManager getter without throwing", async () => {
    vi.stubGlobal("navigator", { get storage() { throw new Error("blocked"); } });
    expect(await readGalleryStorageEstimate()).toEqual({ status: "failed" });
  });
  it("does not access storage while server-rendering the React binding", () => {
    const storage = vi.fn(() => { throw new Error("SSR read"); });
    vi.stubGlobal("navigator", { get storage() { return storage(); } });
    function Snapshot() { const state = useGalleryStorage(); return createElement("span", null, state.loading && state.estimate === null ? "loading" : "unexpected"); }
    expect(renderToString(createElement(Snapshot))).toBe("<span>loading</span>"); expect(storage).not.toHaveBeenCalled();
  });
});
