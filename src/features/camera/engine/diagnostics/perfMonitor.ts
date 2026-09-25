// Wave C4 — Production performance audit: FPS, long tasks, memory.
import { useEffect, useState } from "react";

export type PerfSnapshot = { fps: number; longTasks: number; heapMB: number | null };

export function usePerfMonitor(enabled = true) {
  const [snap, setSnap] = useState<PerfSnapshot>({ fps: 0, longTasks: 0, heapMB: null });
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    let frames = 0, raf = 0, longTasks = 0, start = performance.now();
    const loop = () => { frames++; raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    let obs: PerformanceObserver | undefined;
    try {
      obs = new PerformanceObserver((l) => { longTasks += l.getEntries().length; });
      obs.observe({ entryTypes: ["longtask"] });
    } catch { /* unsupported */ }
    const t = window.setInterval(() => {
      const now = performance.now();
      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      setSnap({
        fps: Math.round((frames * 1000) / (now - start)),
        longTasks,
        heapMB: mem ? Math.round(mem.usedJSHeapSize / 1048576) : null,
      });
      frames = 0; start = now;
    }, 1000);
    return () => { cancelAnimationFrame(raf); clearInterval(t); obs?.disconnect(); };
  }, [enabled]);
  return snap;
}
