import { useCallback, useEffect, useRef, useState } from "react";
import type { DeviceCapabilities, Facing, ResolutionKey } from "../types";
import { RESOLUTIONS } from "../constants/specs";
import { getCameraProvider, useAppLifecycle } from "@/features/platform/native";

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
    zoom: null,
    exposure: null,
    iso: null,
    shutter: null,
    wb: null,
    focus: null,
    torch: false,
    facingModes: [],
  });

  const start = useCallback(async () => {
    try {
      setError(null);
      setReady(false);
      const provider = getCameraProvider();
      if (streamRef.current) provider.close(streamRef.current);
      const res = RESOLUTIONS[resolution];
      const stream = await provider.open({
        facing,
        width: res.w,
        height: res.h,
        fps,
        audio,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      const track = stream.getVideoTracks()[0];
      const c = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & {
        zoom?: RangeCap;
        torch?: boolean;
        exposureCompensation?: RangeCap;
        iso?: RangeCap;
        exposureTime?: RangeCap;
        colorTemperature?: RangeCap;
        focusDistance?: RangeCap;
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
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [start]);

  // Android/Chrome lifecycle: release the sensor when the app leaves the
  // foreground (required so other apps can use the camera) and re-acquire it
  // on return.
  const startRef = useRef(start);
  startRef.current = start;
  useAppLifecycle(
    useCallback((state) => {
      if (state === "background") {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setReady(false);
      } else if (!streamRef.current) {
        void startRef.current();
      }
    }, []),
  );

  const applyConstraints = useCallback(async (advanced: MediaTrackConstraintSet[]) => {
    const stream = streamRef.current;
    if (!stream) return;
    await getCameraProvider().applyConstraints(stream, advanced);
  }, []);

  return { videoRef, streamRef, error, ready, caps, start, applyConstraints };
}
