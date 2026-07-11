// Night engine — Phase 8: shadow detail recovery.
// Lifts dark regions with a soft curve, preserving "night" ambience by
// clamping the maximum lift and biasing more lift toward mid-shadows than
// deep blacks.
import { clampU8, luma8 } from "../luma";
import type { MaskSet } from "./masks";

export type NightShadowOpts = {
  lift: number;       // 0..1
  deepPreserve: number; // 0..1  amount of deep-black protection
};

export function recoverNightShadows(img: ImageData, masks: MaskSet, opts: NightShadowOpts): ImageData {
  const { width: w, height: h, data } = img;
  const out = new ImageData(w, h);
  const lift = opts.lift;
  const deep = opts.deepPreserve;

  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const L = luma8(r, g, b) / 255;

    // Shadow curve — peaks around L=0.15..0.35.
    const bell = Math.exp(-Math.pow((L - 0.28) / 0.22, 2));
    // Deep-black protector — kills lift below ~L=0.05.
    const deepGuard = 1 - deep * Math.max(0, 1 - L / 0.08);
    const gain = 1 + lift * bell * masks.shadows[p] * deepGuard;

    out.data[i] = clampU8(r * gain);
    out.data[i + 1] = clampU8(g * gain);
    out.data[i + 2] = clampU8(b * gain);
    out.data[i + 3] = 255;
  }
  return out;
}
