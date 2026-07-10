// Phase 2 — Mertens-style exposure fusion (single-scale, edge-aware).
// Operates on a set of aligned same-size ImageDatas (typically the fused
// output plus per-bracket references). Weights combine well-exposedness,
// local contrast (|Laplacian|), and saturation. Temporal stability is
// handled upstream by the burst aligner; motion awareness comes from a
// deghost threshold against the reference.
import { clampU8, luma8 } from "./luma";

export type FusionFrame = { img: ImageData; ev?: number };

function laplacianAbs(luma: Float32Array, w: number, h: number): Float32Array {
  const out = new Float32Array(luma.length);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const v = -luma[i - w] - luma[i - 1] - luma[i + 1] - luma[i + w] + 4 * luma[i];
      out[i] = Math.abs(v);
    }
  }
  return out;
}

export function exposureFusion(frames: FusionFrame[], refIndex = 0, deghost = 0.35): ImageData {
  if (frames.length === 0) throw new Error("exposureFusion: empty");
  if (frames.length === 1) return frames[0].img;
  const { width: w, height: h } = frames[0].img;
  const acc = new Float32Array(w * h * 3);
  const wAcc = new Float32Array(w * h);
  const ref = frames[refIndex].img.data;

  // Per-frame luma + laplacian magnitude (local contrast).
  const lumas: Float32Array[] = frames.map((f) => {
    const arr = new Float32Array(w * h);
    for (let p = 0, i = 0; i < f.img.data.length; i += 4, p++) {
      arr[p] = luma8(f.img.data[i], f.img.data[i + 1], f.img.data[i + 2]);
    }
    return arr;
  });
  const lapl = lumas.map((L) => laplacianAbs(L, w, h));

  for (let fi = 0; fi < frames.length; fi++) {
    const d = frames[fi].img.data;
    const L = lumas[fi];
    const C = lapl[fi];
    for (let p = 0, i = 0; i < d.length; i += 4, p++) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      // Deghost against reference.
      if (fi !== refIndex && deghost > 0) {
        const diff = (Math.abs(r - ref[i]) + Math.abs(g - ref[i + 1]) + Math.abs(b - ref[i + 2])) / (3 * 255);
        if (diff > deghost) continue;
      }
      const l01 = L[p] / 255;
      const well = Math.exp(-((l01 - 0.5) * (l01 - 0.5)) / (2 * 0.2 * 0.2));
      const mean = (r + g + b) / 3;
      const sat = Math.sqrt(((r - mean) ** 2 + (g - mean) ** 2 + (b - mean) ** 2) / 3) / 128;
      const contrast = C[p] / 32;
      const wgt = Math.pow(well, 1.0) * Math.pow(1 + sat, 1.0) * Math.pow(1 + contrast, 0.8);
      const di = p * 3;
      acc[di] += r * wgt; acc[di + 1] += g * wgt; acc[di + 2] += b * wgt;
      wAcc[p] += wgt;
    }
  }

  const out = new ImageData(w, h);
  for (let p = 0; p < w * h; p++) {
    const di = p * 3, oi = p * 4;
    const wgt = wAcc[p] || 1;
    out.data[oi]     = clampU8(acc[di] / wgt);
    out.data[oi + 1] = clampU8(acc[di + 1] / wgt);
    out.data[oi + 2] = clampU8(acc[di + 2] / wgt);
    out.data[oi + 3] = 255;
  }
  return out;
}
