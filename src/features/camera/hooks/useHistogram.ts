import { useEffect, useRef, useState } from "react";

/** Samples the video element at a reduced size and returns RGB histograms (256 buckets each). */
export function useHistogram(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  enabled: boolean,
  fps = 8,
) {
  const [data, setData] = useState<{ r: number[]; g: number[]; b: number[]; max: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) { setData(null); return; }
    if (!canvasRef.current) canvasRef.current = document.createElement("canvas");
    const canvas = canvasRef.current;
    canvas.width = 96; canvas.height = 54;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    let id = 0;
    const tick = () => {
      const v = videoRef.current;
      if (v && v.videoWidth) {
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const r = new Array(256).fill(0), g = new Array(256).fill(0), b = new Array(256).fill(0);
        for (let i = 0; i < img.length; i += 4) {
          r[img[i]]++; g[img[i + 1]]++; b[img[i + 2]]++;
        }
        let max = 0;
        for (let i = 0; i < 256; i++) max = Math.max(max, r[i], g[i], b[i]);
        setData({ r, g, b, max });
      }
    };
    id = window.setInterval(tick, Math.max(50, 1000 / fps));
    return () => clearInterval(id);
  }, [videoRef, enabled, fps]);

  return data;
}
