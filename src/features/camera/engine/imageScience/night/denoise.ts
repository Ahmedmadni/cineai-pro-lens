// Night engine — Phase 2: multi-stage denoise.
// Separates luma (structural) noise from chroma (color) noise so we can nuke
// speckles aggressively while preserving fine texture. Texture confidence
// guides the strength — sharp textured areas get lighter smoothing.
import type { MaskSet } from "./masks";
import { clampU8, luma8 } from "../luma";

/** Convert sRGB byte -> YCbCr in-place buffers (Float32). */
function toYCbCr(img: ImageData): { Y: Float32Array; Cb: Float32Array; Cr: Float32Array } {
  const n = img.width * img.height;
  const Y = new Float32Array(n), Cb = new Float32Array(n), Cr = new Float32Array(n);
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
    Y[p] = luma8(r, g, b);
    Cb[p] = 128 + (-0.168736 * r - 0.331264 * g + 0.5 * b);
    Cr[p] = 128 + (0.5 * r - 0.418688 * g - 0.081312 * b);
  }
  return { Y, Cb, Cr };
}

function fromYCbCr(Y: Float32Array, Cb: Float32Array, Cr: Float32Array, w: number, h: number): ImageData {
  const out = new ImageData(w, h);
  for (let p = 0; p < w * h; p++) {
    const y = Y[p], cb = Cb[p] - 128, cr = Cr[p] - 128;
    const r = y + 1.402 * cr;
    const g = y - 0.344136 * cb - 0.714136 * cr;
    const b = y + 1.772 * cb;
    const i = p * 4;
    out.data[i] = clampU8(r);
    out.data[i + 1] = clampU8(g);
    out.data[i + 2] = clampU8(b);
    out.data[i + 3] = 255;
  }
  return out;
}

/** Fast bilateral-ish smoothing on a single channel. Radius-adaptive. */
function edgePreservingBlur(
  src: Float32Array, w: number, h: number, radius: number, sigmaR: number,
): Float32Array {
  const out = new Float32Array(src.length);
  const r2 = radius;
  const invSigma = 1 / (sigmaR * sigmaR + 1e-6);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = src[y * w + x];
      let sum = 0, wsum = 0;
      for (let dy = -r2; dy <= r2; dy++) {
        const ny = y + dy; if (ny < 0 || ny >= h) continue;
        for (let dx = -r2; dx <= r2; dx++) {
          const nx = x + dx; if (nx < 0 || nx >= w) continue;
          const v = src[ny * w + nx];
          const d = v - c;
          const wg = Math.exp(-d * d * invSigma);
          sum += v * wg; wsum += wg;
        }
      }
      out[y * w + x] = wsum > 0 ? sum / wsum : c;
    }
  }
  return out;
}

/** 3x3 median — kills isolated colour speckles fast. */
function median3(src: Float32Array, w: number, h: number): Float32Array {
  const out = new Float32Array(src.length);
  const buf = new Array<number>(9);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      let k = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++)
          buf[k++] = src[(y + dy) * w + (x + dx)];
      buf.sort((a, b) => a - b);
      out[y * w + x] = buf[4];
    }
  }
  // Edges — copy through.
  for (let x = 0; x < w; x++) { out[x] = src[x]; out[(h - 1) * w + x] = src[(h - 1) * w + x]; }
  for (let y = 0; y < h; y++) { out[y * w] = src[y * w]; out[y * w + (w - 1)] = src[y * w + (w - 1)]; }
  return out;
}

export type NightDenoiseOpts = {
  luma: number;     // 0..1  smoothing on the Y channel
  chroma: number;   // 0..1  smoothing on Cb/Cr
  speckle: number;  // 0..1  median pass on chroma
};

/**
 * Multi-stage denoise. Chroma channels take strong smoothing (colour noise is
 * offensively visible at night). Luma is smoothed only in areas the texture
 * mask marks as low-confidence, so hair / fabric / foliage keep their bite.
 */
export function nightDenoise(img: ImageData, masks: MaskSet, opts: NightDenoiseOpts): ImageData {
  const { width: w, height: h } = img;
  const { Y, Cb, Cr } = toYCbCr(img);

  // Chroma: mild median for speckle + strong bilateral smooth.
  let cb = opts.speckle > 0.05 ? median3(Cb, w, h) : Cb;
  let cr = opts.speckle > 0.05 ? median3(Cr, w, h) : Cr;
  const chromaRadius = Math.max(1, Math.round(2 + opts.chroma * 3));
  cb = edgePreservingBlur(cb, w, h, chromaRadius, 25 + 30 * opts.chroma);
  cr = edgePreservingBlur(cr, w, h, chromaRadius, 25 + 30 * opts.chroma);

  // Luma: edge-preserving blur then re-blend with original by texture mask.
  const lumaRadius = Math.max(1, Math.round(1 + opts.luma * 2));
  const Ysmooth = edgePreservingBlur(Y, w, h, lumaRadius, 12 + 22 * opts.luma);
  const Yout = new Float32Array(Y.length);
  for (let p = 0; p < Y.length; p++) {
    // Preserve texture: high texture → keep more of the original; low → smoother.
    // Also protect near light sources (halos have low structural info).
    const tex = masks.texture[p];
    const light = masks.lights[p];
    const preserve = Math.min(1, tex * 0.85 + light * 0.4);
    Yout[p] = Ysmooth[p] * (1 - preserve) + Y[p] * preserve;
  }

  return fromYCbCr(Yout, cb, cr, w, h);
}
