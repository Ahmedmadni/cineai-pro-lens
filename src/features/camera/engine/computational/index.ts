// Milestone 3 — Public computational photography façade.
export * from "./types";
export { captureBurst, releaseBurst } from "./frameBuffer";
export { alignBurst, meanFuse, canvasToBlob } from "./fusion";
export { estimateOffsets } from "./align";
export { denoise } from "./denoise";
export { sharpen } from "./sharpen";
export { fuseHdr } from "./hdr";
export { fuseNight } from "./night";
export { fuseSuperRes } from "./superRes";
export { fuseMotionFreeze } from "./motionFreeze";
export { computationalZoom } from "./zoom";
export { measureSharpness, scoreCapture } from "./quality";
export { analyzeScene } from "./sceneClassifier";
export { LENS_PRESETS, getLensPreset } from "./lensSim";
export type { LensPreset, LensPresetId } from "./lensSim";
export { recommend, shouldBlockCapture } from "./assistant";
export type { Intent, Recommendation } from "./assistant";

import type { Burst, FusionOptions, FusionResult } from "./types";
import { fuseHdr } from "./hdr";
import { fuseNight } from "./night";
import { fuseSuperRes } from "./superRes";
import { fuseMotionFreeze } from "./motionFreeze";

/** Single entrypoint used by the capture pipeline. */
export async function fuse(burst: Burst, opts: FusionOptions): Promise<FusionResult> {
  switch (opts.mode) {
    case "smart-hdr":
    case "detail-recovery":
      return fuseHdr(burst, opts);
    case "night":
      return fuseNight(burst, opts);
    case "super-res":
      return fuseSuperRes(burst, opts);
    case "motion-freeze":
      return fuseMotionFreeze(burst, opts);
  }
}
