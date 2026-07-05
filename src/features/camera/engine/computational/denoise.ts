// Milestone 3 — Post-fusion noise reduction (fast box blur with edge preservation).
// Not a real bilateral filter — a cheap, effective approximation for handheld
// stacks where temporal averaging has already removed most noise.
export function denoise(img: ImageData, strength = 0.5): ImageData {
  if (strength <= 0) return img;
  const { width: w, height: h, data } = img;
  const out = new ImageData(w, h);
  const radius = Math.max(1, Math.round(strength * 2));
  const threshold = 24 + (1 - strength) * 48;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ci = (y * w + x) * 4;
      const cr = data[ci], cg = data[ci + 1], cb = data[ci + 2];
      let ar = 0, ag = 0, ab = 0, n = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const ny = y + dy; if (ny < 0 || ny >= h) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx; if (nx < 0 || nx >= w) continue;
          const i = (ny * w + nx) * 4;
          const r = data[i], g = data[i + 1], b = data[i + 2];
          if (Math.abs(r - cr) + Math.abs(g - cg) + Math.abs(b - cb) > threshold) continue;
          ar += r; ag += g; ab += b; n++;
        }
      }
      out.data[ci]     = n ? ar / n : cr;
      out.data[ci + 1] = n ? ag / n : cg;
      out.data[ci + 2] = n ? ab / n : cb;
      out.data[ci + 3] = 255;
    }
  }
  return out;
}
