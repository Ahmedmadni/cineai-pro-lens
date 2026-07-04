// Wave C2 — .3dl LUT parser (Lustre / Autodesk flavor).
// The header is either an "mesh" line (rare in Lustre style) OR an implicit
// power-of-two grid inferred from row count. Values are 10-bit or 12-bit ints.
import type { Lut } from "./types";

export function parse3dl(text: string, name = "lut"): Lut {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  const rows: number[][] = [];
  let bitDepth = 12; // 0..4095 default; will infer

  for (const line of lines) {
    const parts = line.split(/\s+/).map(Number);
    // Skip header rows that aren't rgb triples
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) rows.push(parts);
  }
  if (!rows.length) throw new Error("Invalid .3dl: no rgb rows");

  const size = Math.round(Math.cbrt(rows.length));
  if (size ** 3 !== rows.length) {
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
