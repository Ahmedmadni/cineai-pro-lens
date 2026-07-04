// Wave C2 — React hook that samples PerfMonitor at 4Hz for the diagnostics UI.
import { useEffect, useState } from "react";
import { perfMonitor, type PerfSnapshot } from "./PerfMonitor";

export function usePerfMonitor(active: boolean) {
  const [snap, setSnap] = useState<PerfSnapshot | null>(null);
  useEffect(() => {
    if (!active) { setSnap(null); return; }
    const id = setInterval(() => setSnap(perfMonitor.snapshot()), 250);
    return () => clearInterval(id);
  }, [active]);
  return snap;
}
