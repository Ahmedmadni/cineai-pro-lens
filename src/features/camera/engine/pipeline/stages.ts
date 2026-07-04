// Wave C2 — Default stage factories.
// Each factory returns a Stage that participates in the canonical order.
// Most default implementations are pass-throughs — they exist so the
// pipeline shape is visible and replaceable without changing consumers.
import { CANONICAL_ORDER, type Stage, type StageId } from "./types";

function baseStage(id: StageId, run: Stage["run"], enabled = true): Stage {
  return { id, enabled, order: CANONICAL_ORDER.indexOf(id) * 10, run };
}

export const sensorStage    = () => baseStage("sensor",         () => { /* frame arrives from camera source */ });
export const bufferStage    = () => baseStage("buffer",         () => { /* frame pinned to GPU/CPU buffer */ });
export const lensStage      = () => baseStage("lensCorrection", () => { /* distortion/vignette — TODO */ }, false);
export const denoiseStage   = () => baseStage("noiseReduction", () => { /* NR — CPU/GPU */ }, false);
export const exposureStage  = () => baseStage("exposure",       () => { /* exposure correction */ });
export const wbStage        = () => baseStage("whiteBalance",   () => { /* white balance */ });
export const colorSpaceStage= () => baseStage("colorSpace",     () => { /* sRGB / P3 / Rec.709 */ });
export const gpuFilterStage = (run: Stage["run"]) => baseStage("gpuFilter", run);
export const lutStage       = (run: Stage["run"]) => baseStage("lut", run, false);
export const aiStage        = (run: Stage["run"]) => baseStage("ai", run, false);
export const overlayStage   = () => baseStage("overlay",        () => { /* HUD/overlays composited elsewhere */ });
export const previewStage   = () => baseStage("preview",        () => { /* preview canvas swap */ });
export const encoderStage   = (run: Stage["run"]) => baseStage("encoder", run);
export const storageStage   = (run: Stage["run"]) => baseStage("storage", run);

export const DEFAULT_STAGES = () => [
  sensorStage(), bufferStage(), lensStage(), denoiseStage(),
  exposureStage(), wbStage(), colorSpaceStage(),
  gpuFilterStage(() => { /* overridden by engine */ }),
  lutStage(() => { /* overridden by engine */ }),
  aiStage(() => { /* overridden by AI registry */ }),
  overlayStage(), previewStage(),
  encoderStage(() => { /* provided at capture time */ }),
  storageStage(() => { /* provided at capture time */ }),
];
