import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isNative } from "@/features/platform/native/capabilities";
import { Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { copyCaptureMetadata, exportCaptureMetadataFile } from "./metadataFile";
import { exportJsonDocument } from "./jsonDocumentFile";

vi.mock("@/features/platform/native/capabilities", () => ({ isNative: vi.fn() }));
vi.mock("@capacitor/filesystem", () => ({ Filesystem: { writeFile: vi.fn() }, Directory: { Cache: "CACHE" }, Encoding: { UTF8: "utf8" } }));
vi.mock("@capacitor/share", () => ({ Share: { share: vi.fn() } }));
const link = { href: "", download: "", click: vi.fn() };
const text = '{"captureId":"لقطة","library":{"tags":["عميل الرياض"]}}';
beforeEach(() => {
  vi.clearAllMocks(); vi.useFakeTimers();
  vi.mocked(isNative).mockReturnValue(false);
  vi.mocked(Filesystem.writeFile).mockResolvedValue({ uri: "file:///cache/metadata.json" });
  vi.mocked(Share.share).mockResolvedValue({ activityType: "" });
  link.click.mockReset();
  vi.stubGlobal("document", { createElement: vi.fn(() => link) });
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:metadata");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("capture metadata delivery", () => {
  it("copies the exact snapshot only after the clipboard operation resolves", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await copyCaptureMetadata(text); expect(writeText).toHaveBeenCalledExactlyOnceWith(text);
  });
  it("reports an unavailable clipboard with an export alternative", async () => {
    vi.stubGlobal("navigator", {});
    await expect(copyCaptureMetadata(text)).rejects.toThrow("استخدم تصدير JSON");
  });
  it("handles rejected clipboard permissions without leaking an uncaught browser error", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    await expect(copyCaptureMetadata(text)).rejects.toThrow("إذن الحافظة");
  });
  it("downloads UTF-8 JSON with a safe capture filename and releases the object URL", async () => {
    expect(await exportCaptureMetadataFile(text, '../لقطة/"')).toBe("download-request");
    expect(link.download).toMatch(/^cineai-meta-capture-\d+\.json$/);
    expect(link.click).toHaveBeenCalledTimes(1);
    const blob = vi.mocked(URL.createObjectURL).mock.calls[0][0] as Blob;
    expect(blob.type).toBe("application/json"); expect(await blob.text()).toBe(text);
    await vi.advanceTimersByTimeAsync(4000); expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:metadata");
  });
  it("stages native metadata separately from organization backups and shares the returned URI", async () => {
    vi.mocked(isNative).mockReturnValue(true);
    expect(await exportCaptureMetadataFile(text, "capture-1")).toBe("share-request");
    expect(Filesystem.writeFile).toHaveBeenCalledWith(expect.objectContaining({ data: text, directory: "CACHE", encoding: "utf8", recursive: true,
      path: expect.stringMatching(/^cineai-metadata\/.+\/cineai-meta-capture-1-\d+\.json$/) }));
    expect(Share.share).toHaveBeenCalledWith({ title: "بيانات لقطة CineAI", dialogTitle: "احفظ بيانات اللقطة", files: ["file:///cache/metadata.json"] });
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
  it("does not request sharing if cache staging fails", async () => {
    vi.mocked(isNative).mockReturnValue(true); vi.mocked(Filesystem.writeFile).mockRejectedValue(new Error("cache full"));
    await expect(exportCaptureMetadataFile(text, "one")).rejects.toThrow("cache full");
    expect(Share.share).not.toHaveBeenCalled(); expect(link.click).not.toHaveBeenCalled();
  });
  it("propagates share rejection without issuing a browser download fallback", async () => {
    vi.mocked(isNative).mockReturnValue(true); vi.mocked(Share.share).mockRejectedValue(new Error("cancelled"));
    await expect(exportCaptureMetadataFile(text, "one")).rejects.toThrow("cancelled");
    expect(Filesystem.writeFile).toHaveBeenCalledTimes(1); expect(link.click).not.toHaveBeenCalled();
  });
  it("rejects unsafe document paths before creating files or URLs", async () => {
    const options = { text, title: "data", dialogTitle: "save", folder: "cineai-metadata" as const };
    for (const fileName of ["../x.json", "/tmp/x.json", "x\\y.json", "x.json/", "x.txt", ".json", "a".repeat(181) + ".json"]) {
      await expect(exportJsonDocument({ ...options, fileName })).rejects.toThrow("غير صالح");
    }
    await expect(exportJsonDocument({ ...options, fileName: "safe.json", folder: "../unsafe" as "cineai-metadata" })).rejects.toThrow();
    expect(Filesystem.writeFile).not.toHaveBeenCalled(); expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
  it("releases browser URLs after a failed download request", async () => {
    link.click.mockImplementation(() => { throw new Error("download blocked"); });
    await expect(exportCaptureMetadataFile(text, "one")).rejects.toThrow("download blocked");
    await vi.advanceTimersByTimeAsync(4000); expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:metadata");
  });
});
