// Shared low-level helpers: luma, downsampled blur, safe clamp.
// Kept dependency-free so every phase can import without cycles.

export const LUMA_R = 0.2126;
export const LUMA_G = 0.7152;
export const LUMA_B = 0.0722;

export function luma8(r: number, g: number, b: number) {
  return LUMA_R * r + LUMA_G * g + LUMA_B * b;
}

export function clampU8(v: number) {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/** Downsample by an integer factor (nearest — used to build a coarse guide). */
export function downsampleLuma(img: ImageData, factor: number): {
  data: Float32Array; w: number; h: number;
} {
  const w = Math.max(1, Math.floor(img.width / factor));
  const h = Math.max(1, Math.floor(img.height / factor));
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(img.height - 1, y * factor);
    for (let x = 0; x < w; x++) {
      const sx = Math.min(img.width - 1, x * factor);
      const i = (sy * img.width + sx) * 4;
      out[y * w + x] = luma8(img.data[i], img.data[i + 1], img.data[i + 2]);
    }
  }
  return { data: out, w, h };
}

/** Separable box blur — used as an edge-preserving low-pass guide. */
export function boxBlur(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const norm = 1 / (2 * radius + 1);
  // Horizontal
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = -radius; x <= radius; x++) sum += src[y * w + Math.max(0, Math.min(w - 1, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = sum * norm;
      const add = src[y * w + Math.min(w - 1, x + radius + 1)];
      const rem = src[y * w + Math.max(0, x - radius)];
      sum += add - rem;
    }
  }
  // Vertical
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -radius; y <= radius; y++) sum += tmp[Math.max(0, Math.min(h - 1, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum * norm;
      const add = tmp[Math.min(h - 1, y + radius + 1) * w + x];
      const rem = tmp[Math.max(0, y - radius) * w + x];
      sum += add - rem;
    }
  }
  return out;
}

/** Bilinear sample of a low-res single-channel guide at full-res (x,y). */
export function sampleGuide(
  guide: Float32Array, gw: number, gh: number,
  fx: number, fy: number, fw: number, fh: number,
): number {
  const gx = (fx / fw) * (gw - 1);
  const gy = (fy / fh) * (gh - 1);
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const x1 = Math.min(gw - 1, x0 + 1), y1 = Math.min(gh - 1, y0 + 1);
  const tx = gx - x0, ty = gy - y0;
  const a = guide[y0 * gw + x0], b = guide[y0 * gw + x1];
  const c = guide[y1 * gw + x0], d = guide[y1 * gw + x1];
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}
