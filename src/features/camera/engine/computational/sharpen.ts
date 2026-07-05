// Milestone 3 — Unsharp mask sharpening. Preserves color; boosts local contrast.
export function sharpen(img: ImageData, amount = 0.6): ImageData {
  if (amount <= 0) return img;
  const { width: w, height: h, data } = img;
  const out = new ImageData(w, h);
  const kernel = [0, -1, 0, -1, 5, -1, 0, -1, 0];
  const k = amount;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ci = (y * w + x) * 4;
      let r = 0, g = 0, b = 0;
      let ki = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = Math.min(w - 1, Math.max(0, x + dx));
          const ny = Math.min(h - 1, Math.max(0, y + dy));
          const i = (ny * w + nx) * 4;
          const kv = kernel[ki++];
          r += data[i] * kv;
          g += data[i + 1] * kv;
          b += data[i + 2] * kv;
        }
      }
      out.data[ci]     = clamp8(data[ci]     * (1 - k) + r * k);
      out.data[ci + 1] = clamp8(data[ci + 1] * (1 - k) + g * k);
      out.data[ci + 2] = clamp8(data[ci + 2] * (1 - k) + b * k);
      out.data[ci + 3] = 255;
    }
  }
  return out;
}

function clamp8(v: number) { return v < 0 ? 0 : v > 255 ? 255 : v; }
