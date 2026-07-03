// Wave C1 — hook that owns the WebGL renderer + RAF loop.
// Renders the current video frame with the current FilterParams into a canvas
// positioned above the <video>. Auto-degrades to CSS filters if unsupported.
import { useEffect, useRef, useState } from "react";
import type { FilterParams } from "./types";
import { WebGLFilterRenderer } from "./WebGLFilterRenderer";

type Args = {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  enabled: boolean;
  params: FilterParams;
  mirror: boolean;
  split: { enabled: boolean; fraction: number };
};

export function useFilterEngine({ videoRef, canvasRef, enabled, params, mirror, split }: Args) {
  const rendererRef = useRef<WebGLFilterRenderer | null>(null);
  const rafRef = useRef<number | null>(null);
  const [supported, setSupported] = useState(true);

  // Keep latest inputs in a ref so RAF loop doesn't re-subscribe every frame.
  const stateRef = useRef({ params, mirror, split });
  stateRef.current = { params, mirror, split };

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const r = new WebGLFilterRenderer(canvas);
    if (!r.ok) { setSupported(false); return; }
    rendererRef.current = r;
    setSupported(true);

    const tick = () => {
      const video = videoRef.current;
      const s = stateRef.current;
      if (video && video.videoWidth) r.render(video, s);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      r.dispose();
      rendererRef.current = null;
    };
  }, [enabled, videoRef, canvasRef]);

  return {
    supported,
    /** Grab the current filtered frame as a JPEG blob. */
    capture: async (): Promise<Blob | null> => {
      const r = rendererRef.current;
      const v = videoRef.current;
      if (!r || !v) return null;
      r.render(v, stateRef.current);
      return r.captureBitmap();
    },
  };
}
