// Night engine — Phase 10: confidence-aware sharpening.
// Unsharp mask, but the mix factor per pixel is (texture_confidence *
// (1 - light_halo) * (1 - noise_estimate)). Noisy flats stay smooth,
// eyes / architecture / foliage get bite.
import { clampU8, luma8 } from "../luma";
import type { MaskSet } from "./masks";

function boxBlurRGB(img: ImageData, radius: number): ImageData {
  const { width: w, height: h, data } = img;
  const tmp = new Float32Array(data.length);
  const out = new ImageData(w, h);
  const norm = 1 / (2 * radius + 1);
  // Horizontal
  for (let y = 0; y < h; y++) {
    let sr = 0, sg = 0, sb = 0;
    for (let k = -radius; k <= radius; k++) {
      const x = Math.max(0, Math.min(w - 1, k));
      const i = (y * w + x) * 4;
      sr += data[i]; sg += data[i + 1]; sb += data[i + 2];
    }
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      tmp[i] = sr * norm; tmp[i + 1] = sg * norm; tmp[i + 2] = sb * norm;
      const addI = (y * w + Math.min(w - 1, x + radius + 1)) * 4;
      const remI = (y * w + Math.max(0, x - radius)) * 4;
      sr += data[addI] - data[remI];
      sg += data[addI + 1] - data[remI + 1];
      sb += data[addI + 2] - data[remI + 2];
    }
  }
  // Vertical
  for (let x = 0; x < w; x++) {
    let sr = 0, sg = 0, sb = 0;
    for (let k = -radius; k <= radius; k++) {
      const y = Math.max(0, Math.min(h - 1, k));
      const i = (y * w + x) * 4;
      sr += tmp[i]; sg += tmp[i + 1]; sb += tmp[i + 2];
    }
    for (let y = 0; y < h; y++) {
      const i = (y * w + x) * 4;
      out.data[i] = sr * norm;
      out.data[i + 1] = sg * norm;
      out.data[i + 2] = sb * norm;
      out.data[i + 3] = 255;
      const addI = (Math.min(h - 1, y + radius + 1) * w + x) * 4;
      const remI = (Math.max(0, y - radius) * w + x) * 4;
      sr += tmp[addI] - tmp[remI];
      sg += tmp[addI + 1] - tmp[remI + 1];
      sb += tmp[addI + 2] - tmp[remI + 2];
    }
  }
  return out;
}

export type NightSharpenOpts = {
  amount: number; // 0..1
  radius: number; // 1..3 (integer)
};

export function nightSharpen(img: ImageData, masks: MaskSet, opts: NightSharpenOpts): ImageData {
  if (opts.amount <= 0) return img;
  const { width: w, height: h, data } = img;
  const blur = boxBlurRGB(img, Math.max(1, Math.round(opts.radius)));
  const out = new ImageData(w, h);
  const strength = opts.amount;

  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    // Confidence: high texture, low bloom, non-shadow (shadows are noisy).
    const conf = Math.max(
      0,
      masks.texture[p] * (1 - 0.7 * masks.bloom[p]) * (1 - 0.55 * masks.shadows[p]),
    );
    const k = strength * conf;
    const r = data[i] + (data[i] - blur.data[i]) * k;
    const g = data[i + 1] + (data[i + 1] - blur.data[i + 1]) * k;
    const b = data[i + 2] + (data[i + 2] - blur.data[i + 2]) * k;
    out.data[i] = clampU8(r);
    out.data[i + 1] = clampU8(g);
    out.data[i + 2] = clampU8(b);
    out.data[i + 3] = 255;
    // Silence lint on unused import in some builds.
    void luma8;
  }
  return out;
}
