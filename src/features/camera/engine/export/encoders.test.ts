import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encodeCanvas, exportDimensions } from "./encoders";

describe("export dimensions", () => {
  it("keeps at least one pixel on each axis when reducing extreme panoramas", () => {
    expect(exportDimensions(100_000, 1, 1080)).toEqual({ width: 1080, height: 1 });
    expect(exportDimensions(4000, 3000, 1920)).toEqual({ width: 1920, height: 1440 });
  });
  it("preserves portrait proportions and never upscales", () => {
    expect(exportDimensions(3000, 4000, 1080)).toEqual({ width: 1080, height: 1440 });
    expect(exportDimensions(600, 800, 1080)).toEqual({ width: 600, height: 800 });
    expect(exportDimensions(600, 800)).toEqual({ width: 600, height: 800 });
  });
  it.each([[0, 100, 0], [100, 0, 0], [NaN, 100, 0], [100, Infinity, 0], [100, 100, -1], [100, 100, 0.5]])(
    "rejects invalid dimensions %s × %s / %s", (width, height, maxWidth) => {
      expect(() => exportDimensions(width, height, maxWidth)).toThrow();
    });
});

describe("export encoder lifecycle", () => {
  let callback: BlobCallback;
  let canvas: { width: number; height: number; getContext: ReturnType<typeof vi.fn>; toBlob: ReturnType<typeof vi.fn> };
  const source = { width: 4000, height: 3000 } as HTMLCanvasElement;
  beforeEach(() => {
    vi.useFakeTimers();
    canvas = { width: 0, height: 0, getContext: vi.fn(() => ({ drawImage: vi.fn() })),
      toBlob: vi.fn((cb: BlobCallback) => { callback = cb; }) };
    vi.stubGlobal("document", { createElement: vi.fn(() => canvas) });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("returns the requested format and releases its canvas", async () => {
    const result = encodeCanvas(source, { format: "jpeg", maxWidth: 1920 });
    expect([canvas.width, canvas.height]).toEqual([1920, 1440]);
    const blob = new Blob(["jpeg"], { type: "image/jpeg" });
    callback(blob);
    expect(await result).toBe(blob);
    expect([canvas.width, canvas.height]).toEqual([1, 1]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("rejects unsupported format fallbacks and empty results", async () => {
    const result = encodeCanvas(source, { format: "avif" });
    callback(new Blob(["png fallback"], { type: "image/png" }));
    await expect(result).rejects.toThrow("غير مدعومة");
    const empty = encodeCanvas(source, { format: "png" });
    callback(null);
    await expect(empty).rejects.toThrow();
    expect([canvas.width, canvas.height]).toEqual([1, 1]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cancels an encoding that has not called back and ignores its late result", async () => {
    const controller = new AbortController();
    const result = encodeCanvas(source, { format: "jpeg", signal: controller.signal });
    const rejection = expect(result).rejects.toMatchObject({ name: "AbortError" });
    controller.abort();
    await rejection;
    callback(new Blob(["late jpeg"], { type: "image/jpeg" }));
    expect([canvas.width, canvas.height]).toEqual([1, 1]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("times out a missing encoder callback", async () => {
    const result = encodeCanvas(source, { format: "jpeg" });
    const rejection = expect(result).rejects.toThrow("انتهت مهلة");
    await vi.advanceTimersByTimeAsync(30_000);
    await rejection;
    expect([canvas.width, canvas.height]).toEqual([1, 1]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(["draw", "encode"])("releases resources after a synchronous %s failure", async stage => {
    if (stage === "draw") canvas.getContext.mockReturnValue({ drawImage: () => { throw new Error("draw"); } });
    else canvas.toBlob.mockImplementation(() => { throw new Error("encode"); });
    await expect(encodeCanvas(source, { format: "jpeg" })).rejects.toThrow(stage);
    expect([canvas.width, canvas.height]).toEqual([1, 1]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does not allocate a canvas after cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(encodeCanvas(source, { format: "jpeg", signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
    expect(document.createElement).not.toHaveBeenCalled();
  });
});
