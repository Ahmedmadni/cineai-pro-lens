// Wave C1/C2 — hook that owns the WebGL renderer + RAF loop.
// C2 additions: LUT input, colorSpace, exposed perf sampling.
import { useEffect, useRef, useState } from "react";
import type { FilterParams } from "./types";
import { WebGLFilterRenderer } from "./WebGLFilterRenderer";
import type { Lut, LutBlendMode } from "../lut/types";

type Args = {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  enabled: boolean;
  params: FilterParams;
  mirror: boolean;
  split: { enabled: boolean; fraction: number };
  lut?: { enabled: boolean; lut: Lut | null; intensity: number; blend: LutBlendMode } | null;
  colorSpace?: "sRGB" | "DisplayP3" | "Rec709";
  onFrame?: (stats: { frameMs: number }) => void;
};

export function useFilterEngine({
  videoRef, canvasRef, enabled, params, mirror, split, lut, colorSpace, onFrame,
}: Args) {
  const rendererRef = useRef<WebGLFilterRenderer | null>(null);
  const [supported, setSupported] = useState(true);

  const stateRef = useRef({ params, mirror, split, lut, colorSpace, onFrame });
  stateRef.current = { params, mirror, split, lut, colorSpace, onFrame };

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let r = new WebGLFilterRenderer(canvas);
    if (!r.ok) { r.dispose(); setSupported(false); return; }
    rendererRef.current = r;
    setSupported(true);

    let stopped = false;
    let raf: number | null = null;
    let frameCallback: number | null = null;
    let frameVideo: HTMLVideoElement | null = null;
    let lastTime = -1;

    const schedule = () => {
      if (stopped || document.hidden) return;
      const video = videoRef.current;
      if (video && typeof video.requestVideoFrameCallback === "function") {
        frameVideo = video;
        frameCallback = video.requestVideoFrameCallback(() => {
          frameCallback = null;
          tick(true);
        });
      } else {
        raf = requestAnimationFrame(() => {
          raf = null;
          tick(false);
        });
      }
    };
    const cancel = () => {
      if (raf !== null) cancelAnimationFrame(raf);
      if (frameCallback !== null) frameVideo?.cancelVideoFrameCallback(frameCallback);
      raf = null;
      frameCallback = null;
    };
    const tick = (newFrame: boolean) => {
      if (stopped || document.hidden) return;
      const video = videoRef.current;
      const s = stateRef.current;
      if (video && video.readyState >= 2 && video.videoWidth && (newFrame || video.currentTime !== lastTime)) {
        lastTime = video.currentTime;
        try {
          r.render(video, {
            params: s.params, mirror: s.mirror, split: s.split,
            lut: s.lut ?? null, colorSpace: s.colorSpace ?? "sRGB",
          });
          s.onFrame?.({ frameMs: r.lastFrameMs });
        } catch { fail(); return; }
      }
      schedule();
    };
    const onVisibility = () => {
      cancel();
      if (!document.hidden) { lastTime = -1; schedule(); }
    };
    const fail = () => { stopped = true; cancel(); r.dispose(); rendererRef.current = null; setSupported(false); };
    const onLost = (event: Event) => { event.preventDefault(); fail(); };
    const onRestored = () => {
      cancel();
      r.dispose();
      r = new WebGLFilterRenderer(canvas);
      if (!r.ok) { fail(); return; }
      rendererRef.current = r;
      stopped = false;
      lastTime = -1;
      setSupported(true);
      schedule();
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    document.addEventListener("visibilitychange", onVisibility);
    schedule();

    return () => {
      stopped = true;
      cancel();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      r.dispose();
      rendererRef.current = null;
    };
  }, [enabled, videoRef, canvasRef]);

  return {
    supported,
    capture: async (): Promise<Blob | null> => {
      const r = rendererRef.current;
      const v = videoRef.current;
      if (!r || !v) return null;
      const s = stateRef.current;
      r.render(v, {
        params: s.params, mirror: s.mirror, split: { enabled: false, fraction: 0.5 },
        lut: s.lut ?? null, colorSpace: s.colorSpace ?? "sRGB",
      });
      return r.captureBitmap();
    },
  };
}
