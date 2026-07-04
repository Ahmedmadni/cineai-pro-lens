// Wave C2 — Pipeline core types.
// Every capture flows through an ordered list of named stages. Stages are
// pure(-ish) transforms over a shared FrameContext, allowing any stage to
// be replaced, disabled or reordered without touching neighbours.

export type StageId =
  | "sensor"
  | "buffer"
  | "lensCorrection"
  | "noiseReduction"
  | "exposure"
  | "whiteBalance"
  | "colorSpace"
  | "gpuFilter"
  | "lut"
  | "ai"
  | "overlay"
  | "preview"
  | "encoder"
  | "storage";

export type PipelineMode = "preview" | "capture";

/** Everything a stage may read or mutate as a frame travels the pipeline. */
export type FrameContext = {
  id: string;
  mode: PipelineMode;
  createdAt: number;
  width: number;
  height: number;
  /** Source (video element, canvas, image bitmap...) — stage-specific. */
  source: CanvasImageSource | null;
  /** Optional intermediate bitmap after CPU stages. */
  bitmap: ImageBitmap | null;
  /** Optional encoded output produced by the encoder stage. */
  blob: Blob | null;
  /** Free-form metadata written by any stage; persisted at end of pipeline. */
  metadata: Record<string, unknown>;
  /** Per-stage timings written by the manager. */
  timings: Partial<Record<StageId, number>>;
  /** Cancellation flag — checked between stages. */
  cancelled: boolean;
};

export type Stage = {
  id: StageId;
  enabled: boolean;
  /** Higher number → runs later. Defaults to canonical order. */
  order: number;
  run: (ctx: FrameContext) => Promise<void> | void;
};

export const CANONICAL_ORDER: StageId[] = [
  "sensor", "buffer", "lensCorrection", "noiseReduction",
  "exposure", "whiteBalance", "colorSpace", "gpuFilter",
  "lut", "ai", "overlay", "preview", "encoder", "storage",
];
