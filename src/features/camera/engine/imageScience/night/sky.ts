// Night engine — Phase 6: night sky enhancement.
// Improves star / cloud rendering by gently pushing local contrast in the
// sky mask only, biasing colour toward believable deep blues. Never invents
// stars — only enhances what's already brighter than the surrounding sky.
import { boxBlur, clampU8, downsampleLuma, luma8, sampleGuide } from "../luma";
import type { MaskSet } from "./masks";

export type NightSkyOpts = {
  contrast: number;   // 0..1  micro-contrast on the sky
  blueBias: number;   // 0..1  push toward deep blue
};

export function enhanceNightSky(img: ImageData, masks: MaskSet, opts: NightSkyOpts): ImageData {
  const { width: w, height: h, data } = img;
  const out = new ImageData(new Uint8ClampedArray(data), w, h);

  // Coarse luma guide restricted to sky pixels — used for micro-contrast.
  const ds = downsampleLuma(img, 8);
  const guide = boxBlur(ds.data, ds.w, ds.h, 4);

  for (let p = 0; p < w * h; p++) {
    const m = masks.sky[p];
    if (m < 0.02) continue;
    const i = p * 4;
    let r = data[i], g = data[i + 1], b = data[i + 2];
    const L = luma8(r, g, b);
    const y = Math.floor(p / w), x = p - y * w;
    const Lg = sampleGuide(guide, ds.w, ds.h, x, y, w, h);
    // Micro-contrast on sky — brighter than guide = star / cloud edge.
    const diff = L - Lg;
    const boost = opts.contrast * m * 0.6;
    const factor = 1 + boost * (diff / (Math.abs(diff) + 15));
    r *= factor; g *= factor; b *= factor;
    // Blue bias — deepen dark sky pixels; leave bright stars white.
    const dark = 1 - Math.min(1, L / 90);
    r -= opts.blueBias * m * dark * 10;
    g -= opts.blueBias * m * dark * 4;
    b += opts.blueBias * m * dark * 6;
    out.data[i] = clampU8(r);
    out.data[i + 1] = clampU8(g);
    out.data[i + 2] = clampU8(b);
  }
  return out;
}
