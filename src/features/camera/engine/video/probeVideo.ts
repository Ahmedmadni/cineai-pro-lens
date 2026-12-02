import { averageBitrate } from "./recordingMetrics";
export type VideoProbe = { width: number; height: number; durationSeconds: number | null; averageBitrate: number | null };
/** Read container playback metadata without loading decoded frames or the whole blob into JS. */
export function probeVideo(blob: Blob, signal?: AbortSignal): Promise<VideoProbe | null> {
  return new Promise(resolve => {
    if (!blob.size || signal?.aborted) { resolve(null); return; }
    let video: HTMLVideoElement;
    let url: string;
    try {
      video = document.createElement("video");
      url = URL.createObjectURL(blob);
    } catch { resolve(null); return; }
    let settled = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const finish = (value: VideoProbe | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      signal?.removeEventListener("abort", abort);
      video.onloadedmetadata = null;
      video.onerror = null;
      // A decoder cleanup error must not leak the object URL or strand the caller.
      try { video.removeAttribute("src"); } catch { /* best effort */ }
      try { video.load(); } catch { /* best effort */ }
      try { URL.revokeObjectURL(url); } catch { /* best effort */ }
      resolve(value);
    };
    const abort = () => finish(null);
    try {
      timeout = setTimeout(abort, 5000);
      signal?.addEventListener("abort", abort, { once: true });
      if (signal?.aborted) { abort(); return; }
      video.preload = "metadata";
      video.muted = true;
      video.onloadedmetadata = () => {
        if (!video.videoWidth || !video.videoHeight) { finish(null); return; }
        const durationSeconds = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null;
        finish({ width: video.videoWidth, height: video.videoHeight, durationSeconds,
          averageBitrate: durationSeconds === null ? null : averageBitrate(blob.size, durationSeconds) });
      };
      video.onerror = abort;
      video.src = url;
    } catch { finish(null); }
  });
}
