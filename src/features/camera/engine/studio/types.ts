// Milestone 5 — AI Creative Studio type contracts.
// Every operation flows through a common Task shape so the queue, UI and
// prompt workspace can share one execution model.

export type StudioDomain = "photo" | "video" | "grade" | "creator" | "reel" | "batch" | "prompt";

export type PhotoOpId =
  | "object-removal" | "person-removal" | "reflection-removal" | "shadow-removal"
  | "sky-replacement" | "background-replacement" | "skin-enhance" | "face-relight"
  | "portrait-cleanup" | "ai-sharpen" | "ai-upscale" | "ai-denoise"
  | "color-recovery" | "detail-recovery";

export type VideoOpId =
  | "auto-cut" | "silence-removal" | "smart-highlights" | "scene-detection"
  | "object-tracking" | "auto-reframe" | "ai-stabilize" | "motion-cleanup"
  | "auto-captions" | "speaker-detection" | "audio-cleanup";

export type GradeOpId =
  | "scene-aware" | "film-emulation" | "match-image" | "match-video"
  | "ai-exposure" | "ai-wb" | "ai-skin-tone" | "cinematic-suggest";

export type CreatorOpId =
  | "instagram-caption" | "tiktok-description" | "youtube-title"
  | "hashtags" | "thumbnail-suggest" | "seo-keywords"
  | "short-summary" | "marketing-copy";

export type ReelPlatform = "tiktok" | "reels" | "shorts";

export type BatchOpId =
  | "batch-filter" | "batch-lut" | "batch-resize" | "batch-export"
  | "batch-enhance" | "batch-watermark" | "batch-metadata";

export type StudioOpId = PhotoOpId | VideoOpId | GradeOpId | CreatorOpId | BatchOpId | "reel-generate" | "prompt";

export type StudioParams = Record<string, unknown>;

export type StudioTaskInput = {
  id: StudioOpId;
  domain: StudioDomain;
  label: string;
  targets: StudioTarget[];
  params?: StudioParams;
  nonDestructive?: boolean;
};

export type StudioTarget = {
  id: string;
  kind: "photo" | "video" | "text";
  url?: string;
  blob?: Blob;
  meta?: Record<string, unknown>;
};

export type StudioResult = {
  taskId: string;
  opId: StudioOpId;
  outputs: StudioTarget[];
  logs: string[];
  metadata: Record<string, unknown>;
  createdAt: number;
};

export type StudioRunReport = (progress: number, note?: string) => void;

export type StudioModule = {
  id: StudioOpId;
  domain: StudioDomain;
  label: string;
  description: string;
  ready: boolean;
  cost: "cheap" | "medium" | "heavy";
  run: (task: StudioTaskInput, report: StudioRunReport, signal: AbortSignal) => Promise<StudioResult>;
};
