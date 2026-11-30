import { FrameCadence } from "./frameCadence";
import { WebGLFilterRenderer, type RenderInputs } from "../filters/WebGLFilterRenderer";

export type RecordingSource = { stream: MediaStream; filter: string; dispose(): void; isActive?(): boolean };
export type FilteredVideoOptions = {
  gpu: boolean; inputs: RenderInputs; css: string; fps: number; name: string; onEnded: () => void;
};

/** A dedicated recording canvas, never the comparison/UI canvas. */
export function createFilteredStream(video: HTMLVideoElement, source: MediaStream, options: FilteredVideoOptions): RecordingSource {
  if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) throw new Error("معاينة الفيديو غير جاهزة");
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  if (typeof canvas.captureStream !== "function") throw new Error("تسجيل الفلاتر غير مدعوم على هذا الجهاز");
  let renderer: WebGLFilterRenderer | null = null;
  let captured: MediaStream | null = null;
  let raf: number | null = null;
  let frameCallback: number | null = null;
  let watchdog: ReturnType<typeof setInterval> | null = null;
  const cancelSchedule = () => {
    if (raf !== null) cancelAnimationFrame(raf);
    if (frameCallback !== null) video.cancelVideoFrameCallback?.(frameCallback);
    if (watchdog !== null) clearInterval(watchdog);
    raf = frameCallback = watchdog = null;
  };
  let disposed = false;
  let ended = false;
  const sourceTrack = source.getVideoTracks()[0];
  const width = canvas.width, height = canvas.height;
  const onVisibility = () => { if (document.hidden) onEnded(); };
  const onContextLost = () => onEnded();
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    cancelSchedule();
    sourceTrack?.removeEventListener("ended", onEnded);
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    captured?.getTracks().forEach(track => track.stop());
    renderer?.dispose();
    canvas.width = canvas.height = 1;
  };
  const onEnded = () => { if (ended || disposed) return; ended = true; cancelSchedule(); options.onEnded(); };
  try {
    let draw: () => void;
    if (options.gpu) {
      renderer = new WebGLFilterRenderer(canvas);
      if (!renderer.ok) throw new Error("تعذر تشغيل معالجة الفيديو الرسومية");
      const inputs = { ...options.inputs, split: { enabled: false, fraction: 0.5 } };
      draw = () => renderer!.render(video, inputs);
    } else {
      const ctx = canvas.getContext("2d");
      if (!ctx || !("filter" in ctx)) throw new Error("تسجيل الفلاتر غير متاح في هذا المحرك");
      draw = () => {
        ctx.save();
        ctx.filter = options.css;
        if (options.inputs.mirror) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        ctx.restore();
      };
    }
    draw();
    const fps = Math.max(1, Math.min(60, options.fps || 30, sourceTrack?.getSettings().frameRate || 60));
    captured = canvas.captureStream(fps);
    const track = captured.getVideoTracks()[0];
    if (!track) throw new Error("تعذر إنشاء مسار الفيديو المعالج");
    const stream = new MediaStream([track, ...source.getAudioTracks().filter(t => t.readyState === "live")]);
    const cadence = new FrameCadence(fps);
    let lastDecoded = -Infinity;
    let lastFreshAt = performance.now();
    const valid = () => video.srcObject === source && sourceTrack?.readyState === "live" &&
      !document.hidden && video.videoWidth === width && video.videoHeight === height &&
      track.readyState === "live";
    const schedule = () => {
      if (disposed || ended) return;
      if (typeof video.requestVideoFrameCallback === "function") {
        frameCallback = video.requestVideoFrameCallback((_now, metadata) => {
          frameCallback = null;
          tick(metadata.mediaTime);
        });
      } else {
        raf = requestAnimationFrame(() => { raf = null; tick(video.currentTime); });
      }
    };
    const tick = (mediaTime: number) => {
      if (disposed || ended) return;
      if (!valid()) { onEnded(); return; }
      if (video.readyState >= 2 && Number.isFinite(mediaTime) && mediaTime !== lastDecoded) {
        if (mediaTime < lastDecoded) { onEnded(); return; }
        lastDecoded = mediaTime;
        lastFreshAt = performance.now();
        if (cadence.accept(mediaTime)) {
          try { draw(); }
          catch { onEnded(); return; }
        }
      }
      schedule();
    };
    // A decoder that stops delivering callbacks must not silently produce a frozen recording.
    watchdog = setInterval(() => {
      if (!valid() || performance.now() - lastFreshAt > 3000) onEnded();
    }, 500);
    sourceTrack?.addEventListener("ended", onEnded);
    document.addEventListener("visibilitychange", onVisibility);
    canvas.addEventListener("webglcontextlost", onContextLost);
    schedule();
    return { stream, filter: options.name, dispose, isActive: () => !disposed && !ended && valid() };
  } catch (error) {
    dispose();
    throw error;
  }
}
