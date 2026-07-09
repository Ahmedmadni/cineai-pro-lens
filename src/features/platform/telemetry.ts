// Milestone 6 — Lightweight in-memory telemetry aggregator.
// Feeds the Developer Dashboard. Zero cost in production when unread.

export type TelemetrySnapshot = {
  uptimeMs: number;
  startedAt: number;
  counters: Record<string, number>;
  timings: Record<string, { count: number; avg: number; p95: number }>;
  memoryMB: number | null;
};

const startedAt = Date.now();
const counters: Record<string, number> = Object.create(null);
const timings: Record<string, number[]> = Object.create(null);

export function incr(key: string, by = 1) {
  counters[key] = (counters[key] ?? 0) + by;
}
export function observe(key: string, ms: number) {
  (timings[key] ??= []).push(ms);
  const arr = timings[key];
  if (arr.length > 200) arr.shift();
}

function p95(arr: number[]): number {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
}

export function snapshot(): TelemetrySnapshot {
  const perf = performance as unknown as { memory?: { usedJSHeapSize?: number } };
  const memoryMB = perf.memory?.usedJSHeapSize ? perf.memory.usedJSHeapSize / (1024 * 1024) : null;
  const timingsOut: TelemetrySnapshot["timings"] = {};
  for (const [k, arr] of Object.entries(timings)) {
    const sum = arr.reduce((a, b) => a + b, 0);
    timingsOut[k] = { count: arr.length, avg: arr.length ? sum / arr.length : 0, p95: p95(arr) };
  }
  return {
    uptimeMs: Date.now() - startedAt,
    startedAt,
    counters: { ...counters },
    timings: timingsOut,
    memoryMB,
  };
}
