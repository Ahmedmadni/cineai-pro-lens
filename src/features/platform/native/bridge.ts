import { writeBlobInChunks } from "./mediaChunks";
// Native bridge implementation — haptics, media export, share, system bars,
// orientation, device info. Every call degrades gracefully on the web.
import { getCapabilities, getCapacitor, isNative } from "./capabilities";
import type {
  HapticIntensity,
  NativeDeviceInfo,
  OrientationLock,
  SaveMediaInput,
  SaveMediaResult,
} from "./types";

/* ------------------------------------------------------------------ utils */

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error("read_failed"));
    fr.onload = () => resolve(String(fr.result).split(",")[1] ?? "");
    fr.readAsDataURL(blob);
  });
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------------------------------------------------------------- haptics */

const WEB_PATTERNS: Record<HapticIntensity, number | number[]> = {
  light: 8,
  medium: 16,
  heavy: 28,
  selection: 10,
  success: [10, 20, 14],
  warning: [30, 50, 30],
  error: [40, 60, 40, 60],
};

export async function nativeHaptic(intensity: HapticIntensity): Promise<boolean> {
  if (isNative()) {
    try {
      const { Haptics, ImpactStyle, NotificationType } = await import("@capacitor/haptics");
      switch (intensity) {
        case "selection":
          await Haptics.selectionStart();
          await Haptics.selectionEnd();
          return true;
        case "success":
          await Haptics.notification({ type: NotificationType.Success });
          return true;
        case "warning":
          await Haptics.notification({ type: NotificationType.Warning });
          return true;
        case "error":
          await Haptics.notification({ type: NotificationType.Error });
          return true;
        default:
          await Haptics.impact({
            style:
              intensity === "heavy"
                ? ImpactStyle.Heavy
                : intensity === "medium"
                  ? ImpactStyle.Medium
                  : ImpactStyle.Light,
          });
          return true;
      }
    } catch {
      /* fall through to web */
    }
  }
  try {
    if (typeof navigator === "undefined" || !("vibrate" in navigator)) return false;
    return navigator.vibrate(WEB_PATTERNS[intensity]);
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------ media saves */

export async function saveMedia(input: SaveMediaInput): Promise<SaveMediaResult> {
  const mimeType = (input.mimeType || input.blob.type || "application/octet-stream").split(";")[0];
  const caps = getCapabilities(true);

  if (caps.mediaStore) {
    try {
      const { registerPlugin } = await import("@capacitor/core");
      const { Filesystem, Directory } = await import("@capacitor/filesystem");
      const MediaStoreBridge = registerPlugin<{
        saveStagedMedia(o: Record<string, unknown>): Promise<{ uri: string }>;
      }>("MediaStoreBridge");
      const stagedName = `cineai-export-${crypto.randomUUID()}.tmp`;
      try {
        await writeBlobInChunks(input.blob, async (chunk, first) => {
          const data = await blobToBase64(chunk);
          const options = { path: stagedName, directory: Directory.Cache, data };
          if (first) await Filesystem.writeFile(options);
          else await Filesystem.appendFile(options);
        });
        const res = await MediaStoreBridge.saveStagedMedia({
          stagedName, expectedBytes: String(input.blob.size),
          fileName: input.fileName, mimeType,
          width: input.width, height: input.height, durationMs: input.durationMs,
          album: input.album ?? "CineAI Camera Pro",
        });
        return { ok: true, uri: res.uri, via: "mediastore" };
      } finally {
        await Filesystem.deleteFile({ path: stagedName, directory: Directory.Cache }).catch(() => {});
      }

    } catch (e) {
      return {
        ok: false,
        via: "none",
        error: e instanceof Error ? e.message : "mediastore_failed",
      };
    }
  }

  if (caps.filesystem) {
    try {
      const { Filesystem, Directory } = await import("@capacitor/filesystem");
      const data = await blobToBase64(input.blob);
      const res = await Filesystem.writeFile({
        path: input.fileName,
        data,
        directory: Directory.Documents,
        recursive: true,
      });
      return { ok: true, uri: res.uri, via: "filesystem" };
    } catch {
      /* fall through */
    }
  }

  try {
    downloadBlob(input.blob, input.fileName);
    return { ok: true, via: "download" };
  } catch (e) {
    return { ok: false, via: "none", error: e instanceof Error ? e.message : "download_failed" };
  }
}

/* ----------------------------------------------------------------- share */

export async function shareMedia(
  blob: Blob,
  fileName: string,
  title = "CineAI Camera Pro",
): Promise<boolean> {
  if (isNative()) {
    try {
      const saved = await saveMedia({ blob, fileName });
      if (saved.uri) {
        const { Share } = await import("@capacitor/share");
        await Share.share({ title, url: saved.uri });
        return true;
      }
    } catch {
      /* fall through */
    }
  }
  try {
    const file = new File([blob], fileName, { type: blob.type || "image/jpeg" });
    if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title });
      return true;
    }
  } catch {
    /* fall through */
  }
  downloadBlob(blob, fileName);
  return false;
}

