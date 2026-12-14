import { useCallback, useEffect, useRef, useState } from "react";
import type { DeviceCapabilities, Facing, ResolutionKey } from "../types";
import { RESOLUTIONS } from "../constants/specs";
import { StreamRequestGate } from "./streamRequestGate";
import { getCameraProvider, useAppLifecycle, type AppLifecycleState } from "@/features/platform/native";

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
  const gate = useRef(new StreamRequestGate());
  const background = useRef(false);
  const suspended = useRef(false);
  const pending = useRef(new Set<Promise<MediaStream | null>>());
  const mounted = useRef(false);
  const stop = useCallback(() => {
    gate.current.invalidate();
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) stream.getTracks().forEach((track) => track.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);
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
    if (!mounted.current || suspended.current || background.current || (typeof document !== "undefined" && document.hidden)) return;
    stop();
    const request = gate.current.begin();
    try {
      setError(null);
      setReady(false);
      const provider = getCameraProvider();
      const res = RESOLUTIONS[resolution];
      const opening = provider.open({
        facing,
        width: res.w,
        height: res.h,
        fps,
        audio,
      }).then(stream => {
        // Adopt or stop before the pending promise settles, so handoff cannot outrun cleanup.
        if (!gate.current.accept(request, stream)) return null;
        streamRef.current = stream;
        return stream;
      });
      pending.current.add(opening);
      const stream = await opening.finally(() => pending.current.delete(opening));
      if (!stream || !gate.current.accept(request, stream)) return;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      if (!gate.current.isCurrent(request)) return;
      const track = stream.getVideoTracks()[0];
      if (!track) throw new Error("لم يُعثر على مسار فيديو");
      const c = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & {
        zoom?: RangeCap;
        torch?: boolean;
        exposureCompensation?: RangeCap;
        iso?: RangeCap;
        exposureTime?: RangeCap;
        colorTemperature?: RangeCap;
        focusDistance?: RangeCap;
        facingMode?: string[];
        exposureMode?: string[];
        whiteBalanceMode?: string[];
        focusMode?: string[];
      };
      setCaps({
        zoom: c.zoom ? { min: c.zoom.min, max: c.zoom.max, step: c.zoom.step || 0.1 } : null,
        exposure: c.exposureCompensation ?? null,
        iso: c.exposureMode?.includes("manual") ? c.iso ?? null : null,
        shutter: c.exposureMode?.includes("manual") ? c.exposureTime ?? null : null,
        wb: c.whiteBalanceMode?.includes("manual") ? c.colorTemperature ?? null : null,
        focus: c.focusMode?.includes("manual") ? c.focusDistance ?? null : null,
        torch: !!c.torch,
        facingModes: c.facingMode ?? [],
        exposureModes: c.exposureMode ?? [],
        wbModes: c.whiteBalanceMode ?? [],
        focusModes: c.focusMode ?? [],
      });
      setReady(true);
    } catch (e) {
      if (!gate.current.isCurrent(request)) return;
      stop();
      setReady(false);
      setError(e instanceof Error ? e.message : "تعذر الوصول إلى الكاميرا");
    }
  }, [facing, resolution, fps, audio, stop]);

  useEffect(() => {
    mounted.current = true;
    void start();
    return () => { mounted.current = false; stop(); };
  }, [start, stop]);

  // Android/Chrome lifecycle: release the sensor when the app leaves the
  // foreground (required so other apps can use the camera) and re-acquire it
  // on return.
  const startRef = useRef(start);
  startRef.current = start;
  useAppLifecycle(
    useCallback((state: AppLifecycleState) => {
      const wasBackground = background.current;
      background.current = state === "background";
      if (background.current) {
        stop();
        setReady(false);
      } else if (wasBackground && !streamRef.current) {
        void startRef.current();
      }
    }, [stop]),
  );

  const applyConstraints = useCallback(async (advanced: MediaTrackConstraintSet[]) => {
    const stream = streamRef.current;
    if (!stream) return;
    await getCameraProvider().applyConstraints(stream, advanced);
  }, []);

  const suspendPreview = useCallback(async () => {
    if (!mounted.current) throw new Error("شاشة الكاميرا مغلقة");
    suspended.current = true;
    stop();
    setReady(false);
    const openings = [...pending.current];
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        Promise.allSettled(openings),
        new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error("الكاميرا السابقة لم تتحرر بعد")), 2500); }),
      ]);
      if (!mounted.current) throw new Error("شاشة الكاميرا مغلقة");
      stop();
    } finally { if (timeout) clearTimeout(timeout); }
  }, [stop]);
  const resumePreview = useCallback(() => {
    suspended.current = false;
    if (mounted.current) void startRef.current();
  }, []);
  return { videoRef, streamRef, error, ready, caps, start, applyConstraints, suspendPreview, resumePreview };
}

