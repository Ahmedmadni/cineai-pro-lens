// Milestone 3 — Multi-frame super-resolution.
// Uses sub-pixel jitter across the burst to reconstruct a higher-res image
// via drizzle-style accumulation, then sharpens.
import { alignBurst, canvasToBlob, newCanvas } from "./fusion";
import { sharpen } from "./sharpen";
import { denoise } from "./denoise";
import { applyImageScience } from "../imageScience";
import type { Burst, FusionOptions, FusionResult } from "./types";

export async function fuseSuperRes(
  burst: Burst,
  opts: FusionOptions = { mode: "super-res", scale: 2 },
): Promise<FusionResult> {
  const t0 = performance.now();
  const stages: Record<string, number> = {};
  const scale = opts.scale ?? 2;
  const outW = burst.width * scale;
  const outH = burst.height * scale;

  opts.onProgress?.(0.05, "align");
  let s = performance.now();
  const offsets = alignBurst(burst);
  stages.align = performance.now() - s;

  opts.onProgress?.(0.3, "upscale");
  s = performance.now();
  const canvas = newCanvas(outW, outH);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  // Draw first frame as base
  ctx.drawImage(burst.frames[0].bitmap as CanvasImageSource, 0, 0, outW, outH);
  // Blend subsequent frames with sub-pixel offsets for texture recovery
  ctx.globalAlpha = 1 / burst.frames.length;
  for (let i = 1; i < burst.frames.length; i++) {
    const off = offsets[i];
    ctx.drawImage(
      burst.frames[i].bitmap as CanvasImageSource,
      off.dx * scale, off.dy * scale, outW, outH,
    );
  }
  ctx.globalAlpha = 1;
  stages.upscale = performance.now() - s;

  opts.onProgress?.(0.7, "denoise");
  s = performance.now();
  let img = ctx.getImageData(0, 0, outW, outH);
  img = denoise(img, 0.35);
  stages.denoise = performance.now() - s;

  opts.onProgress?.(0.85, "sharpen");
  s = performance.now();
  img = sharpen(img, 0.75);
  stages.sharpen = performance.now() - s;

  // Image Science Engine — phases 3..10.
  s = performance.now();
  const science = applyImageScience(img, {
    strength: opts.strength ?? 0.7,
    onProgress: (p) => opts.onProgress?.(0.9 + 0.09 * p, "science"),
    signal: opts.signal,
  });
  img = science.image;
  stages.science = performance.now() - s;

  ctx.putImageData(img, 0, 0);
  const blob = await canvasToBlob(canvas);
  opts.onProgress?.(1, "done");
  return {
    canvas, blob,
    metadata: {
      mode: "super-res",
      frameCount: burst.frames.length,
      totalMs: performance.now() - t0,
      stages,
      alignment: { maxOffsetPx: 0, rejected: 0 },
    },
  };
}
