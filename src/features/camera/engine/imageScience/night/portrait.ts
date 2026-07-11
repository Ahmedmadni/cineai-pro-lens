// Night engine — Phase 9: night portrait optimisation.
// When face rectangles are known, lift skin exposure independently, add a
// touch of eye/contrast pop, and gently darken the surround for separation.
// No dependency on face landmarks — rectangle-level heuristics only.
import { clampU8, luma8 } from "../luma";
import type { MaskSet } from "./masks";

export type NightPortraitOpts = {
  skinLift: number;     // 0..1
  eyePop: number;       // 0..1
  backgroundDim: number; // 0..1
};

type Face = { x: number; y: number; w: number; h: number };

export function optimiseNightPortrait(
  img: ImageData, masks: MaskSet, faces: Face[], opts: NightPortraitOpts,
): ImageData {
  if (!faces.length) return img;
  const { width: w, height: h, data } = img;
  const out = new ImageData(new Uint8ClampedArray(data), w, h);

  // Build a soft radial mask summed over all faces.
  const faceMask = new Float32Array(w * h);
  for (const f of faces) {
    const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
    const rx = f.w * 0.65, ry = f.h * 0.75;
    const xMin = Math.max(0, Math.floor(cx - rx * 1.4));
    const xMax = Math.min(w - 1, Math.ceil(cx + rx * 1.4));
    const yMin = Math.max(0, Math.floor(cy - ry * 1.4));
    const yMax = Math.min(h - 1, Math.ceil(cy + ry * 1.4));
    for (let y = yMin; y <= yMax; y++) {
      const dy = (y - cy) / ry;
      for (let x = xMin; x <= xMax; x++) {
        const dx = (x - cx) / rx;
        const d = dx * dx + dy * dy;
        if (d > 2) continue;
        const v = Math.max(0, 1 - d);
        const p = y * w + x;
        if (v > faceMask[p]) faceMask[p] = v;
      }
    }
  }

  // Approximate eye band — upper 30..55% of each face rectangle.
  const eyeMask = new Float32Array(w * h);
  for (const f of faces) {
    const y0 = Math.max(0, Math.floor(f.y + f.h * 0.30));
    const y1 = Math.min(h - 1, Math.floor(f.y + f.h * 0.55));
    const x0 = Math.max(0, Math.floor(f.x + f.w * 0.15));
    const x1 = Math.min(w - 1, Math.floor(f.x + f.w * 0.85));
    for (let y = y0; y <= y1; y++) {
      const dy = (y - (y0 + y1) / 2) / ((y1 - y0) / 2 + 1e-3);
      for (let x = x0; x <= x1; x++) {
        const dx = (x - (x0 + x1) / 2) / ((x1 - x0) / 2 + 1e-3);
        const v = Math.max(0, 1 - (dx * dx + dy * dy));
        const p = y * w + x;
        if (v > eyeMask[p]) eyeMask[p] = v;
      }
    }
  }

  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    let r = data[i], g = data[i + 1], b = data[i + 2];
    const L = luma8(r, g, b);
    const fm = faceMask[p];
    const em = eyeMask[p];

    // Skin lift — driven by combined face + skin mask.
    if (fm > 0) {
      const combined = Math.min(1, fm * (0.4 + 0.6 * masks.skin[p]));
      const dark = 1 - Math.min(1, L / 180);
      const lift = 1 + opts.skinLift * combined * dark * 0.7;
      r *= lift; g *= lift; b *= lift;
    }

    // Eye pop — mild contrast around the eye band.
    if (em > 0) {
      const k = opts.eyePop * em;
      const mid = 128;
      r = mid + (r - mid) * (1 + 0.4 * k);
      g = mid + (g - mid) * (1 + 0.4 * k);
      b = mid + (b - mid) * (1 + 0.4 * k);
    }

    // Background separation — gentle darken outside face masks.
    if (fm < 0.05 && opts.backgroundDim > 0) {
      const bgDim = 1 - opts.backgroundDim * 0.10;
      r *= bgDim; g *= bgDim; b *= bgDim;
    }

    out.data[i] = clampU8(r);
    out.data[i + 1] = clampU8(g);
    out.data[i + 2] = clampU8(b);
  }
  return out;
}
