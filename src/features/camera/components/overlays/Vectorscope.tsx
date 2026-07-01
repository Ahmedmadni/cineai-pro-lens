import { useEffect, useRef } from "react";

/**
 * Vectorscope — plots chroma (Cb,Cr) distribution.
 * Reveals color balance/skin tone alignment. Samples every ~180ms.
 */
export function VectorscopeOverlay({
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
    const W = 120, H = 68;
    if (!sampleRef.current) sampleRef.current = document.createElement("canvas");
    const s = sampleRef.current; s.width = W; s.height = H;
    const sctx = s.getContext("2d", { willReadFrequently: true });
    const out = outRef.current;
    if (!sctx || !out) return;
    const SIZE = 110;
    out.width = SIZE; out.height = SIZE;
    const octx = out.getContext("2d");
    if (!octx) return;

    const drawFrame = () => {
      // Base
      octx.fillStyle = "rgba(0,0,0,0.72)";
      octx.fillRect(0, 0, SIZE, SIZE);
      // Reticle
      octx.strokeStyle = "rgba(255,255,255,0.25)";
      octx.beginPath();
      octx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 4, 0, Math.PI * 2);
      octx.moveTo(SIZE / 2, 4); octx.lineTo(SIZE / 2, SIZE - 4);
      octx.moveTo(4, SIZE / 2); octx.lineTo(SIZE - 4, SIZE / 2);
      octx.stroke();
      // Skin tone line (approx +33° from Cr axis)
      octx.strokeStyle = "rgba(255,180,140,0.55)";
      octx.beginPath();
      const cx = SIZE / 2, cy = SIZE / 2, r = SIZE / 2 - 4;
      const ang = (123 * Math.PI) / 180;
      octx.moveTo(cx, cy);
      octx.lineTo(cx + Math.cos(ang) * r, cy - Math.sin(ang) * r);
      octx.stroke();
    };

    const tick = () => {
      const v = videoRef.current;
      if (!v || !v.videoWidth) return;
      sctx.drawImage(v, 0, 0, W, H);
      const img = sctx.getImageData(0, 0, W, H).data;
      drawFrame();
      const cx = SIZE / 2, cy = SIZE / 2, scale = (SIZE / 2 - 4) / 128;
      for (let i = 0; i < img.length; i += 16) { // subsample every 4th pixel
        const r = img[i], g = img[i + 1], b = img[i + 2];
        // BT.601 chroma
        const cb = -0.169 * r - 0.331 * g + 0.5 * b;
        const cr = 0.5 * r - 0.419 * g - 0.081 * b;
        const x = cx + cb * scale;
        const y = cy - cr * scale;
        octx.fillStyle = `rgba(${r},${g},${b},0.55)`;
        octx.fillRect(x, y, 1, 1);
      }
    };

    const id = window.setInterval(tick, 180);
    return () => clearInterval(id);
  }, [enabled, videoRef]);

  if (!enabled) return null;
  return (
    <div className="pointer-events-none absolute right-3 top-64 z-10 rounded-md bg-black/60 p-1 backdrop-blur">
      <p className="mb-1 text-center text-[9px] font-bold text-white/70">VECTOR</p>
      <canvas ref={outRef} className="block" />
    </div>
  );
}
