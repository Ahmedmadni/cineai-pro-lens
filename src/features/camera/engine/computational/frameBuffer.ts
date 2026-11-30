import type { Burst, Frame } from "./types";
import { stackDimensions } from "../filters/frameStackMath";

type CaptureOpts = {
  count: number;
  intervalMs?: number;
  /** Synthetic SDR brightness only, not sensor exposure. */
  evCurve?: number[];
  signal?: AbortSignal;
  onProgress?: (i: number, n: number) => void;
};

export function burstDimensions(width: number, height: number, count: number): [number, number] {
  if (!Number.isSafeInteger(count) || count < 1 || count > 12) throw new Error("Invalid burst size");
  return stackDimensions(width, height, Math.min(2_000_000, Math.floor(48 * 1024 * 1024 / (4 * count))));
}

function releaseFrames(frames: Frame[]) {
  for (const f of frames) {
    if ("close" in f.bitmap && typeof f.bitmap.close === "function") f.bitmap.close();
    else { f.bitmap.width = 1; f.bitmap.height = 1; }
  }
}

export async function captureBurst(video: HTMLVideoElement, opts: CaptureOpts): Promise<Burst> {
  const { count, intervalMs = 55, evCurve, signal, onProgress } = opts;
  const sw = video.videoWidth, sh = video.videoHeight, source = video.srcObject;
  const [w,h] = burstDimensions(sw,sh,count);
  const check = () => {
    if (signal?.aborted || document.hidden || video.srcObject !== source ||
      video.videoWidth !== sw || video.videoHeight !== sh || video.readyState < 2 ||
      (source instanceof MediaStream && !source.getVideoTracks().some(t => t.readyState === "live")))
      throw new DOMException("Camera source interrupted", "AbortError");
  };
  const frames: Frame[] = [];
  let previous = -1;
  try {
    for (let i = 0; i < count; i++) {
      check();
      const deadline = performance.now() + 1500;
      while (video.currentTime === previous) {
        check();
        if (performance.now() >= deadline) throw new Error("No new camera frame");
        await new Promise<void>(resolve => setTimeout(resolve, 20));
      }
      previous = video.currentTime;
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      let retained = false;
      try {
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas unavailable");
        const ev = evCurve?.[i] ?? 0;
        if (ev !== 0) ctx.filter = `brightness(${Math.pow(2, ev)})`;
        ctx.drawImage(video, 0, 0, w, h);
        const bitmap = typeof createImageBitmap === "function" ? await createImageBitmap(canvas) : canvas;
        retained = bitmap === canvas;
        frames.push({ bitmap, width: w, height: h, ev, t: performance.now() });
        check();
      } finally {
        if (!retained) canvas.width = canvas.height = 1;
      }
      onProgress?.(i + 1, count);
      if (i < count - 1) await new Promise<void>(resolve => setTimeout(resolve, Math.max(0, Math.min(1000, intervalMs))));
    }
    return { id: crypto.randomUUID(), frames, createdAt: Date.now(), width: w, height: h };
  } catch (e) {
    releaseFrames(frames);
    throw e;
  }
}

export function releaseBurst(b: Burst) { releaseFrames(b.frames); }
