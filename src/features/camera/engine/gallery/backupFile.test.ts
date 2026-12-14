import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isNative } from "@/features/platform/native/capabilities";
import { Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { exportGalleryBackupFile } from "./backupFile";

vi.mock("@/features/platform/native/capabilities", () => ({ isNative: vi.fn() }));
vi.mock("@capacitor/filesystem", () => ({ Filesystem: { writeFile: vi.fn() }, Directory: { Cache: "CACHE" }, Encoding: { UTF8: "utf8" } }));
vi.mock("@capacitor/share", () => ({ Share: { share: vi.fn() } }));
const link = { href: "", download: "", click: vi.fn() };
beforeEach(() => {
  vi.clearAllMocks(); vi.useFakeTimers();
  vi.mocked(isNative).mockReturnValue(false);
  vi.mocked(Filesystem.writeFile).mockResolvedValue({ uri: "file:///cache/backup.json" });
  vi.mocked(Share.share).mockResolvedValue({ activityType: "" });
  link.click.mockReset();
  vi.stubGlobal("document", { createElement: vi.fn(() => link) });
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:backup");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("gallery backup document delivery", () => {
  it("downloads JSON in the browser and releases its object URL", async () => {
    expect(await exportGalleryBackupFile('{"نص":1}')).toBe("download-request");
    expect(link.download).toMatch(/^cineai-gallery-organization-\d+\.json$/);
    expect(link.click).toHaveBeenCalledTimes(1);
    const blob = vi.mocked(URL.createObjectURL).mock.calls[0][0] as Blob;
    expect(blob.type).toBe("application/json");
    expect(await blob.text()).toBe('{"نص":1}');
    await vi.advanceTimersByTimeAsync(4000);
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:backup");
    expect(Filesystem.writeFile).not.toHaveBeenCalled();
  });

  it("stages native JSON as UTF-8 in cache and shares it as a document", async () => {
    vi.mocked(isNative).mockReturnValue(true);
    expect(await exportGalleryBackupFile('{"نص":1}')).toBe("share-request");
    expect(Filesystem.writeFile).toHaveBeenCalledWith(expect.objectContaining({ data: '{"نص":1}', directory: "CACHE", encoding: "utf8", recursive: true,
      path: expect.stringMatching(/^cineai-backups\/.+\/cineai-gallery-organization-\d+\.json$/) }));
    expect(Share.share).toHaveBeenCalledWith(expect.objectContaining({ files: ["file:///cache/backup.json"] }));
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it("surfaces native sharing failures without reporting a successful browser fallback", async () => {
    vi.mocked(isNative).mockReturnValue(true);
    vi.mocked(Share.share).mockRejectedValue(new Error("share cancelled"));
    await expect(exportGalleryBackupFile("{}")).rejects.toThrow("share cancelled");
    expect(link.click).not.toHaveBeenCalled();
  });

  it("does not open sharing if cache staging fails", async () => {
    vi.mocked(isNative).mockReturnValue(true);
    vi.mocked(Filesystem.writeFile).mockRejectedValue(new Error("cache full"));
    await expect(exportGalleryBackupFile("{}")).rejects.toThrow("cache full");
    expect(Share.share).not.toHaveBeenCalled();
  });

  it("cleans up a browser URL even when the download click fails", async () => {
    link.click.mockImplementation(() => { throw new Error("download failed"); });
    await expect(exportGalleryBackupFile("{}")).rejects.toThrow("download failed");
    await vi.advanceTimersByTimeAsync(4000);
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
  });
});
