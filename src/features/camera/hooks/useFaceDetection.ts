import { startVisibleSampler } from "./visibleSampler";
import { useEffect, useState } from "react";

export type FaceLandmark = { type: string; locations: { x: number; y: number }[] };
export type DetectedFace = {
  /** Normalized 0..1 within the video frame. */
  x: number; y: number; w: number; h: number;
  eyes?: { x: number; y: number }[];
  mouth?: { x: number; y: number };
};

type FaceDetectorCtor = new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => {
  detect: (src: CanvasImageSource) => Promise<
    Array<{
      boundingBox: { x: number; y: number; width: number; height: number };
      landmarks?: FaceLandmark[];
    }>
  >;
};

declare global {
  interface Window { FaceDetector?: FaceDetectorCtor }
}

/**
 * Detects faces from the live video using the browser's FaceDetector API
 * (Chromium on Android). Returns normalized boxes & eye markers, plus a
 * supported flag so callers can render alternative guides on unsupported browsers.
 */
export function useFaceDetection(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  enabled: boolean,
  fps = 4,
) {
  const [faces, setFaces] = useState<DetectedFace[]>([]);
  const [supported, setSupported] = useState<boolean>(
    typeof window !== "undefined" && !!window.FaceDetector,
  );

  useEffect(() => {
    if (!enabled) { setFaces([]); return; }
    if (typeof window === "undefined" || !window.FaceDetector) { setSupported(false); return; }
    setSupported(true);

    let cancelled = false;
    let detector: InstanceType<FaceDetectorCtor>;
    try { detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 4 }); }
    catch { setSupported(false); return; }
    // Each effect owns its canvas; an earlier async detector cannot share it.
    const canvas = document.createElement("canvas");
    canvas.width = 320; canvas.height = 240;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const tick = async () => {
      if (cancelled || document.hidden) return;
      const v = videoRef.current;
      if (!v || !v.videoWidth || v.readyState < 2) return;
      const vw = v.videoWidth, vh = v.videoHeight;
      canvas.width = 320;
      canvas.height = Math.round((vh / vw) * 320);
      try {
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        const found = await detector.detect(canvas);
        if (cancelled || document.hidden || videoRef.current !== v) return;
        const normalized: DetectedFace[] = found.map((f) => {
          const b = f.boundingBox;
          const eyes = f.landmarks?.find((l) => l.type === "eye")?.locations.map((p) => ({
            x: p.x / canvas.width, y: p.y / canvas.height,
          }));
          const mouthLoc = f.landmarks?.find((l) => l.type === "mouth")?.locations[0];
          return {
            x: b.x / canvas.width,
            y: b.y / canvas.height,
            w: b.width / canvas.width,
            h: b.height / canvas.height,
            eyes,
            mouth: mouthLoc ? { x: mouthLoc.x / canvas.width, y: mouthLoc.y / canvas.height } : undefined,
          };
        });
        setFaces(normalized);
      } catch {
        /* swallow per-frame errors */
      }
    };

    const stop = startVisibleSampler(document, tick, Math.max(100, 1000 / fps));
    return () => { cancelled = true; stop(); };
  }, [videoRef, enabled, fps]);

  return { faces, supported };
}
