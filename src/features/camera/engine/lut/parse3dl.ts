// Wave C2 — .3dl LUT parser (Lustre / Autodesk flavor).
// The header is either an "mesh" line (rare in Lustre style) OR an implicit
// power-of-two grid inferred from row count. Values are 10-bit or 12-bit ints.
import type { Lut } from "./types";
import { MAX_CUBE_EDGE, MAX_LUT_FILE_BYTES } from "./parseCube";

export function parse3dl(text: string, name = "lut"): Lut {
  if (text.length > MAX_LUT_FILE_BYTES) throw new Error("Invalid .3dl: file exceeds size limit");
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  const rows: number[][] = [];
  let bitDepth = 12; // 0..4095 default; will infer

  for (const line of lines) {
    const parts = line.split(/\s+/).map(Number);
    // Skip header rows that aren't rgb triples
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
      if (!parts.every(n => Number.isInteger(n) && n >= 0 && n <= 4095)) throw new Error("Invalid .3dl: RGB values must be integers in 0–4095");
      if (rows.length >= MAX_CUBE_EDGE ** 3) throw new Error("Invalid .3dl: grid exceeds size limit");
      rows.push(parts);
    }
  }
  if (!rows.length) throw new Error("Invalid .3dl: no rgb rows");

  const size = Math.round(Math.cbrt(rows.length));
  if (size < 2 || size > MAX_CUBE_EDGE || size ** 3 !== rows.length) {
    throw new Error(`Invalid .3dl: ${rows.length} rows is not a perfect cube`);
  }

  // Infer bit depth from max value.
  let maxV = 0;
  for (const [r, g, b] of rows) maxV = Math.max(maxV, r, g, b);
  bitDepth = maxV > 1023 ? 12 : maxV > 255 ? 10 : 8;
  const divisor = (1 << bitDepth) - 1;

  const data = new Float32Array(rows.length * 3);
  for (let i = 0; i < rows.length; i++) {
    data[i * 3 + 0] = rows[i][0] / divisor;
    data[i * 3 + 1] = rows[i][1] / divisor;
    data[i * 3 + 2] = rows[i][2] / divisor;
  }

  return {
    id: crypto.randomUUID(),
    name, format: "3dl", size, data,
    createdAt: Date.now(),
  };
}
