// Milestone 3 — Lightweight frame alignment.
// Uses a downsampled luminance projection + integer translational search.
// Enough for handheld micro-jitter; not a substitute for full optical flow.
import type { Frame } from "./types";

const DOWNSCALE = 128; // max projection length

function toLumaProjections(f: Frame): { rows: Float32Array; cols: Float32Array; w: number; h: number } {
  const scale = Math.min(1, DOWNSCALE / Math.max(f.width, f.height));
  const w = Math.max(16, Math.round(f.width * scale));
  const h = Math.max(16, Math.round(f.height * scale));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(f.bitmap as CanvasImageSource, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const rows = new Float32Array(h);
  const cols = new Float32Array(w);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      rows[y] += l; cols[x] += l;
    }
  }
  return { rows, cols, w, h };
}

function bestShift(a: Float32Array, b: Float32Array, maxShift: number): number {
  let best = 0, bestErr = Infinity;
  for (let s = -maxShift; s <= maxShift; s++) {
    let err = 0, n = 0;
    for (let i = 0; i < a.length; i++) {
      const j = i + s;
      if (j < 0 || j >= b.length) continue;
      const d = a[i] - b[j];
      err += d * d; n++;
    }
    if (n === 0) continue;
    err /= n;
    if (err < bestErr) { bestErr = err; best = s; }
  }
  return best;
}

export type Offset = { dx: number; dy: number; err: number };

export function estimateOffsets(frames: Frame[]): Offset[] {
  if (frames.length === 0) return [];
  const ref = toLumaProjections(frames[0]);
  const maxShift = Math.max(4, Math.round(ref.w * 0.06));
  const scaleX = frames[0].width / ref.w;
  const scaleY = frames[0].height / ref.h;
  const out: Offset[] = [{ dx: 0, dy: 0, err: 0 }];
  for (let i = 1; i < frames.length; i++) {
    const p = toLumaProjections(frames[i]);
    const dx = Math.round(bestShift(ref.cols, p.cols, maxShift) * scaleX);
    const dy = Math.round(bestShift(ref.rows, p.rows, maxShift) * scaleY);
    out.push({ dx, dy, err: 0 });
  }
  return out;
}

/** Draws an aligned frame onto ctx using the given offset. */
export function drawAligned(
  ctx: CanvasRenderingContext2D, frame: Frame, offset: Offset,
) {
  ctx.drawImage(frame.bitmap as CanvasImageSource, offset.dx, offset.dy);
}
