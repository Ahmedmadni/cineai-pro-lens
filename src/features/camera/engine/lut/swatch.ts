import type { Lut } from "./types";
import { quantizeLutSample } from "./rgb8";

/** Sample the same quantized RGB8 grid and axis order used by the WebGL and native engines. */
export function sampleLutRgb(lut: Lut, input: readonly [number, number, number]): [number, number, number] {
  const n = lut.size;
  if (!Number.isInteger(n) || n < 2 || n > 65 || lut.data.length !== n ** 3 * 3)
    throw new Error("Invalid LUT grid");
  if (input.length !== 3 || !input.every(Number.isFinite)) throw new Error("Invalid LUT input");
  const coords = input.map(v => Math.max(0, Math.min(1, v)) * (n - 1));
  const lower = coords.map(Math.floor);
  const upper = lower.map(v => Math.min(n - 1, v + 1));
  const frac = coords.map((v, i) => v - lower[i]);
  const output: [number, number, number] = [0, 0, 0];
  for (let b = 0; b < 2; b++) for (let g = 0; g < 2; g++) for (let r = 0; r < 2; r++) {
    const index = (((b ? upper[2] : lower[2]) * n + (g ? upper[1] : lower[1])) * n + (r ? upper[0] : lower[0])) * 3;
    const weight = (r ? frac[0] : 1 - frac[0]) * (g ? frac[1] : 1 - frac[1]) * (b ? frac[2] : 1 - frac[2]);
    for (let c = 0; c < 3; c++) output[c] += quantizeLutSample(lut.data[index + c]) * weight;
  }
  return output.map(Math.round) as [number, number, number];
}
const PATCHES = [
  [0.08, 0.08, 0.08], [0.35, 0.35, 0.35], [0.75, 0.75, 0.75], [0.9, 0.9, 0.9],
  [0.76, 0.52, 0.35], [0.9, 0.3, 0.16], [0.16, 0.65, 0.3], [0.18, 0.45, 0.85],
] as const;
export function lutSwatch(lut: Lut): string[] {
  return PATCHES.map(rgb => {
    const color = sampleLutRgb(lut, rgb);
    return `rgb(${color.join(",")})`;
  });
}
