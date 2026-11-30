/** Bound still-image intermediates to eight megapixels. */
export function stackDimensions(width: number, height: number, maxPixels = 8_000_000): [number, number] {
  if (![width, height, maxPixels].every(v => Number.isFinite(v) && v >= 1))
    throw new Error("Invalid frame dimensions");
  const scale = Math.min(1, Math.sqrt(maxPixels / (width * height)));
  return [Math.max(1, Math.floor(width * scale)), Math.max(1, Math.floor(height * scale))];
}

/** With opaque source frames, source-over at 1/n is a running arithmetic mean. */
export function meanFrameAlpha(count: number): number {
  if (!Number.isSafeInteger(count) || count < 1) throw new Error("Invalid frame count");
  return 1 / count;
}
