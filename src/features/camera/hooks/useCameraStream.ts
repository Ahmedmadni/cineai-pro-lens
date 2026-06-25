import { useCallback, useEffect, useRef, useState } from "react";
import type { DeviceCapabilities, Facing, ResolutionKey } from "../types";
import { RESOLUTIONS } from "../constants/specs";

type Params = {
  facing: Facing;
  resolution: ResolutionKey;
  fps: number;
  audio: boolean;
};

type RangeCap = { min: number; max: number; step: number };

export function useCameraStream({ facing, resolution, fps, audio }: Params) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [caps, setCaps] = useState<DeviceCapabilities>({
    zoom: null, exposure: null, iso: null, shutter: null,
    wb: null, focus: null, torch: false, facingModes: [],
  });

  const start = useCallback(async () => {
    try {
      setError(null);
      setReady(false);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      const res = RESOLUTIONS[resolution];
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width:  { ideal: res.w },
          height: { ideal: res.h },
          frameRate: { ideal: fps },
        },
        audio,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      const track = stream.getVideoTracks()[0];
      const c = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & {
        zoom?: RangeCap; torch?: boolean;
        exposureCompensation?: RangeCap;
        iso?: RangeCap; exposureTime?: RangeCap;
        colorTemperature?: RangeCap; focusDistance?: RangeCap;
        facingMode?: string[];
      };
      setCaps({
        zoom: c.zoom ? { min: c.zoom.min, max: c.zoom.max, step: c.zoom.step || 0.1 } : null,
        exposure: c.exposureCompensation ?? null,
        iso: c.iso ?? null,
        shutter: c.exposureTime ?? null,
        wb: c.colorTemperature ?? null,
        focus: c.focusDistance ?? null,
        torch: !!c.torch,
        facingModes: c.facingMode ?? [],
      });
      setReady(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر الوصول إلى الكاميرا");
    }
  }, [facing, resolution, fps, audio]);

  useEffect(() => {
    start();
    return () => { streamRef.current?.getTracks().forEach((t) => t.stop()); };
  }, [start]);

  const applyConstraints = useCallback(async (advanced: MediaTrackConstraintSet[]) => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !advanced.length) return;
    try { await track.applyConstraints({ advanced }); } catch { /* unsupported */ }
  }, []);

  return { videoRef, streamRef, error, ready, caps, start, applyConstraints };
}
