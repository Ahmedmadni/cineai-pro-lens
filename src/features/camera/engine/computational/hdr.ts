// Milestone 3 — HDR fusion.
// Given a burst captured with bracketed EV values, weight each pixel by how
// well-exposed it is (Debevec-style Gaussian weight around mid-grey).
import { alignBurst, canvasToBlob, meanFuse, newCanvas } from "./fusion";
import { denoise } from "./denoise";
import { sharpen } from "./sharpen";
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

  opts.onProgress?.(0.35, "fuse");
  s = performance.now();
  let img = meanFuse(burst, offsets, (l) => wellExposedness(l), opts.deghost ? 0.35 : 0);
  stages.fuse = performance.now() - s;

  opts.onProgress?.(0.7, "denoise");
  s = performance.now();
  img = denoise(img, (opts.strength ?? 0.5) * 0.7);
  stages.denoise = performance.now() - s;

  if (opts.sharpen ?? true) {
    opts.onProgress?.(0.85, "sharpen");
    s = performance.now();
    img = sharpen(img, 0.5);
    stages.sharpen = performance.now() - s;
  }

  const canvas = newCanvas(img.width, img.height);
  canvas.getContext("2d")!.putImageData(img, 0, 0);
  const blob = await canvasToBlob(canvas);
  opts.onProgress?.(1, "done");

  return {
    canvas,
    blob,
    metadata: {
      mode: "smart-hdr",
      frameCount: burst.frames.length,
      totalMs: performance.now() - t0,
      stages,
      alignment: { maxOffsetPx, rejected: 0 },
    },
  };
}