/* ------------------------------------------------------------ system bars */

export async function applyImmersiveChrome(): Promise<void> {
  if (!isNative()) return;
  try {
    const { StatusBar, Style } = await import("@capacitor/status-bar");
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({ style: Style.Dark });
  } catch {
    /* unsupported */
  }
}

export async function setStatusBarVisible(visible: boolean): Promise<void> {
  if (!isNative()) return;
  try {
    const { StatusBar } = await import("@capacitor/status-bar");
    if (visible) await StatusBar.show();
    else await StatusBar.hide();
  } catch {
    /* unsupported */
  }
}

/* ------------------------------------------------------------ orientation */

export async function lockOrientation(mode: OrientationLock): Promise<boolean> {
  if (isNative()) {
    try {
      const { ScreenOrientation } = await import("@capacitor/screen-orientation");
      if (mode === "any") await ScreenOrientation.unlock();
      else await ScreenOrientation.lock({ orientation: mode });
      return true;
    } catch {
      return false;
    }
  }
  try {
    const so = screen.orientation as ScreenOrientation & {
      lock?: (o: string) => Promise<void>;
      unlock?: () => void;
    };
    if (mode === "any") {
      so.unlock?.();
      return true;
    }
    await so.lock?.(mode);
    return true;
  } catch {
    return false;
  }
}

/* ---------------------------------------------------------- keep-awake */

export async function setKeepAwake(enabled: boolean): Promise<boolean> {
  if (getCapabilities().mediaStore) {
    try {
      const { registerPlugin } = await import("@capacitor/core");
      const MediaStoreBridge = registerPlugin<{
        setKeepAwake(o: { enabled: boolean }): Promise<void>;
      }>("MediaStoreBridge");
      await MediaStoreBridge.setKeepAwake({ enabled });
      return true;
    } catch {
      return false;
    }
  }
  return false; // web path is handled by useWakeLock()
}

/* ------------------------------------------------------------ device info */

export async function getDeviceInfo(): Promise<NativeDeviceInfo> {
  const platform = getCapacitor()?.getPlatform?.() ?? "web";
  const base: NativeDeviceInfo = {
    platform: platform === "android" || platform === "ios" ? platform : "web",
    model: null,
    manufacturer: null,
    osVersion: null,
    sdkVersion: null,
    isVirtual: false,
    memoryGB: (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null,
  };
  if (!isNative()) return base;
  try {
    const { Device } = await import("@capacitor/device");
    const info = await Device.getInfo();
    return {
      ...base,
      model: info.model ?? null,
      manufacturer: info.manufacturer ?? null,
      osVersion: info.osVersion ?? null,
      sdkVersion: (info as { androidSDKVersion?: number }).androidSDKVersion ?? null,
      isVirtual: !!info.isVirtual,
      memoryGB: info.memUsed ? base.memoryGB : base.memoryGB,
    };
  } catch {
    return base;
  }
}

/* ------------------------------------------------------------ app control */

export async function exitApp(): Promise<void> {
  if (!isNative()) return;
  try {
    const { App } = await import("@capacitor/app");
    await App.exitApp();
  } catch {
    /* unsupported */
  }
}

export async function minimizeApp(): Promise<void> {
  if (!isNative()) return;
  try {
    const { App } = await import("@capacitor/app");
    await App.minimizeApp();
  } catch {
    /* unsupported */
  }
}
