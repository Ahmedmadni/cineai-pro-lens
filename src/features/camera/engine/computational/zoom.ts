// Milestone 3 — Computational zoom.
// Uses super-resolution reconstruction on a burst captured with a cropped ROI.
import { fuseSuperRes } from "./superRes";
import type { Burst, FusionOptions, FusionResult } from "./types";

/** Crops each frame to `roi` (0..1 coords), then super-resolves back to target scale. */
export async function computationalZoom(
  burst: Burst,
  roi: { x: number; y: number; w: number; h: number },
  opts: Omit<FusionOptions, "mode"> = {},
): Promise<FusionResult> {
  const cropped: Burst = {
    ...burst,
    width: Math.round(burst.width * roi.w),
    height: Math.round(burst.height * roi.h),
    frames: burst.frames.map((f) => {
      const c = document.createElement("canvas");
      c.width = Math.round(f.width * roi.w);
      c.height = Math.round(f.height * roi.h);
      const ctx = c.getContext("2d")!;
      ctx.drawImage(
        f.bitmap as CanvasImageSource,
        f.width * roi.x, f.height * roi.y, f.width * roi.w, f.height * roi.h,
        0, 0, c.width, c.height,
      );
      return { ...f, bitmap: c, width: c.width, height: c.height };
    }),
  };
  return fuseSuperRes(cropped, { ...opts, mode: "super-res", scale: opts.scale ?? 2 });
}
