// Milestone 3 — Motion freeze: pick the single sharpest frame of the burst.
import { canvasToBlob, frameToImageData, newCanvas } from "./fusion";
import { sharpen } from "./sharpen";
import { measureSharpness } from "./quality";
import type { Burst, FusionOptions, FusionResult } from "./types";

export async function fuseMotionFreeze(
  burst: Burst,
  opts: FusionOptions = { mode: "motion-freeze" },
): Promise<FusionResult> {
  const t0 = performance.now();
  opts.onProgress?.(0.1, "score");
  let bestIndex = 0, bestScore = -Infinity;
  const scores: number[] = [];
  for (let i = 0; i < burst.frames.length; i++) {
    const img = frameToImageData(burst.frames[i]);
    const sc = measureSharpness(img);
    scores.push(sc);
    if (sc > bestScore) { bestScore = sc; bestIndex = i; }
    opts.onProgress?.(0.1 + 0.6 * (i / burst.frames.length), "score");
  }
  const best = burst.frames[bestIndex];
  const canvas = newCanvas(best.width, best.height);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(best.bitmap as CanvasImageSource, 0, 0);
  if (opts.sharpen ?? true) {
    const img = sharpen(ctx.getImageData(0, 0, best.width, best.height), 0.35);
    ctx.putImageData(img, 0, 0);
  }
  const blob = await canvasToBlob(canvas);
  opts.onProgress?.(1, "done");
  return {
    canvas, blob,
    metadata: {
      mode: "motion-freeze",
      frameCount: burst.frames.length,
      totalMs: performance.now() - t0,
      stages: { score: performance.now() - t0 },
      alignment: { maxOffsetPx: 0, rejected: burst.frames.length - 1 },
      quality: {
        overall: Math.round(Math.min(100, bestScore * 100)),
        sharpness: bestScore, motionBlur: 1 - bestScore,
        noise: 0, exposure: 0, composition: 0, focus: bestScore,
        dynamicRange: 0, faceQuality: 0,
        suggestions: [`Selected frame ${bestIndex + 1} of ${burst.frames.length}`],
      },
    },
  };
}
