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

export function useCapture({ videoRef, filterCss, filterName, mirror, facing, mode, onCapture }: Args) {
  const argsRef = useRef({ filterCss, filterName, mirror, facing, mode, onCapture });
  argsRef.current = { filterCss, filterName, mirror, facing, mode, onCapture };

  const snap = useCallback(async (overrideMode?: Mode): Promise<Capture | null> => {
    const { filterCss, filterName, mirror, facing, mode, onCapture } = argsRef.current;
    const video = videoRef.current;
    if (!video || !video.videoWidth) return null;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    drawFrame(ctx, video, filterCss, facing === "user" && mirror, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.95));
    if (!blob) return null;
    const cap: Capture = {
      id: crypto.randomUUID(), type: "photo", url: URL.createObjectURL(blob),
      blob, filter: filterName, mode: overrideMode ?? mode, createdAt: Date.now(),
      width: canvas.width, height: canvas.height,
    };
    onCapture(cap);
    return cap;
  }, [videoRef]);

  // Burst mode — N rapid shots
  const burst = useCallback(async (count = 10, intervalMs = 100) => {
    for (let i = 0; i < count; i++) {
      await snap("burst");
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
