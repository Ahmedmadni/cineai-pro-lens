/** Shared conversion to the RGB8 grid used by preview and native export. */
export function quantizeLutSample(value: number): number {
  if (!Number.isFinite(value)) throw new Error("Invalid LUT sample");
  return Math.max(0, Math.min(255, Math.round(value * 255)));
}
export function quantizeLutGrid(size: number, data: Float32Array, maxSize = 65): Uint8Array {
  if (!Number.isSafeInteger(size) || size < 2 || size > Math.min(maxSize, 65) || data.length !== size ** 3 * 3)
    throw new Error("Invalid LUT grid");
  const bytes = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) bytes[i] = quantizeLutSample(data[i]);
  return bytes;
}
