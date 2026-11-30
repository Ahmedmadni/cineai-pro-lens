import { useCallback, useRef } from "react";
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

export function useCapture({ videoRef, filterCss, filterName, mirror, facing, mode, onCapture, gpuCapture, onError }: Args) {
  const argsRef = useRef({ filterCss, filterName, mirror, facing, mode, onCapture, gpuCapture, onError });
  argsRef.current = { filterCss, filterName, mirror, facing, mode, onCapture, gpuCapture, onError };
  const capturing = useRef(false);

  const snap = useCallback(async (overrideMode?: Mode): Promise<Capture | null> => {
    const { filterCss, filterName, mirror, facing, mode, onCapture, gpuCapture, onError } = argsRef.current;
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

  // HDR — bracket exposures by adjusting brightness in canvas (sim)
  const hdr = useCallback(async () => {
    const video = videoRef.current;
    if (!video?.videoWidth) return null;
    const w = video.videoWidth, h = video.videoHeight;
    const variants = [0.7, 1.0, 1.3];
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    const out = document.createElement("canvas");
    out.width = w; out.height = h;
    const outCtx = out.getContext("2d")!;
    outCtx.fillStyle = "#000";
    outCtx.fillRect(0, 0, w, h);
    outCtx.globalAlpha = 1 / variants.length;
    for (const ev of variants) {
      const { filterCss, mirror, facing } = argsRef.current;
      drawFrame(ctx, video, `${filterCss === "none" ? "" : filterCss} brightness(${ev})`, facing === "user" && mirror, w, h);
      outCtx.drawImage(canvas, 0, 0);
    }
    const blob: Blob | null = await new Promise((r) => out.toBlob(r, "image/jpeg", 0.95));
    if (!blob) return null;
    const { filterName, onCapture } = argsRef.current;
    const cap: Capture = {
      id: crypto.randomUUID(), type: "photo", url: URL.createObjectURL(blob),
      blob, filter: `${filterName} +HDR`, mode: "hdr", createdAt: Date.now(),
      width: w, height: h,
    };
    onCapture(cap);
    return cap;
  }, [videoRef]);

  // Long exposure — stack frames over duration
  const longExposure = useCallback(async (durationMs = 3000) => {
    const video = videoRef.current;
    if (!video?.videoWidth) return null;
    const w = video.videoWidth, h = video.videoHeight;
    const out = document.createElement("canvas");
    out.width = w; out.height = h;
    const ctx = out.getContext("2d")!;
    const start = performance.now();
    let frames = 0;
    return new Promise<Capture | null>((resolve) => {
      const tick = () => {
        const { filterCss, mirror, facing } = argsRef.current;
        ctx.save();
        ctx.globalAlpha = 0.08;
        ctx.filter = filterCss;
        if (facing === "user" && mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
        ctx.drawImage(video, 0, 0, w, h);
        ctx.restore();
        frames++;
        if (performance.now() - start < durationMs) requestAnimationFrame(tick);
        else {
          out.toBlob((blob) => {
            if (!blob) { resolve(null); return; }
            const { filterName, onCapture } = argsRef.current;
            const cap: Capture = {
              id: crypto.randomUUID(), type: "photo", url: URL.createObjectURL(blob),
              blob, filter: `${filterName} +${frames}f`, mode: "longexposure",
              createdAt: Date.now(), width: w, height: h,
            };
            onCapture(cap);
            resolve(cap);
          }, "image/jpeg", 0.95);
        }
      };
      requestAnimationFrame(tick);
    });
  }, [videoRef]);

  return { snap, burst, startTimelapse, hdr, longExposure };
}
