// Milestone 4 — Screen Wake Lock during recording.
import { useEffect } from "react";
import { manageWakeLock, type WakeLockApi } from "./wakeLockSession";

export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const nav = navigator as unknown as { wakeLock?: WakeLockApi };
    if (!nav.wakeLock) return;
    return manageWakeLock(document, nav.wakeLock);
  }, [active]);
}
