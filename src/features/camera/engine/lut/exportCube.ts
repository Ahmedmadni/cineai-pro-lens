// Wave C2 — Serialize a Lut back to .cube text (export).
import type { Lut } from "./types";

export function exportCube(lut: Lut): string {
  const lines: string[] = [];
  lines.push(`TITLE "${lut.name}"`);
  lines.push(`LUT_3D_SIZE ${lut.size}`);
  lines.push("DOMAIN_MIN 0.0 0.0 0.0");
  lines.push("DOMAIN_MAX 1.0 1.0 1.0");
  const fmt = (n: number) => n.toFixed(6);
  for (let i = 0; i < lut.data.length; i += 3) {
    lines.push(`${fmt(lut.data[i])} ${fmt(lut.data[i + 1])} ${fmt(lut.data[i + 2])}`);
  }
  return lines.join("\n");
}
