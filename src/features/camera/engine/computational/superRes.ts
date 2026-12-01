// Aligned SDR fusion followed by bounded interpolation; not true sensor super-resolution.
import { alignBurst, canvasToBlob, meanFuse, newCanvas } from "./fusion";
import { sharpen } from "./sharpen";
import { denoise } from "./denoise";
import { applyImageScience } from "../imageScience";
import { upscaleDimensions } from "./detailMath";
import type { Burst, FusionOptions, FusionResult } from "./types";

export async function fuseSuperRes(
  burst: Burst,
  opts: FusionOptions = { mode: "super-res", scale: 2 },
): Promise<FusionResult> {
  if (!burst.frames.length) throw new Error("Empty burst");
  const t0 = performance.now();
  const stages: Record<string, number> = {};
  const check = () => {
    if (opts.signal?.aborted || document.hidden) throw new DOMException("aborted", "AbortError");
  };
  const [outW,outH] = upscaleDimensions(burst.width, burst.height, opts.scale ?? 2);
  const working = newCanvas(burst.width, burst.height);
  let output: HTMLCanvasElement | null = null;
  let success = false;
  try {
    check();
    opts.onProgress?.(0.05, "align");
    let s = performance.now();
    const offsets = alignBurst(burst);
    // Never force a poorly matched frame into an upscale. Reference remains available.
    const indices = offsets.flatMap((off,i) => i === 0 || (off.err <= 0.55 &&
      Math.hypot(off.dx,off.dy) <= Math.max(burst.width,burst.height)*0.06) ? [i] : []);
    const acceptedOffsets = indices.map(i => offsets[i]);
    const accepted = { ...burst, frames: indices.map(i => burst.frames[i]) };
    stages.align = performance.now() - s;
    check();
    opts.onProgress?.(0.3,"fuse");
    s = performance.now();
    let img = meanFuse(accepted, acceptedOffsets, () => 1, opts.deghost === false ? 0 : 0.18);
    stages.fuse = performance.now()-s;
    check();
    opts.onProgress?.(0.55,"denoise");
    s = performance.now();
    img = denoise(img,0.3);
    const science = applyImageScience(img, {
      strength: opts.strength ?? 0.7,
      onProgress: p => opts.onProgress?.(0.6+0.25*p,"science"),
      signal: opts.signal,
    });
    img = opts.sharpen === false ? science.image : sharpen(science.image,0.45);
    stages.science = performance.now()-s;
    check();
    const ctx = working.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.putImageData(img,0,0);
    output = newCanvas(outW,outH);
    const target = output.getContext("2d");
    if (!target) throw new Error("Canvas unavailable");
    target.imageSmoothingEnabled = true;
    target.imageSmoothingQuality = "high";
    target.drawImage(working,0,0,outW,outH);
    opts.onProgress?.(0.95,"encode");
    const blob = await canvasToBlob(output);
    check();
    success = true;
    opts.onProgress?.(1,"done");
    return {
      canvas: output, blob,
      metadata: {
        mode: "super-res", frameCount: burst.frames.length, totalMs: performance.now()-t0, stages,
        alignment: {
          maxOffsetPx: Math.max(...acceptedOffsets.map(o => Math.hypot(o.dx,o.dy))),
          rejected: burst.frames.length-indices.length,
        },
        aiModules: ["aligned-sdr-fusion","bounded-interpolation"],
      },
    };
  } finally {
    working.width = working.height = 1;
    if (!success && output) output.width = output.height = 1;
  }
}
