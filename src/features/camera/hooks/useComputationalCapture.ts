// Milestone 3 — React hook that orchestrates a computational capture.
// Handles burst capture, fusion, cancellation, progress, and quality scoring
// without leaking any of the underlying engine details into UI code.
import { useCallback, useEffect, useRef, useState } from "react";
import {
  captureBurst, releaseBurst, fuse, scoreCapture,
} from "../engine/computational";
import { recommendNightFrameCount } from "../engine/imageScience/night";
import type { Burst, FusionMode, FusionResult } from "../engine/computational/types";
import type { Capture } from "../types";

export type ComputationalMode = FusionMode;

type Progress = { p: number; label: string } | null;

type Args = {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onCapture: (c: Capture) => void;
};

const FRAME_PLANS: Record<ComputationalMode, { count: number; ev?: number[]; interval?: number }> = {
  "smart-hdr":       { count: 3, interval: 60 },
  "detail-recovery": { count: 5, interval: 55 },
  "night":           { count: 8, interval: 90 },
  "super-res":       { count: 6, interval: 45 },
  "motion-freeze":   { count: 8, interval: 30 },
};

export function useComputationalCapture({ videoRef, onCapture }: Args) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<Progress>(null);
  const [lastResult, setLastResult] = useState<FusionResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const run = useCallback(async (mode: ComputationalMode, strength = 0.6) => {
    const video = videoRef.current;
    if (!video?.videoWidth || abortRef.current || document.hidden) return null;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBusy(true);
    setProgress({ p: 0, label: "capture" });

    let burst: Burst | undefined;
    const onHidden = () => { if (document.hidden) ctrl.abort(); };
    document.addEventListener("visibilitychange", onHidden);
    try {
      const plan = FRAME_PLANS[mode];
      // Adaptive frame count: night mode samples current scene brightness and
      // captures more frames when it's darker.
      const count = mode === "night" ? recommendNightFrameCount(video, plan.count) : plan.count;
      burst = await captureBurst(video, {
        count,
        intervalMs: plan.interval,
        evCurve: plan.ev,
        signal: ctrl.signal,
        onProgress: (i, n) => setProgress({ p: 0.05 + 0.35 * (i / n), label: "capture" }),
      });

      const result = await fuse(burst, {
        mode,
        strength,
        deghost: true,
        sharpen: true,
        signal: ctrl.signal,
        onProgress: (p, label) => setProgress({ p: 0.4 + 0.55 * p, label }),
      });

      if (ctrl.signal.aborted) return null;
      // Quality scoring for the fused output.
      const ctx = result.canvas.getContext("2d")!;
      const q = scoreCapture(ctx.getImageData(0, 0, result.canvas.width, result.canvas.height));
      result.metadata.quality = q;

      const cap: Capture = {
        id: crypto.randomUUID(),
        type: "photo",
        url: URL.createObjectURL(result.blob),
        blob: result.blob,
        filter: mode === "super-res" ? "Computational SDR: fused upscale" : `Computational SDR: ${mode}`,
        mode: mode === "night" ? "night" : mode === "smart-hdr" || mode === "detail-recovery" ? "hdr" : "photo",
        createdAt: Date.now(),
        width: result.canvas.width,
        height: result.canvas.height,
      };
      onCapture(cap);
      setLastResult(result);
      setProgress({ p: 1, label: "done" });
      return result;
    } catch (e) {
      if ((e as Error).name !== "AbortError") console.error("[computational]", e);
      return null;
    } finally {
      document.removeEventListener("visibilitychange", onHidden);
      if (burst) releaseBurst(burst);
      setBusy(false);
      abortRef.current = null;
      setProgress(null);
    }
  }, [videoRef, busy, onCapture]);

  return { run, cancel, busy, progress, lastResult };
}
