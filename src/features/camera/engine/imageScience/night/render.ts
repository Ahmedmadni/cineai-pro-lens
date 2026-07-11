// Night engine — Phase 11: realistic night rendering (filmic finish).
// Applies a shoulder / toe curve tuned for night: deep blacks, soft highlight
// roll-off, mild saturation compression at the highlights.
import { clampU8, luma8 } from "../luma";

export type NightRenderOpts = {
  blackPoint: number;      // 0..0.15
  shoulder: number;        // 0..1  amount of highlight compression
  midContrast: number;     // 0..1
  saturation: number;      // -0.5..0.5
};

// Simple filmic tone curve (approx Reinhard shoulder + linear toe).
function filmicCurve(x: number, shoulder: number, black: number): number {
  // Move black point.
  const t = Math.max(0, (x - black) / (1 - black));
  // Reinhard-ish shoulder — shoulder=1 → aggressive; 0 → linear.
  const s = 1 + shoulder * 1.6;
  return t / (1 + s * t) * (1 + s);
}

export function finishNightRender(img: ImageData, opts: NightRenderOpts): ImageData {
  const { width: w, height: h, data } = img;
  const out = new ImageData(w, h);
  const black = opts.blackPoint;
  const shoulder = opts.shoulder;
  const mid = opts.midContrast;
  const sat = opts.saturation;

  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    let r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;

    // Per-channel filmic curve for smooth roll-off in highlights.
    r = filmicCurve(r, shoulder, black);
    g = filmicCurve(g, shoulder, black);
    b = filmicCurve(b, shoulder, black);

    // Mid-tone contrast — S-curve pivoted at 0.5.
    if (mid !== 0) {
      const k = 1 + mid * 0.4;
      r = 0.5 + (r - 0.5) * k;
      g = 0.5 + (g - 0.5) * k;
      b = 0.5 + (b - 0.5) * k;
    }

    // Saturation compression at the top end — keeps neon signs from clipping colour.
    const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const hiComp = 1 - Math.max(0, (L - 0.85) / 0.15) * 0.4;
    const s = 1 + sat;
    r = L + (r - L) * s * hiComp;
    g = L + (g - L) * s * hiComp;
    b = L + (b - L) * s * hiComp;

    out.data[i] = clampU8(r * 255);
    out.data[i + 1] = clampU8(g * 255);
    out.data[i + 2] = clampU8(b * 255);
    out.data[i + 3] = 255;
    void luma8; // keep shared import for consistency
  }
  return out;
}
