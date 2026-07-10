// Phases 3, 4, 5 — local tone mapping with highlight/shadow recovery.
// Uses a downsampled luma guide (bilateral-lite) so shadow lift and
// highlight compression follow the scene's illumination, avoiding halos.
import { boxBlur, clampU8, downsampleLuma, luma8, sampleGuide } from "./luma";

export type ToneOptions = {
  highlight: number;   // 0..1  — recovery amount
  shadow: number;      // 0..1  — lift amount
  micro: number;       // 0..1  — micro-contrast
  midClip: number;     // 0..1  — global mid-tone contrast bias (neg-pos map)
};

export function toneMap(img: ImageData, opts: ToneOptions): ImageData {
  const { width: w, height: h, data } = img;
  const out = new ImageData(w, h);

  // Coarse illumination guide — 1/8 res box-blurred luma.
  const ds = downsampleLuma(img, 8);
  const guide = boxBlur(ds.data, ds.w, ds.h, 3);

  const hi = opts.highlight;
  const sh = opts.shadow;
  const mic = opts.micro;
  const mid = opts.midClip;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const L = luma8(r, g, b);
      const Lg = sampleGuide(guide, ds.w, ds.h, x, y, w, h);

      // Highlight compression: soft roll-off above the local guide.
      // hiFactor < 1 attenuates only above-guide luminance.
      let ratio = 1;
      if (L > Lg && hi > 0) {
        const over = (L - Lg) / (255 - Lg + 1);
        const compressed = Lg + (255 - Lg) * (over / (1 + over * (1 + hi * 3)));
        ratio *= compressed / (L + 1e-6);
      }
      // Shadow expansion: lift below-guide luminance.
      if (L < Lg && sh > 0) {
        const under = 1 - L / (Lg + 1);
        const lifted = L + (Lg - L) * under * sh * 0.55;
        ratio *= lifted / (L + 1e-6);
      }
      // Micro contrast: enhance local detail (L - Lg) around the guide.
      const detail = L - Lg;
      const localGain = 1 + mic * 0.5 * (detail / 128);

      // Global mid-tone curve (soft S).
      // Only applied to the luma component, preserves hue.
      const nL = L / 255;
      const t = nL - 0.5;
      const curve = nL + mid * 0.35 * (t - t * t * t * 4); // S near midtones
      const globalRatio = curve * 255 / (L + 1e-6);

      const k = ratio * globalRatio * localGain;
      out.data[i]     = clampU8(r * k);
      out.data[i + 1] = clampU8(g * k);
      out.data[i + 2] = clampU8(b * k);
      out.data[i + 3] = 255;
    }
  }
  return out;
}

/** Standalone highlight recovery — used when tone-map is disabled. */
export function recoverHighlights(img: ImageData, amount: number): ImageData {
  return toneMap(img, { highlight: amount, shadow: 0, micro: 0, midClip: 0 });
}

/** Standalone shadow recovery. */
export function recoverShadows(img: ImageData, amount: number): ImageData {
  return toneMap(img, { highlight: 0, shadow: amount, micro: 0, midClip: 0 });
}
