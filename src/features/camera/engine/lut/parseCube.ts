import type { Lut } from "./types";

// The renderer expects an RGB cube over [0,1] with red changing fastest.
// Non-default input domains require a separate domain-aware renderer; reject rather than alter output values.
export const MAX_CUBE_EDGE = 65;
export const MAX_LUT_FILE_BYTES = 24 * 1024 * 1024;

export function parseCube(text: string, name = "lut"): Lut {
  if (text.length > MAX_LUT_FILE_BYTES) throw new Error("Invalid .cube: file exceeds size limit");
  let size = 0;
  let is1d = false;
  let domainMin = [0, 0, 0], domainMax = [1, 1, 1];
  let seenMin = false, seenMax = false;
  let data: Float32Array | null = null;
  let offset = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^\uFEFF/, "").trim();
    if (!line || line.startsWith("#")) continue;
    if (/^TITLE\s+/.test(line)) continue;
    const fields = line.split("#", 1)[0].trim().split(/\s+/);
    const [key] = fields;
    if (key === "LUT_3D_SIZE" || key === "LUT_1D_SIZE") {
      if (size || fields.length !== 2 || !/^\d+$/.test(fields[1])) throw new Error("Invalid .cube: ambiguous size");
      size = Number(fields[1]);
      is1d = key === "LUT_1D_SIZE";
      if (!Number.isSafeInteger(size) || size < 2 || size > MAX_CUBE_EDGE)
        throw new Error("Invalid .cube: supported edge length is 2–65");
      data = new Float32Array((is1d ? size : size ** 3) * 3);
      continue;
    }
    if (key === "DOMAIN_MIN" || key === "DOMAIN_MAX") {
      const domain = fields.slice(1).map(Number);
      if (offset || domain.length !== 3 || !domain.every(Number.isFinite))
        throw new Error("Invalid .cube: domain");
      if (key === "DOMAIN_MIN") {
        if (seenMin) throw new Error("Invalid .cube: duplicate domain");
        seenMin = true; domainMin = domain;
      } else {
        if (seenMax) throw new Error("Invalid .cube: duplicate domain");
        seenMax = true; domainMax = domain;
      }
      continue;
    }
    const row = fields.map(Number);
    if (!data || row.length !== 3 || !row.every(Number.isFinite) || offset + 3 > data.length)
      throw new Error("Invalid .cube: unexpected or malformed RGB row");
    for (const value of row) data[offset++] = Math.min(1, Math.max(0, value));
  }
  if (!data || offset !== data.length) throw new Error("Invalid .cube: incomplete RGB grid");
  if (domainMin.some(v => v !== 0) || domainMax.some(v => v !== 1))
    throw new Error("Unsupported .cube input domain: only DOMAIN_MIN 0 0 0 / DOMAIN_MAX 1 1 1");
  if (is1d) {
    const expanded = new Float32Array(size ** 3 * 3);
    let p = 0;
    for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++) {
      expanded[p++] = data[r * 3];
      expanded[p++] = data[g * 3 + 1];
      expanded[p++] = data[b * 3 + 2];
    }
    data = expanded;
  }
  return { id: crypto.randomUUID(), name, format: "cube", size, data, createdAt: Date.now() };
}
