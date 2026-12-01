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
    if ("close" in f.bitmap) f.bitmap.close();
    else { f.bitmap.width = 1; f.bitmap.height = 1; }
  }
}

/** Wait for a new decoded frame; older engines use a monotonic media-time fallback. */
function freshFrame(video: HTMLVideoElement, previous: number, check: () => void, signal?: AbortSignal): Promise<number> {
  return new Promise((resolve, reject) => {
    let callback: number | undefined;
    let poll: ReturnType<typeof setTimeout> | undefined;
    let settled = false;
    const finish = (error: unknown, time = 0) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      if (poll !== undefined) clearTimeout(poll);
      if (callback !== undefined) video.cancelVideoFrameCallback?.(callback);
      signal?.removeEventListener("abort", abort);
      if (error) reject(error); else resolve(time);
    };
    const abort = () => finish(new DOMException("Camera source interrupted", "AbortError"));
    const deadline = setTimeout(() => finish(new Error("No new camera frame")), 1500);
    const schedule = () => {
      try {
        check();
        if (typeof video.requestVideoFrameCallback === "function") {
          callback = video.requestVideoFrameCallback((_now, metadata) => {
            callback = undefined;
            inspect(metadata.mediaTime);
          });
        } else poll = setTimeout(() => inspect(video.currentTime), 20);
      } catch (e) { finish(e); }
    };
    const inspect = (time: number) => {
      try {
        check();
        if (Number.isFinite(time) && time > previous) finish(null, time);
        else if (time < previous) finish(new Error("Camera frame timestamp regressed"));
        else schedule();
      } catch (e) { finish(e); }
    };
    signal?.addEventListener("abort", abort, { once: true });
    schedule();
  });
}

export async function captureBurst(video: HTMLVideoElement, opts: CaptureOpts): Promise<Burst> {
  const { count, intervalMs = 55, evCurve, signal, onProgress } = opts;
  const sw = video.videoWidth, sh = video.videoHeight, source = video.srcObject;
  const [w,h] = burstDimensions(sw,sh,count);
  const track = typeof MediaStream !== "undefined" && source instanceof MediaStream ? source.getVideoTracks()[0] : undefined;
  const check = () => {
    if (signal?.aborted || document.hidden || video.srcObject !== source ||
      video.videoWidth !== sw || video.videoHeight !== sh || video.readyState < 2 ||
      (track && (track.readyState !== "live" || (source as MediaStream).getVideoTracks()[0] !== track)))
      throw new DOMException("Camera source interrupted", "AbortError");
  };
  const frames: Frame[] = [];
  let previous = -Infinity;
  try {
    for (let i = 0; i < count; i++) {
      check();
      previous = await freshFrame(video, previous, check, signal);
      check();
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
      check();
      if (i < count - 1) await new Promise<void>(resolve => setTimeout(resolve, Math.max(0, Math.min(1000, intervalMs))));
    }
    return { id: crypto.randomUUID(), frames, createdAt: Date.now(), width: w, height: h };
  } catch (e) {
    releaseFrames(frames);
    throw e;
  }
}

export function releaseBurst(b: Burst) { releaseFrames(b.frames); }
