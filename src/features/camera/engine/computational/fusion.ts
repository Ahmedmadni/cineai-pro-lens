// Milestone 3 — Core fusion primitives shared by HDR / night / super-res.
// All operations run on ImageData in the main thread; heavy ops can later
// migrate to WebGL / Workers without changing consumers.
import { drawAligned, estimateOffsets, type Offset } from "./align";
import type { Burst, Frame } from "./types";

export function newCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}

export function frameToImageData(f: Frame): ImageData {
  const c = newCanvas(f.width, f.height);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(f.bitmap as CanvasImageSource, 0, 0);
  const data = ctx.getImageData(0, 0, f.width, f.height);
  c.width = c.height = 1;
  return data;
}

/** Simple mean fusion with per-pixel weights (weight function receives luma 0..1). */
export function meanFuse(
  burst: Burst,
  offsets: Offset[],
  weight: (l: number, ev: number) => number = () => 1,
  deghostThreshold = 0, // 0 disables
): ImageData {
  const { width: w, height: h } = burst;
  const acc = new Float32Array(w * h * 3);
  const wAcc = new Float32Array(w * h);
  const refData = frameToImageData(burst.frames[0]);

  for (let i = 0; i < burst.frames.length; i++) {
    const f = burst.frames[i];
    const off = offsets[i] ?? { dx: 0, dy: 0, err: 0 };
    const c = newCanvas(w, h);
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    drawAligned(ctx, f, off);
    const img = ctx.getImageData(0, 0, w, h);
    c.width = c.height = 1;
    const evGain = Math.pow(2, -f.ev); // normalise to metered

    for (let p = 0; p < w * h; p++) {
      const s = p * 4, d = p * 3;
      if (img.data[s + 3] === 0) continue; // shifted transparent border is not a black pixel
      const r = img.data[s] * evGain;
      const g = img.data[s + 1] * evGain;
      const b = img.data[s + 2] * evGain;
      const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

      // Deghost: reject pixels that diverge too much from the reference frame.
      if (deghostThreshold > 0 && i > 0) {
        const rr = refData.data[s], rg = refData.data[s + 1], rb = refData.data[s + 2];
        const diff = (Math.abs(r - rr) + Math.abs(g - rg) + Math.abs(b - rb)) / (3 * 255);
        if (diff > deghostThreshold) continue;
      }

      const wgt = weight(luma, f.ev);
      acc[d] += r * wgt;
      acc[d + 1] += g * wgt;
      acc[d + 2] += b * wgt;
      wAcc[p] += wgt;
    }
  }

  const out = new ImageData(w, h);
  for (let p = 0; p < w * h; p++) {
    const d = p * 3, s = p * 4;
    const wgt = wAcc[p];
    out.data[s] = wgt > 0 ? Math.min(255, acc[d] / wgt) : refData.data[s];
    out.data[s + 1] = wgt > 0 ? Math.min(255, acc[d + 1] / wgt) : refData.data[s + 1];
    out.data[s + 2] = wgt > 0 ? Math.min(255, acc[d + 2] / wgt) : refData.data[s + 2];
    out.data[s + 3] = 255;
  }
  return out;
}

export function alignBurst(burst: Burst) {
  return estimateOffsets(burst.frames);
}

export async function canvasToBlob(c: HTMLCanvasElement, quality = 0.95): Promise<Blob> {
  return new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error("encode failed"))), "image/jpeg", quality),
  );
}
