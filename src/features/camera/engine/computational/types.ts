// Milestone 3 — Computational photography contracts.
// A "burst" is an ordered list of frames captured back-to-back from the same
// source. Every computational mode (HDR, night, super-res, motion freeze)
// consumes a Burst and produces a single fused Frame plus metadata.

export type Frame = {
  bitmap: ImageBitmap | HTMLCanvasElement;
  width: number;
  height: number;
  /** Relative exposure bias in stops (0 = metered). */
  ev: number;
  /** Capture timestamp (performance.now). */
  t: number;
};

export type Burst = {
  id: string;
  frames: Frame[];
  createdAt: number;
  /** Original video source dimensions. */
  width: number;
  height: number;
};

export type FusionMode =
  | "smart-hdr"
  | "night"
  | "super-res"
  | "detail-recovery"
  | "motion-freeze";

export type FusionOptions = {
  mode: FusionMode;
  /** 0..1 strength for shadow/highlight recovery, noise reduction, etc. */
  strength?: number;
  /** Enable ghost/motion suppression. */
  deghost?: boolean;
  /** Enable post-fusion sharpening. */
  sharpen?: boolean;
  /** Super-resolution factor (1, 2 or 4). */
  scale?: 1 | 2 | 4;
  /** Progress callback 0..1. */
  onProgress?: (p: number, label: string) => void;
  /** Cancellation signal — checked between stages. */
  signal?: AbortSignal;
};

export type FusionResult = {
  canvas: HTMLCanvasElement;
  blob: Blob;
  metadata: FusionMetadata;
};

export type FusionMetadata = {
  mode: FusionMode;
  frameCount: number;
  totalMs: number;
  stages: Record<string, number>;
  alignment: { maxOffsetPx: number; rejected: number };
  quality?: QualityScore;
  aiModules?: string[];
};

export type QualityScore = {
  overall: number; // 0..100
  sharpness: number;
  motionBlur: number;
  noise: number;
  exposure: number;
  composition: number;
  focus: number;
  dynamicRange: number;
  faceQuality: number;
  suggestions: string[];
};

export type SceneTag =
  | "sky" | "skin" | "food" | "animal" | "plant" | "document"
  | "car" | "building" | "sunset" | "night" | "portrait" | "unknown";

export type SceneReport = {
  primary: SceneTag;
  tags: Partial<Record<SceneTag, number>>; // confidence 0..1
  lowLight: boolean;
  highContrast: boolean;
  motion: number; // 0..1
  faces: number;
};
