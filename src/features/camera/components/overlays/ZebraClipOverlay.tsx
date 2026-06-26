import { useEffect, useRef } from "react";

type Props = {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** Show zebra stripes for highlights above this luma threshold (0..255). */
  zebraEnabled: boolean;
  zebraThreshold: number;
  /** Paint clipped highlights (above clipThreshold) as solid red. */
  clipEnabled: boolean;
  clipThreshold: number;
  /** Paint clipped shadows below shadowThreshold as solid blue. */
  shadowsEnabled?: boolean;
  shadowThreshold?: number;
  mirrored?: boolean;
  fps?: number;
};

/**
 * Real per-pixel zebra & highlight/shadow clipping overlay.
 * Samples the video to a 320-wide canvas, paints diagonal zebra stripes where
 * luma ≥ zebraThreshold, solid red for highlight clipping, solid blue for
 * shadow clipping, and otherwise transparent. Updates at fps (default 12).
 */
export function ZebraClipOverlay({
  videoRef, zebraEnabled, zebraThreshold,
  clipEnabled, clipThreshold,
  shadowsEnabled = false, shadowThreshold = 6,
  mirrored = false, fps = 12,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sampleRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!zebraEnabled && !clipEnabled && !shadowsEnabled) return;
    if (!canvasRef.current) return;
    const out = canvasRef.current;
    if (!sampleRef.current) sampleRef.current = document.createElement("canvas");
    const sample = sampleRef.current;
    const W = 320;
    const sctx = sample.getContext("2d", { willReadFrequently: true });
    const octx = out.getContext("2d");
    if (!sctx || !octx) return;

    let raf = 0;
    let timer = 0;
    const tick = () => {
      const v = videoRef.current;
      if (!v || !v.videoWidth) return;
      const H = Math.round((v.videoHeight / v.videoWidth) * W);
      sample.width = W; sample.height = H;
      out.width = W; out.height = H;
      sctx.drawImage(v, 0, 0, W, H);
      const src = sctx.getImageData(0, 0, W, H);
      const data = src.data;
      // Build mask
      const dest = octx.createImageData(W, H);
      const dd = dest.data;
      const z = zebraThreshold;
      const c = clipThreshold;
      const s = shadowThreshold;
      for (let p = 0, y = 0; y < H; y++) {
        for (let x = 0; x < W; x++, p += 4) {
          const luma = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
          if (clipEnabled && luma >= c) {
            dd[p] = 255; dd[p + 1] = 40; dd[p + 2] = 40; dd[p + 3] = 170;
          } else if (zebraEnabled && luma >= z) {
            const stripe = ((x + y) % 8) < 4;
            dd[p] = stripe ? 255 : 0;
            dd[p + 1] = stripe ? 255 : 0;
            dd[p + 2] = stripe ? 255 : 0;
            dd[p + 3] = stripe ? 180 : 0;
          } else if (shadowsEnabled && luma <= s) {
            dd[p] = 60; dd[p + 1] = 140; dd[p + 2] = 255; dd[p + 3] = 150;
          } else {
            dd[p + 3] = 0;
          }
        }
      }
      octx.putImageData(dest, 0, 0);
    };
    const loop = () => {
      tick();
      timer = window.setTimeout(() => { raf = requestAnimationFrame(loop); }, Math.max(40, 1000 / fps));
    };
    loop();
    return () => { cancelAnimationFrame(raf); clearTimeout(timer); };
  }, [videoRef, zebraEnabled, zebraThreshold, clipEnabled, clipThreshold, shadowsEnabled, shadowThreshold, fps]);

  if (!zebraEnabled && !clipEnabled && !shadowsEnabled) return null;
  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
      style={{ transform: mirrored ? "scaleX(-1)" : undefined, imageRendering: "pixelated" }}
    />
  );
}
