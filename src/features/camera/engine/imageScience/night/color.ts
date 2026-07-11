// Night engine — Phase 5: night colour science.
// Neutralises the green/magenta cast that mixed sodium/LED illumination
// dumps into a stacked frame, and gently boosts colour where the eye
// expects it (blues, warm lights, foliage) without pushing skin.
import { clampU8, luma8 } from "../luma";
import type { MaskSet } from "./masks";

function grayWorldGain(img: ImageData): { rG: number; gG: number; bG: number } {
  const { data } = img;
  let sr = 0, sg = 0, sb = 0, n = 0;
  const step = 16;
  for (let i = 0; i < data.length; i += 4 * step) {
    const L = luma8(data[i], data[i + 1], data[i + 2]);
    // Ignore very dark & very bright pixels — they bias the average.
    if (L < 20 || L > 230) continue;
    sr += data[i]; sg += data[i + 1]; sb += data[i + 2]; n++;
  }
  if (n === 0) return { rG: 1, gG: 1, bG: 1 };
  const meanR = sr / n, meanG = sg / n, meanB = sb / n;
  const meanAll = (meanR + meanG + meanB) / 3;
  // Cap gains to avoid overcorrection on legit warm/cool scenes.
  const cap = (v: number) => Math.max(0.85, Math.min(1.18, meanAll / (v + 1e-3)));
  return { rG: cap(meanR), gG: cap(meanG), bG: cap(meanB) };
}

export type NightColorOpts = {
  cast: number;         // 0..1  strength of WB neutralisation
  vibrance: number;     // 0..1  saturation boost in cool/neutral areas
  warmLightBoost: number; // 0..1  extra warmth around light sources
};

export function nightColor(img: ImageData, masks: MaskSet, opts: NightColorOpts): ImageData {
  const { width: w, height: h, data } = img;
  const out = new ImageData(w, h);
  const { rG, gG, bG } = grayWorldGain(img);
  const wbStrength = opts.cast;

  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    let r = data[i], g = data[i + 1], b = data[i + 2];

    // White balance — blend toward gray-world.
    const rw = r * ((1 - wbStrength) + wbStrength * rG);
    const gw = g * ((1 - wbStrength) + wbStrength * gG);
    const bw = b * ((1 - wbStrength) + wbStrength * bG);

    // Vibrance — pushes low-saturation pixels harder than saturated ones.
    // Avoid skin (already handled by skin protect) and lights (avoid clipping).
    const skinAvoid = 1 - masks.skin[p];
    const lightAvoid = 1 - masks.lights[p];
    const L = luma8(rw, gw, bw);
    const max = Math.max(rw, gw, bw), min = Math.min(rw, gw, bw);
    const sat = (max - min) / (max + 1e-6);
    const boost = opts.vibrance * (1 - sat) * skinAvoid * lightAvoid;
    let rr = rw + (rw - L) * boost;
    let gg = gw + (gw - L) * boost;
    let bb = bw + (bw - L) * boost;

    // Warm light bloom — nudge warmth in the bloom halo so streetlights feel
    // cinematic instead of clinical. Very subtle; bounded by mask.
    if (opts.warmLightBoost > 0) {
      const halo = masks.bloom[p] * opts.warmLightBoost;
      rr += 10 * halo;
      gg += 3 * halo;
      bb -= 5 * halo;
    }

    out.data[i] = clampU8(rr);
    out.data[i + 1] = clampU8(gg);
    out.data[i + 2] = clampU8(bb);
    out.data[i + 3] = 255;
  }
  return out;
}
