import { useCallback } from "react";
import { nativeHaptic } from "@/features/platform/native";
import type { HapticIntensity } from "@/features/platform/native";

/**
 * Semantic haptic feedback.
 * On Android it routes through the native haptic engine (Capacitor Haptics →
 * Vibrator/VibrationEffect); on the web it falls back to navigator.vibrate.
 * Silent + safe on iOS Safari (Vibration API absent there).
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

/** Maps each app event onto the closest native Android haptic primitive. */
const NATIVE_MAP: Record<HapticEvent, HapticIntensity> = {
  tap: "light",
  select: "selection",
  capture: "medium",
  recStart: "heavy",
  recStop: "heavy",
  lock: "medium",
  unlock: "light",
  warning: "warning",
  success: "success",
};

export function useHaptics() {
  return useCallback((event: HapticEvent) => {
    void nativeHaptic(NATIVE_MAP[event]);
    return true;
  }, []);
}
