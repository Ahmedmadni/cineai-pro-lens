// Wave C2 — Public engine façade.
// Consumers should import from here; internal module paths may reshuffle
// later without breaking callers.
export * from "./pipeline/types";
export { PipelineManager } from "./pipeline/PipelineManager";
export { DEFAULT_STAGES } from "./pipeline/stages";

export type { Lut, LutBlendMode, LutState } from "./lut/types";
export { DEFAULT_LUT_STATE } from "./lut/types";
export { parseCube } from "./lut/parseCube";
export { parse3dl } from "./lut/parse3dl";
export { exportCube } from "./lut/exportCube";
export { getLutStore } from "./lut/LutStore";
export { useLuts } from "./lut/useLuts";
export { BUILTIN_LUTS, LUT_CATEGORIES } from "./lut/presets";

export type { ColorSpaceId, ColorSpace } from "./color/spaces";
export { COLOR_SPACES, isP3Supported } from "./color/spaces";

export type { CaptureMetadata } from "./metadata/schema";
export { PROCESSING_VERSION, emptyMetadata } from "./metadata/schema";
export { MetadataStore } from "./metadata/sidecar";

export type { AIModule, AIModuleId } from "./ai/types";
export { aiRegistry } from "./ai/registry";

export type { Job, JobKind, JobStatus } from "./export/CaptureQueue";
export { getCaptureQueue } from "./export/CaptureQueue";
export { useCaptureQueue } from "./export/useCaptureQueue";
export { encodeCanvas, formatFilename } from "./export/encoders";
export type { ImageFormat, VideoFormat, EncodeOptions } from "./export/encoders";

export { perfMonitor } from "./diagnostics/PerfMonitor";
export type { PerfSnapshot } from "./diagnostics/PerfMonitor";
export { usePerfMonitor } from "./diagnostics/usePerfMonitor";

// Milestone 3 — Computational photography engine.
export * from "./computational";

// Milestone 5 — AI Creative Studio.
export * from "./studio";
