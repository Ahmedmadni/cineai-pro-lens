// Wave C2 — .cube LUT parser.
// Spec: Adobe Cube LUT Specification v1.0 (subset).
// Supports LUT_3D_SIZE with DOMAIN_MIN/MAX. LUT_1D_SIZE is expanded to 3D.
import type { Lut } from "./types";

export function parseCube(text: string, name = "lut"): Lut {
  const lines = text.split(/\r?\n/);
  let size = 0;
  let is1d = false;
  let domainMin = [0, 0, 0], domainMax = [1, 1, 1];
  const values: number[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("TITLE")) continue;
    if (line.startsWith("LUT_3D_SIZE")) { size = parseInt(line.split(/\s+/)[1], 10); continue; }
    if (line.startsWith("LUT_1D_SIZE")) { size = parseInt(line.split(/\s+/)[1], 10); is1d = true; continue; }
    if (line.startsWith("DOMAIN_MIN")) { domainMin = line.split(/\s+/).slice(1, 4).map(Number); continue; }
    if (line.startsWith("DOMAIN_MAX")) { domainMax = line.split(/\s+/).slice(1, 4).map(Number); continue; }
    const parts = line.split(/\s+/).map(Number);
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
      values.push(...parts);
    }
  }

  if (!size) throw new Error("Invalid .cube: missing LUT_3D_SIZE / LUT_1D_SIZE");
  const rangeR = domainMax[0] - domainMin[0] || 1;
  const rangeG = domainMax[1] - domainMin[1] || 1;
  const rangeB = domainMax[2] - domainMin[2] || 1;
  const norm = (i: number, minV: number, range: number) =>
    Math.max(0, Math.min(1, (values[i] - minV) / range));

  let data: Float32Array;
  if (is1d) {
    // Expand 1D to 3D identity + curve
    const s = size;
    data = new Float32Array(s * s * s * 3);
    let p = 0;
    for (let b = 0; b < s; b++) for (let g = 0; g < s; g++) for (let r = 0; r < s; r++) {
      data[p++] = norm(r * 3 + 0, domainMin[0], rangeR);
      data[p++] = norm(g * 3 + 1, domainMin[1], rangeG);
      data[p++] = norm(b * 3 + 2, domainMin[2], rangeB);
    }
  } else {
    data = new Float32Array(values.length);
    for (let i = 0; i < values.length; i += 3) {
      data[i + 0] = norm(i + 0, domainMin[0], rangeR);
      data[i + 1] = norm(i + 1, domainMin[1], rangeG);
      data[i + 2] = norm(i + 2, domainMin[2], rangeB);
    }
  }

  return {
    id: crypto.randomUUID(),
    name, format: "cube", size, data,
    createdAt: Date.now(),
  };
}
