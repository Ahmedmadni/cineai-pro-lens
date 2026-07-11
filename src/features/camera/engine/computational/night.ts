// Computational night mode — v2.
//
// Delegates the heavy lifting to the Night Photography Engine
// (`../imageScience/night`) which implements phases 1..11 from the Image
// Science series (multi-frame fusion, motion-aware denoise, sky / light /
// portrait handling, filmic finish). This file remains the mode-facing
// orchestrator so the rest of the app / hooks don't have to change.
import { canvasToBlob, newCanvas } from "./fusion";
import { analyzeScene } from "./sceneClassifier";
import { applyNightScience, fuseNightBurst } from "../imageScience/night";
import type { Burst, FusionOptions, FusionResult } from "./types";

export async function fuseNight(
  burst: Burst,
  opts: FusionOptions = { mode: "night" },
): Promise<FusionResult> {
  const t0 = performance.now();
  const stages: Record<string, number> = {};
  const strength = opts.strength ?? 0.75;
  const signal = opts.signal;

  const abort = () => {
    if (signal?.aborted) throw new DOMException("aborted", "AbortError");
  };

  // Phase 1 + 3 — intelligent frame selection, motion rejection, weighted fusion.
  opts.onProgress?.(0.05, "frame-select");
  let s = performance.now();
  const { image: fused, scores, rejected, refIndex } = fuseNightBurst(burst);
  stages.fusion = performance.now() - s;
  abort();

  const maxOffsetPx = Math.max(
    ...scores.map((sc) => Math.hypot(sc.offset.dx, sc.offset.dy)),
  );

  // Phases 2 + 4..11 — night image-science pass.
  opts.onProgress?.(0.35, "denoise");
  s = performance.now();
  const scene = analyzeScene(fused);
  scene.lowLight = true;
  const quality: "low" | "standard" | "high" =
    burst.width * burst.height > 12_000_000 ? "standard" : "high";
  const science = applyNightScience(fused, {
    strength,
    scene,
    onProgress: (p, phase) => opts.onProgress?.(0.35 + 0.6 * p, phase),
    signal,
    quality,
  });
  stages.science = performance.now() - s;

  const img = science.image;
  const canvas = newCanvas(img.width, img.height);
  canvas.getContext("2d")!.putImageData(img, 0, 0);
  const blob = await canvasToBlob(canvas);
  opts.onProgress?.(1, "done");

  return {
    canvas,
    blob,
    metadata: {
      mode: "night",
      frameCount: burst.frames.length,
      totalMs: performance.now() - t0,
      stages,
      alignment: { maxOffsetPx, rejected },
      aiModules: [
        "night-engine-v2",
        `ref-frame:${refIndex}`,
        ...science.report.ranPhases.map((p) => `night:${p}`),
      ],
    },
  };
}
