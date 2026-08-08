// Runtime permission handling. On Android the WebView getUserMedia() prompt is
// backed by the OS permission, so we request it through a probe stream and
// surface a clear, actionable state to the UI.
export type PermissionName = "camera" | "microphone";
export type PermissionState = "granted" | "denied" | "prompt" | "unsupported";

async function queryPermission(name: PermissionName): Promise<PermissionState> {
  try {
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return "prompt";
    const status = await navigator.permissions.query({ name: name as unknown as never });
    return status.state as PermissionState;
  } catch {
    return "prompt";
  }
}

export async function getPermissionStates(): Promise<Record<PermissionName, PermissionState>> {
  const [camera, microphone] = await Promise.all([
    queryPermission("camera"),
    queryPermission("microphone"),
  ]);
  return { camera, microphone };
}

/** Triggers the OS prompt by opening (and immediately closing) a probe stream. */
export async function requestPermissions(
  opts: { camera?: boolean; microphone?: boolean } = { camera: true },
): Promise<{
  camera: PermissionState;
  microphone: PermissionState;
  error?: string;
}> {
  const want = { camera: opts.camera !== false, microphone: !!opts.microphone };
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: want.camera,
      audio: want.microphone,
    });
    stream.getTracks().forEach((t) => t.stop());
    return {
      camera: want.camera ? "granted" : "prompt",
      microphone: want.microphone ? "granted" : "prompt",
    };
  } catch (e) {
    const err = e instanceof Error ? e.name : "Error";
    const denied = err === "NotAllowedError" || err === "SecurityError";
    return {
      camera: want.camera ? (denied ? "denied" : "prompt") : "prompt",
      microphone: want.microphone ? (denied ? "denied" : "prompt") : "prompt",
      error: e instanceof Error ? e.message : "permission_failed",
    };
  }
}
