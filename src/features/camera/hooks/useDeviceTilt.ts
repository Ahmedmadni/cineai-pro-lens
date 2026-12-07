import { useEffect, useState } from "react";

export type Tilt = {
  /** Roll in degrees: -180..180, 0 = perfectly level (horizontal). */
  roll: number;
  /** Pitch in degrees: -90..90, 0 = vertical hold. */
  pitch: number;
  /** True when within ±2° of level. */
  level: boolean;
  supported: boolean;
};

const DEFAULT: Tilt = { roll: 0, pitch: 0, level: false, supported: false };

/** Reads device orientation for horizon/tilt overlays. iOS needs user-gesture permission. */
export function useDeviceTilt(enabled: boolean): Tilt {
  const [tilt, setTilt] = useState<Tilt>(DEFAULT);

  useEffect(() => {
    if (!enabled || typeof window === "undefined" || typeof DeviceOrientationEvent === "undefined") { setTilt(DEFAULT); return; }
    let cancelled = false;

    const handle = (e: DeviceOrientationEvent) => {
      if (cancelled || document.hidden) return;
      const gamma = e.gamma ?? 0; // left/right roll
      const beta = e.beta ?? 0;   // front/back pitch
      setTilt({
        roll: gamma,
        pitch: beta,
        level: Math.abs(gamma) < 2,
        supported: true,
      });
    };

    const attach = () => { if (!cancelled) window.addEventListener("deviceorientation", handle); };

    // iOS 13+ requires explicit permission via user gesture.
    const anyDOE = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    const onGesture = () => {
      if (cancelled) return;
        anyDOE.requestPermission!().then((s) => { if (s === "granted") attach(); }).catch(() => {});
        window.removeEventListener("touchend", onGesture);
        window.removeEventListener("click", onGesture);
    };
    if (typeof anyDOE.requestPermission === "function") {
      window.addEventListener("touchend", onGesture, { once: true });
      window.addEventListener("click", onGesture, { once: true });
    } else {
      attach();
    }

    return () => {
      cancelled = true;
      window.removeEventListener("deviceorientation", handle);
      window.removeEventListener("touchend", onGesture);
      window.removeEventListener("click", onGesture);
    };
  }, [enabled]);

  return tilt;
}
