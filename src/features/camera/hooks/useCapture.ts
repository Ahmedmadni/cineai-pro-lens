import { useCallback, useEffect, useRef } from "react";
import { meanFrameAlpha, stackDimensions } from "../engine/filters/frameStackMath";
import type { Capture, Mode } from "../types";

type Args = {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  filterCss: string;
  filterName: string;
  mirror: boolean;
  facing: "user" | "environment";
  mode: Mode;
  onCapture: (c: Capture) => void;
  gpuCapture?: () => Promise<Blob | null>;
  gradeStill?: (source: HTMLCanvasElement) => Promise<Blob>;
  onError?: (message: string) => void;
};

function drawFrame(
  ctx: CanvasRenderingContext2D, video: HTMLVideoElement,
  filterCss: string, mirror: boolean, w: number, h: number,
) {
  ctx.save();
  ctx.filter = filterCss;
  if (mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
  ctx.drawImage(video, 0, 0, w, h);
  ctx.restore();
}

export function useCapture({ videoRef, filterCss, filterName, mirror, facing, mode, onCapture, gpuCapture, gradeStill, onError }: Args) {
  const argsRef = useRef({ filterCss, filterName, mirror, facing, mode, onCapture, gpuCapture, gradeStill, onError });
  argsRef.current = { filterCss, filterName, mirror, facing, mode, onCapture, gpuCapture, gradeStill, onError };
  const capturing = useRef(false);
  const stackAbort = useRef<AbortController | null>(null);
  useEffect(() => () => stackAbort.current?.abort(), []);

  const snap = useCallback(async (overrideMode?: Mode): Promise<Capture | null> => {
    const { filterCss, filterName, mirror, facing, mode, onCapture, gpuCapture, gradeStill, onError } = argsRef.current;
    const video = videoRef.current;
    if (capturing.current || !video || !video.videoWidth || !video.videoHeight || video.readyState < 2) return null;
    capturing.current = true;
    const width = video.videoWidth, height = video.videoHeight;
    let canvas: HTMLCanvasElement | null = null;
    try {
      let blob: Blob | null;
      if (gpuCapture) {
        blob = await gpuCapture();
        if (!blob) throw new Error("تعذر حفظ الصورة المعالجة؛ لم تُحفظ نسخة دون الفلتر");
      } else {
        canvas = document.createElement("canvas");
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("تعذر إنشاء الصورة");
        drawFrame(ctx, video, filterCss, facing === "user" && mirror, width, height);
        const target = canvas;
        blob = await new Promise<Blob | null>(res => target.toBlob(res, "image/jpeg", 0.95));
      }
      if (!blob) throw new Error("تعذر ترميز الصورة");
      const cap: Capture = {
        id: crypto.randomUUID(), type: "photo", url: URL.createObjectURL(blob),
        blob, filter: filterName, mode: overrideMode ?? mode, createdAt: Date.now(), width, height,
      };
      onCapture(cap);
      return cap;
    } catch (e) {
      onError?.(e instanceof Error ? e.message : "تعذر الالتقاط");
      return null;
    } finally {
      capturing.current = false;
      if (canvas) canvas.width = canvas.height = 1;
    }
  }, [videoRef]);

  // Burst mode — N rapid shots
  const burst = useCallback(async (count = 10, intervalMs = 100) => {
    for (let i = 0; i < count; i++) {
      if (!await snap("burst")) break;
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  }, [snap]);

  // Time-lapse — capture frames at interval, return controller
  const startTimelapse = useCallback((intervalMs = 1000) => {
    const id = setInterval(() => { void snap("timelapse"); }, intervalMs);
    return () => clearInterval(id);
  }, [snap]);

  // Web modes operate on decoded SDR frames, not physical sensor brackets or long shutter.
  const stack = useCallback(async (kind: "hdr" | "night" | "longexposure", durationMs: number) => {
    const video = videoRef.current;
    if (capturing.current || !video?.videoWidth || !video.videoHeight || video.readyState < 2 || document.hidden) return null;
    const args = argsRef.current;
    const source = video.srcObject;
    const sourceWidth = video.videoWidth, sourceHeight = video.videoHeight;
    const [w,h] = stackDimensions(sourceWidth, sourceHeight);
    const out = document.createElement("canvas");
    const cssTarget = document.createElement("canvas");
    out.width = w; out.height = h;
    const ctx = out.getContext("2d", { alpha: false });
    if (!ctx) { args.onError?.("تعذر إنشاء إطار الدمج"); return null; }
    const ctrl = new AbortController();
    stackAbort.current = ctrl;
    capturing.current = true;
    const live = () => !ctrl.signal.aborted && !document.hidden && video.srcObject === source &&
      video.videoWidth === sourceWidth && video.videoHeight === sourceHeight && video.readyState >= 2 &&
      (!(source instanceof MediaStream) || source.getVideoTracks().some(t => t.readyState === "live"));
    const checkLive = () => { if (!live()) throw new Error("أُلغي الالتقاط لأن مصدر الكاميرا تغير أو توقف"); };
    const onHidden = () => { if (document.hidden) ctrl.abort(); };
    document.addEventListener("visibilitychange", onHidden);
    let count = 0;
    try {
      checkLive();
      if (kind === "hdr") {
        // An SDR tone adjustment, deliberately not labeled real HDR.
        drawFrame(ctx, video, "contrast(0.85) brightness(1.08)", args.facing === "user" && args.mirror, w, h);
        count = 1;
      } else {
        const duration = Math.max(250, Math.min(10_000, Number.isFinite(durationMs) ? durationMs : 2000));
        const end = performance.now() + duration;
        let previous = -1;
        do {
          checkLive();
          if (video.currentTime !== previous) {
            count++;
            ctx.globalAlpha = meanFrameAlpha(count);
            drawFrame(ctx, video, "none", args.facing === "user" && args.mirror, w, h);
            previous = video.currentTime;
          }
          if (performance.now() >= end) break;
          await new Promise<void>(resolve => setTimeout(resolve, 67));
        } while (true);
        if (count < 2) throw new Error("لم تُلتقط إطارات كافية للدمج");
      }
      ctx.globalAlpha = 1;
      checkLive();
      let blob: Blob | null;
      if (args.gradeStill) blob = await args.gradeStill(out);
      else {
        cssTarget.width = w; cssTarget.height = h;
        const target = cssTarget.getContext("2d", { alpha: false });
        if (!target) throw new Error("تعذر تطبيق الفلتر");
        target.filter = args.filterCss;
        target.drawImage(out, 0, 0);
        blob = await new Promise<Blob | null>(resolve => cssTarget.toBlob(resolve, "image/jpeg", 0.95));
      }
      checkLive();
      if (!blob) throw new Error("تعذر ترميز الصورة");
      const cap: Capture = {
        id: crypto.randomUUID(), type: "photo", url: URL.createObjectURL(blob), blob,
        filter: args.filterName + (kind === "hdr" ? " · SDR tone" : ` · ${count} frames averaged`),
        mode: kind, createdAt: Date.now(), width: w, height: h,
      };
      args.onCapture(cap);
      return cap;
    } catch (e) {
      if (!ctrl.signal.aborted) args.onError?.(e instanceof Error ? e.message : "تعذر دمج الصورة");
      return null;
    } finally {
      document.removeEventListener("visibilitychange", onHidden);
      stackAbort.current = null;
      capturing.current = false;
      out.width = out.height = cssTarget.width = cssTarget.height = 1;
    }
  }, [videoRef]);

  const hdr = useCallback(() => stack("hdr", 0), [stack]);
  const longExposure = useCallback((durationMs = 3000) =>
    stack(argsRef.current.mode === "night" ? "night" : "longexposure", durationMs), [stack]);

  return { snap, burst, startTimelapse, hdr, longExposure };
}
