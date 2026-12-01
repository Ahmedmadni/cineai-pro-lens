// Milestone 3 — HDR fusion.
// Now delegates tone-mapping, highlight/shadow recovery, skin protection,
// scene-aware grading and filmic finishing to the Image Science Engine v2.0.
import { alignBurst, canvasToBlob, meanFuse, newCanvas } from "./fusion";
import { denoise } from "./denoise";
import { applyImageScience } from "../imageScience";
import { analyzeScene } from "./sceneClassifier";
import type { Burst, FusionOptions, FusionResult } from "./types";

const wellExposedness = (l: number) => {
  const d = l - 0.5;
  return Math.exp(-(d * d) / (2 * 0.2 * 0.2));
};

export async function fuseHdr(burst: Burst, opts: FusionOptions = { mode: "smart-hdr" }): Promise<FusionResult> {
  const t0 = performance.now();
  const stages: Record<string, number> = {};
  opts.onProgress?.(0.05, "align");

  let s = performance.now();
  const offsets = alignBurst(burst);
  stages.align = performance.now() - s;
  const maxOffsetPx = Math.max(...offsets.map((o) => Math.hypot(o.dx, o.dy)));
  if (opts.signal?.aborted) throw new DOMException("aborted", "AbortError");

  opts.onProgress?.(0.3, "fuse");
  s = performance.now();
  let img = meanFuse(burst, offsets, (l) => wellExposedness(l), opts.deghost ? 0.35 : 0);
  stages.fuse = performance.now() - s;

  opts.onProgress?.(0.55, "denoise");
  s = performance.now();
  img = denoise(img, (opts.strength ?? 0.5) * 0.5);
  stages.denoise = performance.now() - s;

  // Image Science Engine — phases 3..10.
  opts.onProgress?.(0.7, "science");
  s = performance.now();
  const scene = analyzeScene(img);
  const science = applyImageScience(img, {
    strength: opts.strength ?? 0.75,
    scene,
    onProgress: (p) => opts.onProgress?.(0.7 + 0.25 * p, "science"),
    signal: opts.signal,
  });
  img = science.image;
  stages.science = performance.now() - s;

  const canvas = newCanvas(img.width, img.height);
  canvas.getContext("2d")!.putImageData(img, 0, 0);
  const blob = await canvasToBlob(canvas);
  opts.onProgress?.(1, "done");

  return {
    canvas,
    blob,
    metadata: {
      mode: opts.mode === "detail-recovery" ? "detail-recovery" : "smart-hdr",
      frameCount: burst.frames.length,
      totalMs: performance.now() - t0,
      stages,
      alignment: { maxOffsetPx, rejected: 0 },
      aiModules: ["image-science-v2", ...science.report.ranPhases],
    },
  };
}
