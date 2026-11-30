/** Bound the output of computational upscaling without exceeding 4 MP. */
export function upscaleDimensions(width: number, height: number, requested = 2): [number, number] {
  if (![width, height, requested].every(v => Number.isFinite(v) && v >= 1) ||
      !Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width * height > 4_000_000)
    throw new Error("Invalid upscale dimensions");
  const scale = Math.min(4, requested, Math.sqrt(4_000_000 / (width * height)));
  return [Math.max(width, Math.floor(width * scale)), Math.max(height, Math.floor(height * scale))];
}

/** Suppress tiny noise differences and cap contrast overshoot near real edges. */
export function detailDelta(center: number, neighborMean: number, amount: number, min: number, max: number): number {
  if (![center, neighborMean, amount, min, max].every(Number.isFinite) || max < min) return 0;
  const contrast = center - neighborMean;
  const strength = Math.max(0, Math.min(1, amount));
  const delta = Math.sign(contrast) * Math.min(12, Math.max(0, Math.abs(contrast) - 2) * strength);
  return Math.max(min - 4 - center, Math.min(max + 4 - center, delta)) || 0;
}
