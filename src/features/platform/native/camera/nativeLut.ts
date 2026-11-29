import type { Lut, LutBlendMode } from "@/features/camera/engine/lut/types";

export type NativeLutPayload = { name: string; size: number; rgb: string; intensity: number; blend: LutBlendMode };

/** Match the existing RGB8 WebGL texture without exceeding Android's Intent budget. */
export function packNativeLut(lut: Lut, intensity: number, blend: LutBlendMode): NativeLutPayload {
  if (!Number.isInteger(lut.size) || lut.size < 2 || lut.size > 33 || lut.data.length !== lut.size ** 3 * 3)
    throw new Error("يدعم التصوير الأصلي حاليًا LUT بحجم 2–33 فقط");
  if (!Number.isFinite(intensity) || intensity < 0 || intensity > 1 ||
      !["normal", "multiply", "screen", "overlay", "soft-light"].includes(blend))
    throw new Error("إعدادات LUT غير صالحة");
  const chunks: string[] = [];
  for (let offset = 0; offset < lut.data.length; offset += 8192) {
    const bytes = new Uint8Array(Math.min(8192, lut.data.length - offset));
    for (let i = 0; i < bytes.length; i++) {
      const value = lut.data[offset + i];
      if (!Number.isFinite(value)) throw new Error("بيانات LUT غير صالحة");
      bytes[i] = Math.max(0, Math.min(255, Math.round(value * 255)));
    }
    chunks.push(String.fromCharCode(...bytes));
  }
  return { name: lut.name.slice(0, 80), size: lut.size, rgb: btoa(chunks.join("")), intensity, blend };
}
