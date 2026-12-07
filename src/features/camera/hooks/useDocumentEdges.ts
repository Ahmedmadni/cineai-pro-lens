import { startVisibleSampler } from "./visibleSampler";
import { useEffect, useRef, useState } from "react";

export type Quad = {
  tl: { x: number; y: number };
  tr: { x: number; y: number };
  br: { x: number; y: number };
  bl: { x: number; y: number };
};

const DEFAULT_QUAD: Quad = {
  tl: { x: 0.08, y: 0.12 }, tr: { x: 0.92, y: 0.12 },
  br: { x: 0.92, y: 0.88 }, bl: { x: 0.08, y: 0.88 },
};

/**
 * Lightweight document edge detector.
 * Samples the video at low resolution, computes per-row/column Sobel edge
 * energy, then snaps a rectangle to the strongest top/bottom/left/right lines.
 * Not as accurate as full Hough/quadrilateral fitting but cheap and stable
 * enough to guide framing. Result is normalized 0..1.
 */
export function useDocumentEdges(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  enabled: boolean,
  fps = 3,
) {
  const [auto, setAuto] = useState<Quad | null>(null);
  const [confidence, setConfidence] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) { setAuto(null); setConfidence(0); return; }
    if (!canvasRef.current) canvasRef.current = document.createElement("canvas");
    const canvas = canvasRef.current;
    const W = 160, H = 120;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const tick = () => {
      const v = videoRef.current;
      if (!v || !v.videoWidth || v.readyState < 2) return;
      ctx.drawImage(v, 0, 0, W, H);
      const img = ctx.getImageData(0, 0, W, H).data;

      // Luma
      const luma = new Float32Array(W * H);
      for (let i = 0, p = 0; i < img.length; i += 4, p++) {
        luma[p] = 0.299 * img[i] + 0.587 * img[i + 1] + 0.114 * img[i + 2];
      }
      // Per-row & per-column edge energy via |dx|+|dy|
      const rowE = new Float32Array(H);
      const colE = new Float32Array(W);
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          const dx = Math.abs(luma[y * W + (x + 1)] - luma[y * W + (x - 1)]);
          const dy = Math.abs(luma[(y + 1) * W + x] - luma[(y - 1) * W + x]);
          rowE[y] += dy;
          colE[x] += dx;
        }
      }

      const argTopBottom = (from: number, to: number) => {
        let best = -1, bestV = -1;
        for (let y = from; y < to; y++) {
          if (rowE[y] > bestV) { bestV = rowE[y]; best = y; }
        }
        return { idx: best, val: bestV };
      };
      const argLeftRight = (from: number, to: number) => {
        let best = -1, bestV = -1;
        for (let x = from; x < to; x++) {
          if (colE[x] > bestV) { bestV = colE[x]; best = x; }
        }
        return { idx: best, val: bestV };
      };

      const top = argTopBottom(2, Math.floor(H * 0.45));
      const bot = argTopBottom(Math.floor(H * 0.55), H - 2);
      const left = argLeftRight(2, Math.floor(W * 0.45));
      const right = argLeftRight(Math.floor(W * 0.55), W - 2);

      // Confidence: relative edge strength vs mean
      let mean = 0;
      for (let y = 0; y < H; y++) mean += rowE[y];
      for (let x = 0; x < W; x++) mean += colE[x];
      mean /= (H + W);
      const conf = Math.min(
        1,
        (top.val + bot.val + left.val + right.val) / Math.max(1, mean * 8),
      );

      setConfidence(conf);
      if (conf > 0.55 && top.idx > 0 && bot.idx > 0 && left.idx > 0 && right.idx > 0) {
        const lx = left.idx / W, rx = right.idx / W;
        const ty = top.idx / H, by = bot.idx / H;
        setAuto({
          tl: { x: lx, y: ty }, tr: { x: rx, y: ty },
          br: { x: rx, y: by }, bl: { x: lx, y: by },
        });
      } else {
        setAuto(null);
      }
    };

    return startVisibleSampler(document, tick, Math.max(150, 1000 / fps));
  }, [videoRef, enabled, fps]);

  return { auto, confidence, defaultQuad: DEFAULT_QUAD };
}
