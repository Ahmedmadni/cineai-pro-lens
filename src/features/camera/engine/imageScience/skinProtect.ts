// Phase 6 — protect skin tones after tone mapping / grading.
// Blends the graded pixel toward a "safe" reconstruction:
//  • preserves natural warmth (nudges toward the original chroma direction),
//  • caps saturation so skin never oversaturates,
//  • smooths highlight roll-off across the mask boundary.
import { clampU8, luma8 } from "./luma";

export function protectSkin(
  original: ImageData,
  graded: ImageData,
  mask: Float32Array,
  strength = 0.75,
): ImageData {
  const { width: w, height: h, data: og } = original;
  const gd = graded.data;
  const out = new ImageData(w, h);
  for (let p = 0, i = 0; i < gd.length; i += 4, p++) {
    const m = mask[p] * strength;
    if (m <= 0.001) {
      out.data[i] = gd[i]; out.data[i + 1] = gd[i + 1];
      out.data[i + 2] = gd[i + 2]; out.data[i + 3] = 255;
      continue;
    }
    // Blend graded luma with original chroma to keep skin colour honest.
    const gL = luma8(gd[i], gd[i + 1], gd[i + 2]);
    const oL = luma8(og[i], og[i + 1], og[i + 2]) || 1;
    const k = gL / oL;                         // luminance ratio of the grade
    const kSafe = Math.min(1.35, Math.max(0.75, k)); // clamp roll-off
    const rSkin = og[i] * kSafe;
    const gSkin = og[i + 1] * kSafe;
    const bSkin = og[i + 2] * kSafe;

    // Cap saturation: soften anything wildly warmer than the original.
    const maxCh = Math.max(rSkin, gSkin, bSkin);
    const minCh = Math.min(rSkin, gSkin, bSkin);
    const sat = (maxCh - minCh) / (maxCh + 1e-6);
    const softSat = Math.min(sat, 0.55);
    const desat = softSat / (sat + 1e-6);
    const mean = (rSkin + gSkin + bSkin) / 3;
    const rDS = mean + (rSkin - mean) * desat;
    const gDS = mean + (gSkin - mean) * desat;
    const bDS = mean + (bSkin - mean) * desat;

    out.data[i]     = clampU8(gd[i]     * (1 - m) + rDS * m);
    out.data[i + 1] = clampU8(gd[i + 1] * (1 - m) + gDS * m);
    out.data[i + 2] = clampU8(gd[i + 2] * (1 - m) + bDS * m);
    out.data[i + 3] = 255;
  }
  return out;
}
