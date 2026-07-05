// Wave C2 — AI processing layer contracts.
// Modules registered here can be enabled from the AI panel. Implementations
// are pluggable — this wave ships the interface + stubs; real models later.

export type AIModuleId =
  | "noise-reduce"
  | "upscale"
  | "portrait-enhance"
  | "sky-recovery"
  | "reflection-removal"
  | "object-removal"
  | "color-matching"
  | "scene-enhance"
  // Milestone 3 — future computational modules (plug-in stubs).
  | "deblur"
  | "sharpen-ai"
  | "wb-ai"
  | "skin-tone"
  | "sky-replace"
  | "relight"
  | "bg-replace"
  | "generative-fill"
  | "video-stabilize"
  | "frame-interpolation"
  | "segment-portrait"
  | "hair-refine"
  | "depth-estimate"
  | "bokeh-simulate";

export type AIRunInput = {
  bitmap: ImageBitmap | HTMLCanvasElement | HTMLVideoElement;
  width: number;
  height: number;
  hints?: Record<string, unknown>;
};

export type AIRunOutput = {
  bitmap?: ImageBitmap | HTMLCanvasElement;
  metadata?: Record<string, unknown>;
};

export type AIModule = {
  id: AIModuleId;
  label: string;
  description: string;
  /** True when the underlying model is loaded. */
  ready: boolean;
  /** Estimated cost class — used by scheduler for background eligibility. */
  cost: "cheap" | "medium" | "heavy";
  run: (input: AIRunInput) => Promise<AIRunOutput>;
};
