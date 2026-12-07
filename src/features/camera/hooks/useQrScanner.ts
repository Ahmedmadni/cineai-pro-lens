import { startVisibleSampler } from "./visibleSampler";
import { useEffect, useState } from "react";

type BarcodeDetectorCtor = new (opts?: { formats?: string[] }) => {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
};

export function useQrScanner(videoRef: React.RefObject<HTMLVideoElement | null>, enabled: boolean) {
  const [result, setResult] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    if (!enabled) { setResult(null); return; }
    const Ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
    if (!Ctor) { setSupported(false); return; }
    let det: InstanceType<BarcodeDetectorCtor>;
    try { det = new Ctor({ formats: ["qr_code", "ean_13", "code_128", "upc_a"] }); }
    catch { setSupported(false); return; }
    setSupported(true);
    let cancelled = false;
    const stop = startVisibleSampler(document, async () => {
      const v = videoRef.current;
      if (!v || !v.videoWidth || v.readyState < 2 || cancelled) return;
      try {
        const codes = await det.detect(v);
        if (!cancelled && !document.hidden && videoRef.current === v && codes[0]) setResult(codes[0].rawValue);
      } catch { /* ignore */ }
    }, 400);
    return () => { cancelled = true; stop(); };
  }, [videoRef, enabled]);

  return { result, supported };
}
