// Phase 6 helper — build a soft skin-probability mask.
// Uses YCbCr thresholds proven for skin detection across ethnicities, then
// dilates with face rectangles when available for extra safety.
import { luma8 } from "./luma";

export function buildSkinMask(
  img: ImageData,
  faces: Array<{ x: number; y: number; w: number; h: number }> = [],
): Float32Array {
  const { width: w, height: h, data } = img;
  const mask = new Float32Array(w * h);
  for (let p = 0, i = 0; i < data.length; i += 4, p++) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const y = luma8(r, g, b);
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    // Empirical skin envelope in YCbCr.
    const inCb = cb > 77 && cb < 127;
    const inCr = cr > 133 && cr < 173;
    const inY = y > 40 && y < 240;
    if (inCb && inCr && inY) {
      // Soft weight — falls off near the edges of the envelope.
      const cbSoft = 1 - Math.abs((cb - 102) / 25);
      const crSoft = 1 - Math.abs((cr - 153) / 20);
      mask[p] = Math.max(0, Math.min(1, cbSoft * crSoft));
    }
  }
  // Boost inside face rectangles (dilated by 20%).
  for (const f of faces) {
    const pad = 0.2;
    const x0 = Math.max(0, Math.floor(f.x - f.w * pad));
    const y0 = Math.max(0, Math.floor(f.y - f.h * pad));
    const x1 = Math.min(w, Math.floor(f.x + f.w * (1 + pad)));
    const y1 = Math.min(h, Math.floor(f.y + f.h * (1 + pad)));
    for (let yy = y0; yy < y1; yy++)
      for (let xx = x0; xx < x1; xx++) {
        const p = yy * w + xx;
        mask[p] = Math.min(1, mask[p] + 0.35);
      }
  }
  return mask;
}
