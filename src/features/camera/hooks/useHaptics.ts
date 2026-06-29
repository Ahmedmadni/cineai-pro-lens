import { useCallback } from "react";

/**
 * Semantic haptic feedback. Uses navigator.vibrate where available.
 * Each event has a tuned pattern so different actions feel different.
 * Silent + safe on iOS Safari (Vibration API absent there — returns false).
 */
type HapticEvent =
  | "tap"        // light feedback for general UI taps
  | "select"     // chip / mode selection
  | "capture"    // shutter click
  | "recStart"   // start recording
  | "recStop"    // stop recording
  | "lock"       // AE/AF lock engaged
  | "unlock"     // AE/AF lock released
  | "warning"    // clipping / dropped frame
  | "success";   // capture saved

const PATTERNS: Record<HapticEvent, number | number[]> = {
  tap: 8,
  select: 12,
  capture: 22,
  recStart: [18, 40, 28],
  recStop: [28, 40, 18],
  lock: [10, 30, 10],
  unlock: 12,
  warning: [40, 60, 40],
  success: [10, 20, 14],
};

export function useHaptics() {
  return useCallback((event: HapticEvent) => {
    try {
      if (typeof navigator === "undefined" || !("vibrate" in navigator)) return false;
      return navigator.vibrate(PATTERNS[event]);
    } catch {
      return false;
    }
  }, []);
}
