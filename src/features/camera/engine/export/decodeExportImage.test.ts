import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decodeExportImage } from "./decodeExportImage";
import { CaptureQueue } from "./CaptureQueue";

class FakeImage {
  static instances: FakeImage[] = [];
  naturalWidth = 4000;
  naturalHeight = 3000;
  src = "";
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  removeAttribute = vi.fn(() => { this.src = ""; });
  constructor() { FakeImage.instances.push(this); }
}

beforeEach(() => {
  vi.useFakeTimers();
  FakeImage.instances = [];
  vi.stubGlobal("Image", FakeImage);
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:export-test");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("export image decoding", () => {
  it("releases the URL, callbacks and timer after a successful decode", async () => {
    const image = decodeExportImage(new Blob(["photo"]), new AbortController().signal);
    const instance = FakeImage.instances[0];
    instance.onload!();
    expect(await image).toBe(instance);
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:export-test");
    expect(instance.onload).toBeNull();
    expect(instance.onerror).toBeNull();
    expect(instance.removeAttribute).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cancels a stalled decode immediately and ignores a late callback", async () => {
    const controller = new AbortController();
    const image = decodeExportImage(new Blob(["photo"]), controller.signal);
    const instance = FakeImage.instances[0];
    const lateLoad = instance.onload!;
    const rejection = expect(image).rejects.toMatchObject({ name: "AbortError" });
    controller.abort();
    await rejection;
    lateLoad();
    expect(instance.src).toBe("");
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("times out a decode that never sends load or error", async () => {
    const image = decodeExportImage(new Blob(["photo"]), new AbortController().signal);
    const rejection = expect(image).rejects.toThrow("انتهت مهلة");
    await vi.advanceTimersByTimeAsync(15_000);
    await rejection;
    expect(FakeImage.instances[0].src).toBe("");
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(["error", "empty dimensions"])("cleans up after %s", async failure => {
    const image = decodeExportImage(new Blob(["photo"]), new AbortController().signal);
    const rejection = expect(image).rejects.toThrow();
    const instance = FakeImage.instances[0];
    if (failure === "error") instance.onerror!();
    else { instance.naturalWidth = 0; instance.onload!(); }
    await rejection;
    expect(instance.src).toBe("");
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does not allocate resources for an already cancelled job or empty file", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(decodeExportImage(new Blob(["photo"]), controller.signal)).rejects.toMatchObject({ name: "AbortError" });
    await expect(decodeExportImage(new Blob(), new AbortController().signal)).rejects.toThrow("فارغ");
    expect(FakeImage.instances).toHaveLength(0);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears resources if object URL allocation fails", async () => {
    vi.mocked(URL.createObjectURL).mockImplementation(() => { throw new Error("quota"); });
    await expect(decodeExportImage(new Blob(["photo"]), new AbortController().signal)).rejects.toThrow("quota");
    expect(FakeImage.instances[0].onload).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("lets the next queued export run after cancelling a stalled decode", async () => {
    const queue = new CaptureQueue();
    const stuck = queue.enqueue({ kind: "export", priority: 1, maxAttempts: 2, label: "stuck",
      run: async (_report, signal) => { await decodeExportImage(new Blob(["photo"]), signal); } });
    const run = vi.fn(async () => {});
    const next = queue.enqueue({ kind: "export", priority: 1, maxAttempts: 1, label: "next", run });
    queue.cancel(stuck.id);
    await vi.waitFor(() => expect(queue.list().find(job => job.id === next.id)?.status).toBe("done"));
    expect(run).toHaveBeenCalledTimes(1);
    expect(queue.list().find(job => job.id === stuck.id)?.status).toBe("cancelled");
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
