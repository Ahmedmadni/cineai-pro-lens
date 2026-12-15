import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isNative } from "@/features/platform/native/capabilities";
import { Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { saveMedia } from "@/features/platform/native/bridge";
import { MEDIA_CHUNK_BYTES, readBlobAsBase64 } from "@/features/platform/native/mediaChunks";
import type { Capture } from "../../types";
import { shareOriginalCapture } from "./originalShare";

vi.mock("@/features/platform/native/capabilities", () => ({ isNative: vi.fn() }));
vi.mock("@/features/platform/native/bridge", () => ({ saveMedia: vi.fn() }));
vi.mock("@capacitor/filesystem", () => ({ Filesystem: { writeFile: vi.fn(), appendFile: vi.fn(), deleteFile: vi.fn() }, Directory: { Cache: "CACHE" } }));
vi.mock("@capacitor/share", () => ({ Share: { canShare: vi.fn(), share: vi.fn() } }));
vi.mock("@/features/platform/native/mediaChunks", async importOriginal => {
  const actual = await importOriginal<typeof import("@/features/platform/native/mediaChunks")>();
  return { ...actual, readBlobAsBase64: vi.fn(async (blob: Blob) => Buffer.from(await blob.arrayBuffer()).toString("base64")) };
});
const capture = (blob = new Blob(["أصل"], { type: "image/png" })): Capture => ({ id: "one", type: "photo", blob, url: "blob:original", filter: "Golden", mode: "photo", createdAt: 1 });
const web = { canShare: vi.fn(), share: vi.fn() };
const createElement = vi.fn();
beforeEach(() => {
  vi.clearAllMocks(); vi.mocked(isNative).mockReturnValue(false);
  vi.mocked(Filesystem.writeFile).mockResolvedValue({ uri: "file:///cache/original.png" });
  vi.mocked(Filesystem.appendFile).mockResolvedValue(undefined); vi.mocked(Filesystem.deleteFile).mockResolvedValue(undefined);
  vi.mocked(Share.canShare).mockResolvedValue({ value: true }); vi.mocked(Share.share).mockResolvedValue({ activityType: "" });
  web.canShare.mockReset().mockReturnValue(true); web.share.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", web); vi.stubGlobal("document", { createElement });
});
afterEach(() => vi.unstubAllGlobals());

describe("sharing original captures", () => {
  it("invokes web file sharing before the first await and preserves bytes/type/name", async () => {
    const source = capture(), promise = shareOriginalCapture(source);
    expect(web.share).toHaveBeenCalledTimes(1);
    expect(await promise).toEqual({ status: "requested" });
    const file = web.share.mock.calls[0][0].files[0] as File;
    expect(file.name).toMatch(/^cineai-photo-one-\d+\.png$/); expect(file.type).toBe("image/png"); expect(await file.text()).toBe(await source.blob.text());
    expect(saveMedia).not.toHaveBeenCalled(); expect(createElement).not.toHaveBeenCalled();
  });
  it("reports unsupported file sharing without downloading or publishing", async () => {
    web.canShare.mockReturnValue(false);
    expect(await shareOriginalCapture(capture())).toEqual({ status: "unsupported" });
    expect(web.share).not.toHaveBeenCalled(); expect(saveMedia).not.toHaveBeenCalled(); expect(createElement).not.toHaveBeenCalled();
  });
  it("handles missing browser file-share APIs", async () => {
    vi.stubGlobal("navigator", {}); expect(await shareOriginalCapture(capture())).toEqual({ status: "unsupported" });
  });
  it("treats web AbortError as cancellation with no fallback", async () => {
    web.share.mockRejectedValue(new DOMException("cancelled", "AbortError"));
    expect(await shareOriginalCapture(capture())).toEqual({ status: "cancelled" }); expect(createElement).not.toHaveBeenCalled();
  });
  it("reports web failures without starting an automatic download", async () => {
    web.share.mockRejectedValue(new Error("denied"));
    expect(await shareOriginalCapture(capture())).toEqual({ status: "failed", error: "SHARE_FAILED" }); expect(createElement).not.toHaveBeenCalled();
  });
  it("rejects empty media and already-cancelled requests before delivery", async () => {
    expect(await shareOriginalCapture(capture(new Blob()))).toEqual({ status: "failed", error: "EMPTY_MEDIA" });
    const controller = new AbortController(); controller.abort();
    expect(await shareOriginalCapture(capture(), controller.signal)).toEqual({ status: "cancelled" }); expect(web.share).not.toHaveBeenCalled();
  });
  it("stages native bytes in bounded chunks and shares only the completed cache URI", async () => {
    vi.mocked(isNative).mockReturnValue(true);
    const bytes = new Uint8Array(MEDIA_CHUNK_BYTES * 2 + 17).fill(81);
    expect(await shareOriginalCapture({ ...capture(new Blob([bytes], { type: "video/webm" })), type: "video" })).toEqual({ status: "requested" });
    expect(readBlobAsBase64).toHaveBeenCalledTimes(3); expect(Filesystem.writeFile).toHaveBeenCalledTimes(1); expect(Filesystem.appendFile).toHaveBeenCalledTimes(2);
    for (const [chunk] of vi.mocked(readBlobAsBase64).mock.calls) expect(chunk.size).toBeLessThanOrEqual(MEDIA_CHUNK_BYTES);
    const first = vi.mocked(Filesystem.writeFile).mock.calls[0][0];
    expect(first.path).toMatch(/^cineai-share\/.+\/cineai-video-one-\d+\.webm$/); expect(first.directory).toBe("CACHE"); expect(first.encoding).toBeUndefined();
    const encoded = [first.data as string, ...vi.mocked(Filesystem.appendFile).mock.calls.map(([value]) => value.data as string)];
    expect(Buffer.concat(encoded.map(value => Buffer.from(value, "base64"))).equals(Buffer.from(bytes))).toBe(true);
    expect(Share.share).toHaveBeenCalledWith(expect.objectContaining({ files: ["file:///cache/original.png"] }));
    expect(vi.mocked(Share.share).mock.invocationCallOrder[0]).toBeGreaterThan(vi.mocked(Filesystem.appendFile).mock.invocationCallOrder.at(-1)!);
    expect(saveMedia).not.toHaveBeenCalled(); expect(Filesystem.deleteFile).not.toHaveBeenCalled();
  });
  it("does not stage files when native sharing is unavailable", async () => {
    vi.mocked(isNative).mockReturnValue(true); vi.mocked(Share.canShare).mockResolvedValue({ value: false });
    expect(await shareOriginalCapture(capture())).toEqual({ status: "unsupported" }); expect(Filesystem.writeFile).not.toHaveBeenCalled();
  });
  it("cleans up a failed first write without opening the share sheet", async () => {
    vi.mocked(isNative).mockReturnValue(true); vi.mocked(Filesystem.writeFile).mockRejectedValue(new Error("cache full"));
    expect(await shareOriginalCapture(capture())).toEqual({ status: "failed", error: "STAGING_FAILED" });
    expect(Filesystem.deleteFile).toHaveBeenCalledTimes(1); expect(Share.share).not.toHaveBeenCalled();
  });
  it("cleans up incomplete appended data without sharing a partial file", async () => {
    vi.mocked(isNative).mockReturnValue(true); vi.mocked(Filesystem.appendFile).mockRejectedValue(new Error("append failed"));
    expect(await shareOriginalCapture(capture(new Blob([new Uint8Array(MEDIA_CHUNK_BYTES + 1)])))).toEqual({ status: "failed", error: "STAGING_FAILED" });
    expect(Share.share).not.toHaveBeenCalled(); expect(Filesystem.deleteFile).toHaveBeenCalledTimes(1);
  });
  it("retains a handed-off file when the native sheet is cancelled", async () => {
    vi.mocked(isNative).mockReturnValue(true); vi.mocked(Share.share).mockRejectedValue(new Error("Share canceled"));
    expect(await shareOriginalCapture(capture())).toEqual({ status: "cancelled" }); expect(Filesystem.deleteFile).not.toHaveBeenCalled(); expect(saveMedia).not.toHaveBeenCalled();
  });
  it("retains potentially handed-off files after an uncertain native error", async () => {
    vi.mocked(isNative).mockReturnValue(true); vi.mocked(Share.share).mockRejectedValue(new Error("unknown failure"));
    expect(await shareOriginalCapture(capture())).toEqual({ status: "failed", error: "SHARE_FAILED" }); expect(Filesystem.deleteFile).not.toHaveBeenCalled();
  });
  it("aborts native staging between chunks and removes its partial file", async () => {
    vi.mocked(isNative).mockReturnValue(true); const controller = new AbortController();
    vi.mocked(Filesystem.writeFile).mockImplementation(async () => { controller.abort(); return { uri: "file:///cache/partial" }; });
    expect(await shareOriginalCapture(capture(new Blob([new Uint8Array(MEDIA_CHUNK_BYTES + 1)])), controller.signal)).toEqual({ status: "cancelled" });
    expect(Filesystem.appendFile).not.toHaveBeenCalled(); expect(Share.share).not.toHaveBeenCalled(); expect(Filesystem.deleteFile).toHaveBeenCalledTimes(1);
  });
  it("checks cancellation after the final write and before opening the sheet", async () => {
    vi.mocked(isNative).mockReturnValue(true); const controller = new AbortController();
    vi.mocked(Filesystem.writeFile).mockImplementation(async () => { controller.abort(); return { uri: "file:///cache/complete" }; });
    expect(await shareOriginalCapture(capture(), controller.signal)).toEqual({ status: "cancelled" }); expect(Share.share).not.toHaveBeenCalled(); expect(Filesystem.deleteFile).toHaveBeenCalledTimes(1);
  });
});
