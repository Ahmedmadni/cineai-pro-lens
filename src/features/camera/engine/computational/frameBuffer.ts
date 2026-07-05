// Milestone 3 — Multi-frame capture from a live <video> source.
// Uses OffscreenCanvas when available; falls back to <canvas>.
import type { Burst, Frame } from "./types";

type CaptureOpts = {
  count: number;
  intervalMs?: number;
  /** Optional exposure bias curve (stops) applied via canvas brightness. */
  evCurve?: number[];
  signal?: AbortSignal;
  onProgress?: (i: number, n: number) => void;
};

const makeCanvas = (w: number, h: number) => {
  if (typeof OffscreenCanvas !== "undefined") {
    return new OffscreenCanvas(w, h) as unknown as HTMLCanvasElement;
  }
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
};

export async function captureBurst(
  video: HTMLVideoElement,
  opts: CaptureOpts,
): Promise<Burst> {
  const { count, intervalMs = 55, evCurve, signal, onProgress } = opts;
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) throw new Error("video not ready");

  const frames: Frame[] = [];
  for (let i = 0; i < count; i++) {
    if (signal?.aborted) throw new DOMException("aborted", "AbortError");
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    const ev = evCurve?.[i] ?? 0;
    if (ev !== 0) ctx.filter = `brightness(${Math.pow(2, ev)})`;
    ctx.drawImage(video, 0, 0, w, h);
    ctx.filter = "none";
    const bitmap = typeof createImageBitmap === "function"
      ? await createImageBitmap(canvas)
      : (canvas as unknown as ImageBitmap);
    frames.push({ bitmap, width: w, height: h, ev, t: performance.now() });
    onProgress?.(i + 1, count);
    if (i < count - 1) await new Promise((r) => setTimeout(r, intervalMs));
  }

  return {
    id: crypto.randomUUID(),
    frames,
    createdAt: Date.now(),
    width: w,
    height: h,
  };
}

export function releaseBurst(b: Burst) {
  for (const f of b.frames) {
    if ("close" in f.bitmap && typeof f.bitmap.close === "function") {
      (f.bitmap as ImageBitmap).close();
    }
  }
}
