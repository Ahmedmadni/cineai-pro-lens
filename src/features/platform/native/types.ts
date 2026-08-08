// Native platform bridge — public types.
// The React app talks only to these interfaces, so the Android implementation
// (WebView today, CameraX tomorrow) can be swapped without touching UI code.

export type NativePlatform = "web" | "android" | "ios";

export type NativeCapabilities = {
  platform: NativePlatform;
  isNative: boolean;
  /** Native haptic motor available (Android Vibrator via Capacitor). */
  haptics: boolean;
  /** MediaStore gallery export available. */
  mediaStore: boolean;
  /** Native share sheet available. */
  share: boolean;
  /** Native filesystem (Documents/Cache) available. */
  filesystem: boolean;
  /** Hardware back button events available. */
  backButton: boolean;
  /** Native orientation lock available. */
  orientationLock: boolean;
  /** Status/navigation bar styling available. */
  systemBars: boolean;
  /** Native keep-awake (FLAG_KEEP_SCREEN_ON) available. */
  keepAwake: boolean;
};

export type NativeDeviceInfo = {
  platform: NativePlatform;
  model: string | null;
  manufacturer: string | null;
  osVersion: string | null;
  sdkVersion: number | null;
  isVirtual: boolean;
  memoryGB: number | null;
};

export type SaveMediaInput = {
  blob: Blob;
  fileName: string;
  mimeType?: string;
  width?: number;
  height?: number;
  durationMs?: number;
  album?: string;
};

export type SaveMediaResult = {
  ok: boolean;
  /** Native content:// URI when saved through MediaStore. */
  uri?: string;
  /** Which path handled the save. */
  via: "mediastore" | "filesystem" | "download" | "none";
  error?: string;
};

export type HapticIntensity =
  | "light"
  | "medium"
  | "heavy"
  | "selection"
  | "success"
  | "warning"
  | "error";

export type OrientationLock = "portrait" | "landscape" | "any";

export type AppLifecycleState = "active" | "background";

/** Minimal contract every camera provider must satisfy. */
export type CameraProviderKind = "web-getusermedia" | "android-camerax";

export type CameraProviderInfo = {
  kind: CameraProviderKind;
  label: string;
  /** True once a native implementation actually backs this provider. */
  native: boolean;
  supportsRaw: boolean;
  supportsManualIso: boolean;
  supportsManualShutter: boolean;
  supportsMultiCamera: boolean;
};
