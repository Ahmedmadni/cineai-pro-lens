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
  const rafRef = useRef<number | null>(null);
  const [supported, setSupported] = useState(true);

  const stateRef = useRef({ params, mirror, split, lut, colorSpace, onFrame });
  stateRef.current = { params, mirror, split, lut, colorSpace, onFrame };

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
      if (video && video.videoWidth) {
        r.render(video, {
          params: s.params, mirror: s.mirror, split: s.split,
          lut: s.lut ?? null, colorSpace: s.colorSpace ?? "sRGB",
        });
        s.onFrame?.({ frameMs: r.lastFrameMs });
      }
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
    capture: async (): Promise<Blob | null> => {
      const r = rendererRef.current;
      const v = videoRef.current;
      if (!r || !v) return null;
      const s = stateRef.current;
      r.render(v, {
        params: s.params, mirror: s.mirror, split: s.split,
        lut: s.lut ?? null, colorSpace: s.colorSpace ?? "sRGB",
      });
      return r.captureBitmap();
    },
  };
}
