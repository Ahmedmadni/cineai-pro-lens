// Phase 8 — halo-free local contrast via unsharp mask on a downsampled guide.
// Only the detail band (image − blurred guide) is boosted; the guide itself
// is a wide low-pass so no ringing appears at edges.
import { boxBlur, clampU8, downsampleLuma, luma8, sampleGuide } from "./luma";

export function localContrast(img: ImageData, amount: number): ImageData {
  if (amount <= 0) return img;
  const { width: w, height: h, data } = img;
  const out = new ImageData(w, h);
  const ds = downsampleLuma(img, 4);
  const guide = boxBlur(ds.data, ds.w, ds.h, 6);
  const gain = 1 + amount * 0.6;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const L = luma8(data[i], data[i + 1], data[i + 2]);
      const Lg = sampleGuide(guide, ds.w, ds.h, x, y, w, h);
      const detail = L - Lg;
      // Soft-clip detail so extreme edges don't ring.
      const soft = Math.sign(detail) * Math.min(48, Math.abs(detail));
      const newL = Lg + soft * gain + (detail - soft);
      const k = newL / (L + 1e-6);
      out.data[i]     = clampU8(data[i] * k);
      out.data[i + 1] = clampU8(data[i + 1] * k);
      out.data[i + 2] = clampU8(data[i + 2] * k);
      out.data[i + 3] = 255;
    }
  }
  return out;
}
