/** Linear amplitude measured on the raw monitored signal. */
export function audioLevels(samples: Float32Array): { rms: number; peak: number; clip: boolean } {
  let sum = 0, peak = 0, n = 0;
  for (const sample of samples) {
    if (!Number.isFinite(sample)) continue;
    sum += sample * sample;
    peak = Math.max(peak, Math.abs(sample));
    n++;
  }
  return { rms: n ? Math.min(1, Math.sqrt(sum/n)) : 0, peak: Math.min(1, peak), clip: peak >= 0.98 };
}
