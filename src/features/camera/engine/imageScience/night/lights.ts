// Night engine — Phase 4 + Phase 7: light source protection & halo control.
// - Roll off channels that would otherwise clip near a highlight.
// - Reduce bloom overflow by desaturating extreme brights (they clip first).
// - Preserve the halo softness people expect at night — don't kill glow.
import { clampU8, luma8 } from "../luma";
import type { MaskSet } from "./masks";

export type NightLightOpts = {
  highlightGuard: number; // 0..1
  haloReduction: number;  // 0..1
  bloomShape: number;     // 0..1  contrast of the outer halo — higher = crisper
};

export function protectLights(img: ImageData, masks: MaskSet, opts: NightLightOpts): ImageData {
  const { width: w, height: h, data } = img;
  const out = new ImageData(w, h);
  const guard = opts.highlightGuard;
  const halo = opts.haloReduction;
  const shape = opts.bloomShape;

  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    let r = data[i], g = data[i + 1], b = data[i + 2];
    const L = luma8(r, g, b);

    // Highlight guard — compress channels that are about to clip.
    if (guard > 0 && L > 200) {
      const t = Math.min(1, (L - 200) / 55) * guard;
      const roll = 1 / (1 + t * 0.7);
      r = 255 - (255 - r) * (1 - t * 0.15);
      r = r * roll + (255 - roll * 255);
      g = 255 - (255 - g) * (1 - t * 0.15);
      g = g * roll + (255 - roll * 255);
      b = 255 - (255 - b) * (1 - t * 0.15);
      b = b * roll + (255 - roll * 255);
    }

    // Halo reduction — the bloom region often ends up with a coloured wash.
    // We desaturate it slightly and darken the outer edge to sharpen the
    // transition without destroying the "glow" feel.
    const bloomMask = masks.bloom[p] * (1 - masks.lights[p]);
    if (halo > 0 && bloomMask > 0.05) {
      const L2 = luma8(r, g, b);
      const desat = halo * bloomMask;
      r = r * (1 - desat * 0.35) + L2 * desat * 0.35;
      g = g * (1 - desat * 0.35) + L2 * desat * 0.35;
      b = b * (1 - desat * 0.35) + L2 * desat * 0.35;
      // Outer edge darkening — proportional to shape parameter.
      const outer = bloomMask * shape;
      const dim = 1 - outer * 0.18 * halo;
      r *= dim; g *= dim; b *= dim;
    }

    out.data[i] = clampU8(r);
    out.data[i + 1] = clampU8(g);
    out.data[i + 2] = clampU8(b);
    out.data[i + 3] = 255;
  }
  return out;
}
