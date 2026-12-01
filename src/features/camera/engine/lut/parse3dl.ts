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


export type ThreeDlDepth = 8 | 10 | 12 | 16;

/**
 * Explicit import of uniform-grid Autodesk-style 3DL (blue axis fastest).
 * Nonuniform shapers and unsupported headers must not be silently ignored.
 * Legacy imports retain their prior interpretation until explicitly reimported.
 */
export function parse3dlExplicit(text: string, name: string, depth: ThreeDlDepth): Lut {
  if (![8,10,12,16].includes(depth)) throw new Error("اختر عمق لون 3DL الصحيح");
  if (text.length > MAX_LUT_FILE_BYTES) throw new Error("Invalid .3dl: file exceeds size limit");
  const lines = text.split(/\r?\n/).map(line=>line.replace(/^\uFEFF/,"").split("#",1)[0].trim()).filter(Boolean);
  let declaredDepth: number | undefined;
  let mesh = false;
  if (lines[0] === "3DMESH") { mesh = true; lines.shift(); }
  if (/^Mesh\s/.test(lines[0] ?? "")) {
    const match = /^Mesh\s+(\d+)\s+(\d+)$/.exec(lines.shift()!);
    if (!match) throw new Error("Invalid .3dl Mesh header");
    declaredDepth = Number(match[2]);
    if (declaredDepth !== depth) throw new Error("عمق اللون المختار يخالف ترويسة Mesh");
  } else if (mesh) throw new Error("Invalid .3dl: missing Mesh header");
  // Row count identifies a headerless cube or a cube with one mesh row.
  let count = lines.length;
  let size = Math.round(Math.cbrt(count));
  if (size ** 3 !== count) {
    count--;
    size = Math.round(Math.cbrt(count));
    if (size ** 3 !== count || size < 2 || size > MAX_CUBE_EDGE)
      throw new Error("Invalid .3dl: incomplete grid");
    const points = lines.shift()!.split(/\s+/);
    if (points.length !== size || !points.every(p=>/^\d+$/.test(p)))
      throw new Error("Invalid .3dl input mesh");
    const values = points.map(Number);
    const end = values[size-1];
    if (values[0] !== 0 || ![255,1023,4095,65535].includes(end) ||
        values.some((v,i)=>Math.abs(v-i*end/(size-1))>1 || (i>0 && v<=values[i-1])))
      throw new Error("شبكة 3DL غير منتظمة؛ يلزم تحويلها إلى CUBE أولًا");
  } else if (declaredDepth !== undefined) throw new Error("Invalid .3dl: missing input mesh");
  if (size < 2 || size > MAX_CUBE_EDGE) throw new Error("Invalid .3dl edge size");
  const max = 2 ** depth - 1;
  const data = new Float32Array(size ** 3 * 3);
  for (let i=0;i<lines.length;i++) {
    const tokens=lines[i].split(/\s+/);
    if (tokens.length!==3 || !tokens.every(v=>/^\d+$/.test(v))) throw new Error("Invalid .3dl RGB row");
    const rgb=tokens.map(Number);
    if (rgb.some(v=>!Number.isSafeInteger(v)||v>max)) throw new Error("قيم 3DL تتجاوز عمق اللون المختار");
    const b=i%size, g=Math.floor(i/size)%size, red=Math.floor(i/(size*size));
    const dst=((b*size+g)*size+red)*3;
    for (let channel=0;channel<3;channel++) data[dst+channel]=rgb[channel]/max;
  }
  return {id:crypto.randomUUID(),name,format:"3dl",size,data,createdAt:Date.now()};
}
