import { useEffect, useRef, useState } from "react";

type BatteryManager = {
  level: number;
  charging: boolean;
  addEventListener: (t: string, fn: () => void) => void;
  removeEventListener: (t: string, fn: () => void) => void;
};

type Info = {
  storageGB: number | null;   // free space remaining
  storageQuotaGB: number | null;
  batteryPct: number | null;  // 0..100
  charging: boolean;
  /** Heuristic thermal state: derived from recording duration + fps + battery discharge. */
  thermal: "nominal" | "fair" | "serious" | "critical";
};

const EMPTY: Info = { storageGB: null, storageQuotaGB: null, batteryPct: null, charging: false, thermal: "nominal" };

/** Polls storage + battery. Cheap: refreshes every ~5s. */
export function useStorageBattery(enabled: boolean, recordingElapsedSeconds = 0, fps = 30): Info {
  const [info, setInfo] = useState<Info>(EMPTY);
  const elapsedRef = useRef(recordingElapsedSeconds);
  elapsedRef.current = recordingElapsedSeconds;

  useEffect(() => {
    if (!enabled) { setInfo(EMPTY); return; }
    let cancelled = false;
    let battery: BatteryManager | null = null;
    let prevLevel: number | null = null;
    let prevAt = 0;
    let reading = false;

    const readAll = async () => {
      if (reading || cancelled) return;
      reading = true;
      const next: Info = { ...EMPTY };
      try {
        if (navigator.storage?.estimate) {
          const est = await navigator.storage.estimate();
          const free = est.quota != null && est.usage != null ? Math.max(0, est.quota - est.usage) : null;
          next.storageGB = free == null ? null : free / 1e9;
          next.storageQuotaGB = est.quota ? est.quota / 1e9 : null;
        }
      } catch { /* ignore */ }
      try {
        const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManager> };
        if (!battery && nav.getBattery) battery = await nav.getBattery();
        if (battery) {
          next.batteryPct = Math.round(battery.level * 100);
          next.charging = battery.charging;
        }
      } catch { /* ignore */ }

      // Thermal heuristic: hot when recording long at high fps or battery drops fast.
      const mins = elapsedRef.current / 60;
      let score = 0;
      if (mins > 2) score++;
      if (mins > 6) score++;
      if (fps >= 60) score++;
      if (next.batteryPct != null && prevLevel != null) {
        const dt = (performance.now() - prevAt) / 60000; // minutes
        const drop = prevLevel - next.batteryPct;
        if (dt > 0.5 && drop / dt > 4) score++; // >4% per minute
      }
      if (next.batteryPct != null) { prevLevel = next.batteryPct; prevAt = performance.now(); }
      next.thermal = score >= 3 ? "critical" : score === 2 ? "serious" : score === 1 ? "fair" : "nominal";

      reading = false;
      if (!cancelled) setInfo(next);
    };

    void readAll();
    const id = window.setInterval(() => { void readAll(); }, 5000);
    return () => { cancelled = true; clearInterval(id); };
  }, [enabled, fps]);

  return info;
}
