export const PREVIEW_RATES = [0.25, 0.5, 1, 1.5, 2] as const;
export const isPreviewRate = (rate: number) => Number.isFinite(rate) && PREVIEW_RATES.some(value => value === rate);

export function seekPreviewTime(current: number, duration: number | null, delta: number): number | null {
  if (duration === null || !Number.isFinite(duration) || duration <= 0 || !Number.isFinite(current) || !Number.isFinite(delta)) return null;
  return Math.max(0, Math.min(duration, current + delta));
}

export function formatPreviewTime(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "--:--";
  const whole = Math.floor(seconds), hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60, remainder = String(whole % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${remainder}` : `${minutes}:${remainder}`;
}
