// Wave C2 — Live performance monitor.
// Rolling averages over the last N samples for frame/gpu/cpu/pipeline timings,
// dropped-frame counter, and memory (where exposed).
// Consumed only by the diagnostics panel — no cost when not subscribed.

type Sample = {
  frameMs: number;
  gpuMs: number;
  cpuMs: number;
  pipelineMs: number;
  filterMs: number;
  lutMs: number;
  aiMs: number;
  renderMs: number;
};

const EMPTY_SAMPLE: Sample = {
  frameMs: 0, gpuMs: 0, cpuMs: 0, pipelineMs: 0,
  filterMs: 0, lutMs: 0, aiMs: 0, renderMs: 0,
};

export type PerfSnapshot = Sample & {
  fps: number;
  droppedFrames: number;
  memoryMB: number | null;
};

const WINDOW = 60;

class PerfMonitor {
  private samples: Sample[] = [];
  private frames = 0;
  private dropped = 0;
  private lastFrameAt = 0;

  push(partial: Partial<Sample>) {
    const s: Sample = { ...EMPTY_SAMPLE, ...partial };
    this.samples.push(s);
    if (this.samples.length > WINDOW) this.samples.shift();
    const now = performance.now();
    if (this.lastFrameAt) {
      const delta = now - this.lastFrameAt;
      if (delta > 32) this.dropped++;   // >30ms means we missed 60fps cadence
    }
    this.lastFrameAt = now;
    this.frames++;
  }

  snapshot(): PerfSnapshot {
    const n = this.samples.length || 1;
    const sum: Sample = { ...EMPTY_SAMPLE };
    for (const s of this.samples) {
      (Object.keys(sum) as (keyof Sample)[]).forEach((k) => { sum[k] += s[k]; });
    }
    const avg = Object.fromEntries(
      (Object.keys(sum) as (keyof Sample)[]).map((k) => [k, sum[k] / n])
    ) as Sample;
    const fps = avg.frameMs > 0 ? Math.min(120, 1000 / avg.frameMs) : 0;
    const memoryMB = readMemoryMB();
    return { ...avg, fps, droppedFrames: this.dropped, memoryMB };
  }

  reset() { this.samples = []; this.frames = 0; this.dropped = 0; }
}

function readMemoryMB(): number | null {
  const perf = performance as unknown as { memory?: { usedJSHeapSize?: number } };
  const b = perf.memory?.usedJSHeapSize;
  return typeof b === "number" ? b / (1024 * 1024) : null;
}

export const perfMonitor = new PerfMonitor();
