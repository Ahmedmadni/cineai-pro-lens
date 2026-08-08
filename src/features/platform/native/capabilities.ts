// Runtime capability detection for the native bridge.
// Safe during SSR and in plain browsers: every probe is guarded.
import type { NativeCapabilities, NativePlatform } from "./types";

type CapacitorGlobal = {
  getPlatform?: () => string;
  isNativePlatform?: () => boolean;
  isPluginAvailable?: (name: string) => boolean;
};

export function getCapacitor(): CapacitorGlobal | null {
  if (typeof window === "undefined") return null;
  const c = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return c ?? null;
}

export function getPlatform(): NativePlatform {
  const c = getCapacitor();
  const p = c?.getPlatform?.() ?? "web";
  return p === "android" || p === "ios" ? p : "web";
}

export function isNative(): boolean {
  return !!getCapacitor()?.isNativePlatform?.();
}

function pluginAvailable(name: string): boolean {
  const c = getCapacitor();
  if (!c?.isPluginAvailable) return false;
  try {
    return c.isPluginAvailable(name);
  } catch {
    return false;
  }
}

let cached: NativeCapabilities | null = null;

export function getCapabilities(force = false): NativeCapabilities {
  if (cached && !force) return cached;
  const platform = getPlatform();
  const native = isNative();
  cached = {
    platform,
    isNative: native,
    haptics: native
      ? pluginAvailable("Haptics")
      : typeof navigator !== "undefined" && "vibrate" in navigator,
    mediaStore: native && pluginAvailable("MediaStoreBridge"),
    share:
      (native && pluginAvailable("Share")) ||
      (typeof navigator !== "undefined" && typeof navigator.share === "function"),
    filesystem: native && pluginAvailable("Filesystem"),
    backButton: native && pluginAvailable("App"),
    orientationLock:
      (native && pluginAvailable("ScreenOrientation")) ||
      (typeof screen !== "undefined" &&
        !!(screen.orientation as { lock?: unknown } | undefined)?.lock),
    systemBars: native && pluginAvailable("StatusBar"),
    keepAwake: native
      ? pluginAvailable("MediaStoreBridge")
      : typeof navigator !== "undefined" && "wakeLock" in navigator,
  };
  return cached;
}

/** Human-readable matrix used by the developer dashboard. */
export function capabilityMatrix(): Array<{
  feature: string;
  supported: boolean;
  fallback: string;
}> {
  const c = getCapabilities(true);
  return [
    {
      feature: "Native haptics",
      supported: c.haptics && c.isNative,
      fallback: "navigator.vibrate",
    },
    { feature: "Gallery export (MediaStore)", supported: c.mediaStore, fallback: "Blob download" },
    { feature: "Native share sheet", supported: c.share, fallback: "Web Share / download" },
    { feature: "Native filesystem", supported: c.filesystem, fallback: "OPFS / IndexedDB" },
    { feature: "Hardware back button", supported: c.backButton, fallback: "History popstate" },
    {
      feature: "Orientation lock",
      supported: c.orientationLock,
      fallback: "CSS orientation handling",
    },
    { feature: "System bar control", supported: c.systemBars, fallback: "Browser chrome" },
    { feature: "Keep screen awake", supported: c.keepAwake, fallback: "Screen Wake Lock API" },
  ];
}
