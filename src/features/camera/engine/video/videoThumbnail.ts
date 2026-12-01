/** Generate a thumbnail without leaving the decoder or a promise alive indefinitely.
 * The source URL belongs to the caller; never revoke it here.
 */
export function generateThumbnail(videoUrl: string, atMs = 500): Promise<string | null> {
  return new Promise(resolve => {
    const video = document.createElement("video");
    let finished = false;
    let metadataReady = false;
    let timeout: ReturnType<typeof setTimeout>;
    const finish = (value: string | null) => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      video.onloadedmetadata = null;
      video.onloadeddata = null;
      video.onseeked = null;
      video.onerror = null;
      try {
        video.pause();
        video.removeAttribute("src");
        video.load();
      } catch { /* decoder cleanup must not prevent settlement */ }
      resolve(value);
    };
    const render = () => {
      if (finished || !metadataReady || video.seeking || video.readyState < 2) return;
      try {
        if (!video.videoWidth || !video.videoHeight) { finish(null); return; }
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) { finish(null); return; }
        ctx.drawImage(video, 0, 0);
        finish(canvas.toDataURL("image/jpeg", 0.75));
      } catch { finish(null); }
    };
    timeout = setTimeout(() => finish(null), 5000);
    video.onloadedmetadata = () => {
      if (finished) return;
      try {
        const requested = Number.isFinite(atMs) ? Math.max(0, atMs / 1000) : 0;
        const target = Number.isFinite(video.duration) ? Math.min(requested, Math.max(0, video.duration - 0.1)) : 0;
        metadataReady = true;
        if (Math.abs(video.currentTime - target) > 0.001) video.currentTime = target;
        else render();
      } catch { finish(null); }
    };
    video.onloadeddata = render;
    video.onseeked = render;
    video.onerror = () => finish(null);
    try {
      video.crossOrigin = "anonymous";
      video.muted = true;
      video.playsInline = true;
      video.preload = "auto";
      video.src = videoUrl;
    } catch { finish(null); }
  });
}
