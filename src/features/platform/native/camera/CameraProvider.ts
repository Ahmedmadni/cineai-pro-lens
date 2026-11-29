// Camera provider abstraction.
// Today: the existing getUserMedia pipeline (unchanged behaviour).
// Tomorrow: a CameraX-backed native provider can be registered here without
// touching a single UI component.
import { getPlatform, isNative } from "../capabilities";
import type { CameraProviderInfo, CameraProviderKind } from "../types";

export type CameraOpenRequest = {
  facing: "user" | "environment";
  width: number;
  height: number;
  fps: number;
  audio: boolean;
};

export type CameraProvider = {
  info: CameraProviderInfo;
  /** Opens a stream for the requested configuration. */
  open(req: CameraOpenRequest): Promise<MediaStream>;
  /** Applies advanced constraints (zoom, exposure, focus…) when supported. */
  applyConstraints(stream: MediaStream, advanced: MediaTrackConstraintSet[]): Promise<void>;
  close(stream: MediaStream): void;
};

const WEB_INFO: CameraProviderInfo = {
  kind: "web-getusermedia",
  label: "WebView (getUserMedia)",
  native: false,
  supportsRaw: false,
  supportsManualIso: false,
  supportsManualShutter: false,
  supportsMultiCamera: false,
};

export const webCameraProvider: CameraProvider = {
  info: WEB_INFO,
  async open(req) {
    return navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: req.facing },
        width: { ideal: req.width },
        height: { ideal: req.height },
        frameRate: { ideal: req.fps },
      },
      audio: req.audio,
    });
  },
  async applyConstraints(stream, advanced) {
    const track = stream.getVideoTracks()[0];
    if (!track || !advanced.length) return;
    try {
      await track.applyConstraints({ advanced });
    } catch {
      /* unsupported constraint set */
    }
  },
  close(stream) {
    stream.getTracks().forEach((t) => t.stop());
  },
};

/**
 * Android WebView provider. Behaviour is identical to the web provider today
 * (Chrome WebView serves the stream), but it reports the native surface and is
 * the single place where a CameraX plugin gets wired in later.
 */
export const androidWebViewProvider: CameraProvider = {
  ...webCameraProvider,
  info: {
    ...WEB_INFO,
    kind: "web-getusermedia",
    label: "Android WebView (getUserMedia)",
    native: false,
  },
};

let override: CameraProvider | null = null;

/** Register a future native provider (e.g. CameraX) at boot. */
export function registerCameraProvider(provider: CameraProvider) {
  override = provider;
}

export function getCameraProvider(): CameraProvider {
  if (override) return override;
  if (isNative() && getPlatform() === "android") return androidWebViewProvider;
  return webCameraProvider;
}

export function getCameraProviderKind(): CameraProviderKind {
  return getCameraProvider().info.kind;
}
