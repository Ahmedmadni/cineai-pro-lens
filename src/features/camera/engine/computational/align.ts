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
  c.width = c.height = 1;
  return { rows, cols, w, h };
}

/** Search a moving projection using normalized correlation, not raw brightness error.
 * Return the DRAW offset: if a feature moved right, the frame must move left.
 * Flat or ambiguous projections do not justify a nonzero translation.
 */
export function projectionOffset(a: Float32Array, b: Float32Array, maxShift: number): { shift: number; err: number } {
  if (a.length !== b.length || a.length < 4) return { shift: 0, err: 1 };
  const limit = Math.min(Math.max(0, Math.floor(maxShift)), Math.floor(a.length / 4));
  let best = 0, bestScore = -Infinity, bestCorrelation = 0;
  for (let s = -limit; s <= limit; s++) {
    let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0, n = 0;
    for (let i = 0; i < a.length; i++) {
      const j = i + s;
      if (j < 0 || j >= b.length) continue;
      const x = a[i], y = b[j];
      sa += x; sb += y; aa += x*x; bb += y*y; ab += x*y; n++;
    }
    const va = aa-sa*sa/n, vb = bb-sb*sb/n;
    if (va <= 1e-6 || vb <= 1e-6) continue;
    const correlation = Math.max(-1, Math.min(1, (ab-sa*sb/n)/Math.sqrt(va*vb)));
    const score = correlation - 0.002*Math.abs(s);
    if (score > bestScore + 1e-8 || (Math.abs(score-bestScore) <= 1e-8 && Math.abs(s) < Math.abs(best))) {
      best = s; bestScore = score; bestCorrelation = correlation;
    }
  }
  if (!Number.isFinite(bestScore) || bestCorrelation < 0.35) return { shift: 0, err: 1 };
  return { shift: best === 0 ? 0 : -best, err: 1-bestCorrelation };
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
    const x = projectionOffset(ref.cols, p.cols, maxShift);
    const y = projectionOffset(ref.rows, p.rows, maxShift);
    const dx = Math.round(x.shift * scaleX);
    const dy = Math.round(y.shift * scaleY);
    out.push({ dx, dy, err: (x.err + y.err) / 2 });
  }
  return out;
}

/** Draws an aligned frame onto ctx using the given offset. */
export function drawAligned(
  ctx: CanvasRenderingContext2D, frame: Frame, offset: Offset,
) {
  ctx.drawImage(frame.bitmap as CanvasImageSource, offset.dx, offset.dy);
}
