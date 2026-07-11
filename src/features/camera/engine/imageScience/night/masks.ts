// Night engine — segmentation helpers (sky / light / shadow / skin masks).
// All masks are Float32Array of length width*height, values 0..1.
// Deliberately cheap heuristics: no ML dependency, fine for real-time use.
import { boxBlur, downsampleLuma, luma8, sampleGuide } from "../luma";

export type MaskSet = {
  w: number;
  h: number;
  /** Bright light sources (street lights, headlights, moon…). */
  lights: Float32Array;
  /** Diffuse halo/bloom region around lights — soft, wider than `lights`. */
  bloom: Float32Array;
  /** Dark shadow regions. */
  shadows: Float32Array;
  /** Sky region — upper band + blue-dominant + smooth. */
  sky: Float32Array;
  /** Skin probability. */
  skin: Float32Array;
  /** Texture confidence — proxy for "safe to sharpen". */
  texture: Float32Array;
};

function upscaleMask(src: Float32Array, sw: number, sh: number, dw: number, dh: number): Float32Array {
  const out = new Float32Array(dw * dh);
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      out[y * dw + x] = sampleGuide(src, sw, sh, x, y, dw, dh);
    }
  }
  return out;
}

export function buildNightMasks(img: ImageData): MaskSet {
  const { width: w, height: h, data } = img;
  // Coarse grids at 1/8 for speed; upscaled + softened at the end.
  const factor = 8;
  const gw = Math.max(1, Math.floor(w / factor));
  const gh = Math.max(1, Math.floor(h / factor));

  const lights = new Float32Array(gw * gh);
  const shadows = new Float32Array(gw * gh);
  const sky = new Float32Array(gw * gh);
  const skin = new Float32Array(gw * gh);
  const texGrid = new Float32Array(gw * gh);

  const dsLuma = downsampleLuma(img, factor);
  const smoothLuma = boxBlur(dsLuma.data, gw, gh, 2);

  const topBand = gh * 0.45;
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const sx = Math.min(w - 1, x * factor);
      const sy = Math.min(h - 1, y * factor);
      const i = (sy * w + sx) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const L = luma8(r, g, b);
      const p = y * gw + x;

      // Light sources — very bright pixels regardless of channel.
      if (L > 210) lights[p] = Math.min(1, (L - 210) / 45);
      // Shadows — dark and low-variance.
      if (L < 60) shadows[p] = Math.min(1, (60 - L) / 60);
      // Sky — upper band + blue-lean + smooth luminance.
      if (y < topBand) {
        const blueLean = Math.max(0, (b - 0.5 * (r + g)) / 128);
        const smooth = 1 - Math.min(1, Math.abs(smoothLuma[p] - L) / 40);
        sky[p] = Math.min(1, blueLean * 2 * smooth);
      }
      // Skin — reddish, mid-luma; secondary; face-region can override later.
      if (r > 80 && g > 40 && r > g && g > b && r - b > 12 && L > 40 && L < 220) {
        skin[p] = Math.min(1, ((r - b) / 128) * 0.8);
      }
      // Texture — high local variance relative to neighbours.
      const nx = Math.min(gw - 1, x + 1), ny = Math.min(gh - 1, y + 1);
      const dx = dsLuma.data[y * gw + nx] - dsLuma.data[p];
      const dy = dsLuma.data[ny * gw + x] - dsLuma.data[p];
      texGrid[p] = Math.min(1, Math.sqrt(dx * dx + dy * dy) / 30);
    }
  }

  // Soften masks + build wide bloom halo around lights.
  const lightsSmooth = boxBlur(lights, gw, gh, 1);
  const bloomGrid = boxBlur(lightsSmooth, gw, gh, 4);
  const shadowsSmooth = boxBlur(shadows, gw, gh, 2);
  const skySmooth = boxBlur(sky, gw, gh, 3);
  const skinSmooth = boxBlur(skin, gw, gh, 2);
  const texSmooth = boxBlur(texGrid, gw, gh, 1);

  return {
    w,
    h,
    lights: upscaleMask(lightsSmooth, gw, gh, w, h),
    bloom: upscaleMask(bloomGrid, gw, gh, w, h),
    shadows: upscaleMask(shadowsSmooth, gw, gh, w, h),
    sky: upscaleMask(skySmooth, gw, gh, w, h),
    skin: upscaleMask(skinSmooth, gw, gh, w, h),
    texture: upscaleMask(texSmooth, gw, gh, w, h),
  };
}
