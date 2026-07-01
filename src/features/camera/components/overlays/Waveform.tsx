import { useEffect, useRef } from "react";

/**
 * Video waveform monitor — columns = image X, brightness = luma density.
 * Samples the video via a small offscreen canvas every ~150ms.
 */
export function WaveformOverlay({
  videoRef,
  enabled,
}: {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  enabled: boolean;
}) {
  const outRef = useRef<HTMLCanvasElement | null>(null);
  const sampleRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const W = 160, H = 90;
    if (!sampleRef.current) sampleRef.current = document.createElement("canvas");
    const s = sampleRef.current; s.width = W; s.height = H;
    const sctx = s.getContext("2d", { willReadFrequently: true });
    const out = outRef.current;
    if (!sctx || !out) return;
    out.width = 200; out.height = 90;
    const octx = out.getContext("2d");
    if (!octx) return;

    const tick = () => {
      const v = videoRef.current;
      if (!v || !v.videoWidth) return;
      sctx.drawImage(v, 0, 0, W, H);
      const img = sctx.getImageData(0, 0, W, H).data;
      // For each output column, build a luma density histogram down Y
      octx.fillStyle = "rgba(0,0,0,0.65)";
      octx.fillRect(0, 0, out.width, out.height);
      const colStep = W / out.width;
      const density = new Uint16Array(out.height);
      for (let ox = 0; ox < out.width; ox++) {
        density.fill(0);
        const sx = Math.min(W - 1, Math.floor(ox * colStep));
        for (let y = 0; y < H; y++) {
          const idx = (y * W + sx) * 4;
          const luma = (0.299 * img[idx] + 0.587 * img[idx + 1] + 0.114 * img[idx + 2]) | 0;
          const oy = out.height - 1 - Math.round((luma / 255) * (out.height - 1));
          density[oy]++;
        }
        for (let oy = 0; oy < out.height; oy++) {
          const d = density[oy];
          if (!d) continue;
          const a = Math.min(1, d / 6);
          octx.fillStyle = `rgba(180,255,180,${a})`;
          octx.fillRect(ox, oy, 1, 1);
        }
      }
      // 100/50/0 IRE lines
      octx.strokeStyle = "rgba(255,255,255,0.3)";
      octx.beginPath();
      [0, out.height / 2, out.height - 1].forEach((y) => { octx.moveTo(0, y); octx.lineTo(out.width, y); });
      octx.stroke();
    };

    const id = window.setInterval(tick, 160);
    return () => clearInterval(id);
  }, [enabled, videoRef]);

  if (!enabled) return null;
  return (
    <div className="pointer-events-none absolute right-3 top-40 z-10 rounded-md bg-black/60 p-1 backdrop-blur">
      <p className="mb-1 text-center text-[9px] font-bold text-white/70">WAVEFORM</p>
      <canvas ref={outRef} className="block" />
    </div>
  );
}
