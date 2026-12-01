import type { Lut, LutBlendMode } from "@/features/camera/engine/lut/types";
import { quantizeLutGrid } from "@/features/camera/engine/lut/rgb8";

export type NativeLutPayload = { name: string; size: number; rgb: string; intensity: number; blend: LutBlendMode };

/** Match the existing RGB8 WebGL texture without exceeding Android's Intent budget. */
export function packNativeLut(lut: Lut, intensity: number, blend: LutBlendMode): NativeLutPayload {
  if (!Number.isInteger(lut.size) || lut.size < 2 || lut.size > 33 || lut.data.length !== lut.size ** 3 * 3)
    throw new Error("يدعم التصوير الأصلي حاليًا LUT بحجم 2–33 فقط");
  if (!Number.isFinite(intensity) || intensity < 0 || intensity > 1 ||
      !["normal", "multiply", "screen", "overlay", "soft-light"].includes(blend))
    throw new Error("إعدادات LUT غير صالحة");
  const bytes = quantizeLutGrid(lut.size, lut.data, 33);
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)));
  }
  return { name: lut.name.slice(0, 80), size: lut.size, rgb: btoa(chunks.join("")), intensity, blend };
}
