import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Capture } from "../../types";
import { originalMediaFormat, originalMediaInput, saveOriginalCapture } from "./originalMedia";

vi.mock("@/features/platform/native/capabilities", () => ({ getCapabilities: () => ({ mediaStore: false, filesystem: false }), isNative: () => false, getCapacitor: () => null }));
const capture = (type = "image/png"): Capture => ({ id: "one", type: "photo", blob: new Blob([new Uint8Array([1, 2, 3])], { type }), url: "blob:original", mode: "photo", filter: "Golden", createdAt: 1 });
const link = { href: "", download: "", click: vi.fn() };
beforeEach(() => {
  vi.useFakeTimers(); link.click.mockReset();
  vi.stubGlobal("document", { createElement: vi.fn(() => link) });
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:delivery");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("original capture delivery", () => {
  it("uses the declared image MIME rather than assuming JPEG", () => {
    expect(originalMediaFormat(" IMAGE/PNG ;unused=1")).toEqual({ extension: "png", mime: "image/png" });
    expect(originalMediaFormat("image/jpg")).toEqual({ extension: "jpg", mime: "image/jpeg" });
    expect(originalMediaFormat("image/webp").extension).toBe("webp"); expect(originalMediaFormat("image/avif").extension).toBe("avif");
    expect(originalMediaFormat("image/heic").extension).toBe("heic"); expect(originalMediaFormat("image/tiff").extension).toBe("tif");
  });
  it("keeps video container extensions after codec-parameter normalization", () => {
    expect(originalMediaFormat("video/webm;codecs=vp9")).toEqual({ extension: "webm", mime: "video/webm" });
    expect(originalMediaFormat("video/mp4").extension).toBe("mp4"); expect(originalMediaFormat("video/ogg").extension).toBe("ogv");
  });
  it("does not invent image encodings for missing or unknown types", () => {
    expect(originalMediaFormat("")).toEqual({ extension: "bin", mime: "application/octet-stream" });
    expect(originalMediaFormat("application/x-custom")).toEqual({ extension: "bin", mime: "application/x-custom" });
    expect(originalMediaFormat("constructor").extension).toBe("bin");
  });
  it("passes the same Blob and leaves capture data unchanged", () => {
    const source = capture(), input = originalMediaInput(source);
    expect(input.blob).toBe(source.blob); expect(input.mimeType).toBe("image/png"); expect(input.fileName).toMatch(/^cineai-photo-one-\d+\.png$/);
    expect(source.url).toBe("blob:original"); expect(source.blob.type).toBe("image/png"); expect(source.blob.size).toBe(3);
  });
  it("restricts file identifiers to safe path characters and a bounded length", () => {
    expect(originalMediaInput({ ...capture(), id: '../لقطة/"' }).fileName).toMatch(/^cineai-photo-capture-\d+\.png$/);
    expect(originalMediaInput({ ...capture(), id: "A".repeat(200) }).fileName).toMatch(new RegExp(`^cineai-photo-${"A".repeat(40)}-\\d+\\.png$`));
    expect(originalMediaInput({ ...capture(), type: "../unsafe" as "photo" }).fileName).toMatch(/^cineai-photo-one-\d+\.png$/);
  });
  it("refuses empty media before requesting publication", async () => {
    const writer = vi.fn();
    expect(await saveOriginalCapture({ ...capture(), blob: new Blob() }, writer)).toEqual({ ok: false, via: "none", error: "EMPTY_MEDIA" });
    expect(writer).not.toHaveBeenCalled(); expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
  it("returns a failed native result without publishing a browser fallback", async () => {
    const writer = vi.fn().mockResolvedValue({ ok: false, via: "none", error: "native failed" });
    expect(await saveOriginalCapture(capture(), writer)).toEqual({ ok: false, via: "none", error: "native failed" });
    expect(writer).toHaveBeenCalledTimes(1); expect(link.click).not.toHaveBeenCalled();
  });
  it("handles rejected publication without automatically trying a second path", async () => {
    const writer = vi.fn().mockRejectedValue(new Error("uncertain result"));
    expect(await saveOriginalCapture(capture(), writer)).toEqual({ ok: false, via: "none", error: "SAVE_FAILED" });
    expect(writer).toHaveBeenCalledTimes(1); expect(link.click).not.toHaveBeenCalled();
  });
  it("returns the actual native delivery channel and URI", async () => {
    const result = { ok: true, via: "mediastore" as const, uri: "content://photo/1" }, writer = vi.fn().mockResolvedValue(result);
    expect(await saveOriginalCapture(capture(), writer)).toBe(result); expect(writer).toHaveBeenCalledTimes(1);
    expect(writer.mock.calls[0][0].mimeType).toBe("image/png");
  });
  it("does not treat a no-delivery result as success", async () => {
    expect((await saveOriginalCapture(capture(), vi.fn().mockResolvedValue({ ok: true, via: "none" }))).ok).toBe(false);
  });
  it("uses the browser save bridge without re-encoding and revokes its URL", async () => {
    const source = capture(); expect(await saveOriginalCapture(source)).toEqual({ ok: true, via: "download" });
    expect(URL.createObjectURL).toHaveBeenCalledExactlyOnceWith(source.blob); expect(link.download).toMatch(/\.png$/); expect(link.click).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(4000); expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:delivery");
  });
  it("cleans up a browser URL even when its download click fails", async () => {
    link.click.mockImplementation(() => { throw new Error("blocked"); });
    expect((await saveOriginalCapture(capture())).ok).toBe(false); expect(link.click).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(4000); expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:delivery");
  });
});
