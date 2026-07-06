// Milestone 4 — Screen Wake Lock during recording.
import { useEffect, useRef } from "react";

type WakeLockSentinel = { release: () => Promise<void>; addEventListener: (t: string, cb: () => void) => void };
type WakeLockApi = { request: (type: "screen") => Promise<WakeLockSentinel> };

export function useWakeLock(active: boolean) {
  const ref = useRef<WakeLockSentinel | null>(null);
  useEffect(() => {
    const nav = navigator as unknown as { wakeLock?: WakeLockApi };
    if (!nav.wakeLock) return;
    let cancelled = false;
    const acquire = async () => {
      try {
        const s = await nav.wakeLock!.request("screen");
        if (cancelled) { void s.release(); return; }
        ref.current = s;
        s.addEventListener("release", () => { if (ref.current === s) ref.current = null; });
      } catch { /* denied */ }
    };
    const release = () => { void ref.current?.release().catch(() => { /* noop */ }); ref.current = null; };
    if (active) { void acquire(); }
    const onVis = () => { if (active && !document.hidden && !ref.current) void acquire(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { cancelled = true; document.removeEventListener("visibilitychange", onVis); release(); };
  }, [active]);
}
