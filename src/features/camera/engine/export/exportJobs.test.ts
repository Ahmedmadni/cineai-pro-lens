import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveMedia } from "@/features/platform/native";
import { decodeExportImage } from "./decodeExportImage";
import { encodeCanvas } from "./encoders";
import { createExportJobs, type ExportSettings } from "./exportJobs";
import { CaptureQueue } from "./CaptureQueue";
import type { Capture } from "../../types";

vi.mock("@/features/platform/native", () => ({ saveMedia: vi.fn() }));
vi.mock("./decodeExportImage", () => ({ decodeExportImage: vi.fn() }));
vi.mock("./encoders", async importOriginal => ({ ...await importOriginal<typeof import("./encoders")>(), encodeCanvas: vi.fn() }));

const settings: ExportSettings = { format: "jpeg", quality: 0.92, maxWidth: 1920, watermark: "", template: "client" };
const shot = (id: string, type: "photo" | "video" = "photo"): Capture => ({
  id, type, url: `blob:${id}`, blob: new Blob([id], { type: type === "photo" ? "image/png" : "video/webm" }),
  mode: type, filter: "Golden", createdAt: 1,
});
let draw: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(saveMedia).mockResolvedValue({ ok: true, via: "download" });
  vi.mocked(decodeExportImage).mockResolvedValue({ naturalWidth: 4000, naturalHeight: 3000 } as HTMLImageElement);
  vi.mocked(encodeCanvas).mockResolvedValue(new Blob(["encoded"], { type: "image/jpeg" }));
  draw = vi.fn();
  vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage: draw }) }) });
});
afterEach(() => vi.unstubAllGlobals());

describe("export batch jobs", () => {
  it("deduplicates captures and gives even fixed/truncated templates unique filenames", () => {
    const capture = shot("same-prefix-a");
    const jobs = createExportJobs([capture, capture, shot("same-prefix-b")], { ...settings, template: "/".repeat(150) }, "batch");
    expect(jobs).toHaveLength(2);
    expect(jobs[0].label).not.toBe(jobs[1].label);
    expect(jobs[0].label).toMatch(/-001\.jpg$/);
    expect(jobs[1].label).toMatch(/-002\.jpg$/);
    expect(jobs.every(job => job.batchId === "batch" && !job.label.includes("/"))).toBe(true);
  });

  it("applies photo settings and exports video bytes unchanged with the true extension", async () => {
    const video = shot("video", "video");
    const jobs = createExportJobs([shot("photo"), video], settings, "mixed");
    const signal = new AbortController().signal;
    const beginCommit = vi.fn();
    for (const job of jobs) await job.run(vi.fn(), signal, beginCommit);
    expect(decodeExportImage).toHaveBeenCalledTimes(1);
    expect(encodeCanvas).toHaveBeenCalledTimes(1);
    expect(draw.mock.calls[0].slice(1)).toEqual([0, 0, 1920, 1440]);
    expect(saveMedia).toHaveBeenNthCalledWith(1, expect.objectContaining({ fileName: "client-001.jpg", mimeType: "image/jpeg" }));
    expect(saveMedia).toHaveBeenNthCalledWith(2, { blob: video.blob, fileName: "client-002.webm", mimeType: "video/webm" });
    expect(beginCommit).toHaveBeenCalledTimes(2);
  });

  it("snapshots the chosen captures and settings before later UI changes", async () => {
    const capture = shot("video", "video");
    const options = { ...settings };
    const [job] = createExportJobs([capture], options, "snapshot");
    capture.blob = new Blob(["changed"], { type: "video/mp4" });
    options.template = "changed";
    await job.run(vi.fn(), new AbortController().signal, vi.fn());
    expect(saveMedia).toHaveBeenCalledWith(expect.objectContaining({ fileName: "client.webm", mimeType: "video/webm" }));
  });

  it("never publishes a cancelled job or a late decode after cancellation", async () => {
    const [job] = createExportJobs([shot("photo")], settings, "cancel");
    const controller = new AbortController();
    controller.abort();
    const beginCommit = vi.fn();
    await expect(job.run(vi.fn(), controller.signal, beginCommit)).rejects.toMatchObject({ name: "AbortError" });
    expect(decodeExportImage).not.toHaveBeenCalled();
    let resolve!: (image: HTMLImageElement) => void;
    vi.mocked(decodeExportImage).mockImplementation(() => new Promise(done => { resolve = done; }));
    const late = new AbortController();
    const pending = job.run(vi.fn(), late.signal, beginCommit);
    late.abort();
    resolve({ naturalWidth: 10, naturalHeight: 10 } as HTMLImageElement);
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(beginCommit).not.toHaveBeenCalled();
    expect(saveMedia).not.toHaveBeenCalled();
  });

  it("continues with the next file after one photo fails before publication", async () => {
    vi.mocked(decodeExportImage).mockRejectedValue(new Error("bad photo"));
    const queue = new CaptureQueue();
    const jobs = queue.enqueueMany(createExportJobs([shot("bad"), shot("good", "video")], settings, "failure"));
    await vi.waitFor(() => expect(jobs[1].status).toBe("done"));
    expect(jobs[0].status).toBe("error");
    expect(jobs[0].attempts).toBe(2);
    expect(saveMedia).toHaveBeenCalledTimes(1);
    expect(saveMedia).toHaveBeenCalledWith(expect.objectContaining({ fileName: "client-002.webm" }));
  });

  it("does not automatically retry an uncertain platform save", async () => {
    vi.mocked(saveMedia).mockResolvedValueOnce({ ok: false, via: "none", error: "publication uncertain" });
    const queue = new CaptureQueue();
    const jobs = queue.enqueueMany(createExportJobs([shot("one", "video"), shot("two", "video")], settings, "save"));
    await vi.waitFor(() => expect(jobs[1].status).toBe("done"));
    expect(jobs[0].status).toBe("error");
    expect(jobs[0].attempts).toBe(1);
    expect(saveMedia).toHaveBeenCalledTimes(2);
  });

  it("rejects empty or unsupported media before starting platform publication", async () => {
    const empty = shot("empty", "video");
    empty.blob = new Blob([], { type: "video/webm" });
    const unknown = shot("unknown", "video");
    unknown.blob = new Blob(["x"], { type: "application/octet-stream" });
    const beginCommit = vi.fn();
    for (const job of createExportJobs([empty, unknown], settings, "invalid")) {
      await expect(job.run(vi.fn(), new AbortController().signal, beginCommit)).rejects.toThrow();
    }
    expect(beginCommit).not.toHaveBeenCalled();
    expect(saveMedia).not.toHaveBeenCalled();
  });
});
