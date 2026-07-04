// Wave C2 — Built-in procedurally-generated starter LUTs.
// These are lightweight (17^3) identity-derived cubes tuned toward common
// looks. They serve as sensible defaults before the user imports .cube files.
import type { Lut } from "./types";

type Curve = (r: number, g: number, b: number) => [number, number, number];

function build(name: string, category: string, size: number, curve: Curve): Lut {
  const data = new Float32Array(size * size * size * 3);
  let p = 0;
  for (let bi = 0; bi < size; bi++)
    for (let gi = 0; gi < size; gi++)
      for (let ri = 0; ri < size; ri++) {
        const r = ri / (size - 1), g = gi / (size - 1), b = bi / (size - 1);
        const [R, G, B] = curve(r, g, b);
        data[p++] = Math.min(1, Math.max(0, R));
        data[p++] = Math.min(1, Math.max(0, G));
        data[p++] = Math.min(1, Math.max(0, B));
      }
  return {
    id: `builtin-${name}`.toLowerCase().replace(/\s+/g, "-"),
    name, format: "cube", size, data,
    category, createdAt: 0, builtIn: true,
  };
}

const identity: Curve = (r, g, b) => [r, g, b];
const contrast = (k: number): Curve => (r, g, b) => [
  (r - 0.5) * (1 + k) + 0.5,
  (g - 0.5) * (1 + k) + 0.5,
  (b - 0.5) * (1 + k) + 0.5,
];
const warm: Curve = (r, g, b) => [r * 1.08 + 0.02, g * 1.02, b * 0.92];
const cool: Curve = (r, g, b) => [r * 0.92, g * 1.02, b * 1.1];
const tealOrange: Curve = (r, g, b) => {
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const t = Math.min(1, Math.max(0, L));
  return [r * (0.9 + t * 0.3), g * (0.95 + t * 0.05), b * (1.1 - t * 0.35)];
};
const bleach: Curve = (r, g, b) => {
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  return [Math.max(r, l) * 0.9, Math.max(g, l) * 0.9, Math.max(b, l) * 0.85];
};
const kodachrome: Curve = (r, g, b) => [
  Math.pow(r, 0.95) * 1.05,
  Math.pow(g, 1.02) * 0.98,
  Math.pow(b, 1.08) * 0.9,
];
const cinema: Curve = (r, g, b) => [
  Math.pow(r, 1.1),
  Math.pow(g, 1.05),
  Math.pow(b, 0.95) * 1.05,
];

export const BUILTIN_LUTS: Lut[] = [
  build("Identity", "utility", 17, identity),
  build("Warm 8",   "creative", 17, warm),
  build("Cool 8",   "creative", 17, cool),
  build("Punch",    "creative", 17, contrast(0.25)),
  build("Teal & Orange", "cinematic", 17, tealOrange),
  build("Kodachrome 64", "film", 17, kodachrome),
  build("Bleach Bypass", "cinematic", 17, bleach),
  build("Cinema Base", "cinematic", 17, cinema),
];

export const LUT_CATEGORIES = ["all", "cinematic", "film", "creative", "utility"] as const;
export type LutCategory = (typeof LUT_CATEGORIES)[number];
