// Phase 10 — final rendering pass.
// Applies a soft filmic shoulder + toe so whites roll off and blacks lift
// slightly, plus a small saturation nudge that avoids skin/highlight areas.
import { clampU8, luma8 } from "./luma";

const shoulder = (x: number, comp: number) => {
  const y = x / (1 + comp * Math.max(0, x - 0.75));
  return Math.min(1, y);
};
const toe = (x: number, lift: number) => x + lift * (1 - x) * (1 - x);

export function finalRender(
  img: ImageData,
  skinMask: Float32Array | null,
  opts: { saturation: number; highlightRolloff: number; blackLift: number },
): ImageData {
  const { width: w, height: h, data } = img;
  const out = new ImageData(w, h);
  const sat = opts.saturation;
  const comp = opts.highlightRolloff;
  const lift = opts.blackLift;
  for (let p = 0, i = 0; i < data.length; i += 4, p++) {
    let r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    // Toe + shoulder per channel — mild, keeps hue.
    r = toe(shoulder(r, comp), lift);
    g = toe(shoulder(g, comp), lift);
    b = toe(shoulder(b, comp), lift);
    // Saturation — luma-preserving, reduced on skin.
    const L = LUMA_R * r + LUMA_G * g + LUMA_B * b;
    const skin = skinMask ? skinMask[p] : 0;
    const s = sat * (1 - 0.65 * skin);
    r = L + (r - L) * (1 + s);
    g = L + (g - L) * (1 + s);
    b = L + (b - L) * (1 + s);
    out.data[i]     = clampU8(r * 255);
    out.data[i + 1] = clampU8(g * 255);
    out.data[i + 2] = clampU8(b * 255);
    out.data[i + 3] = 255;
  }
  return out;
}

// Re-declare so we can inline without touching luma.ts consumers.
const LUMA_R = 0.2126, LUMA_G = 0.7152, LUMA_B = 0.0722;
// Silence unused import lint hint in bundlers that tree-shake per-symbol.
void luma8;
