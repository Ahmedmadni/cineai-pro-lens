// Image Science Engine v2.0 — shared contracts.
// Every phase operates on a linear-ish ImageData (sRGB 8-bit) and returns
// a new ImageData. Modules are independently swappable; the pipeline
// composes them based on a SceneReport-driven policy.
import type { SceneReport } from "../computational/types";

export type IsPhase =
  | "smart-hdr"          // Phase 1
  | "exposure-fusion"    // Phase 2 (burst-only; no-op on single ImageData)
  | "highlight-recovery" // Phase 3
  | "shadow-recovery"    // Phase 4
  | "tone-map"           // Phase 5
  | "skin-protect"       // Phase 6
  | "scene-render"       // Phase 7
  | "local-contrast"     // Phase 8
  | "adaptive-contrast"  // Phase 9
  | "finish";            // Phase 10

export type IsOptions = {
  /** 0..1 master strength applied to every phase. */
  strength?: number;
  /** Optional scene report from the classifier — drives per-phase policy. */
  scene?: SceneReport | null;
  /** Face rectangles in image pixels, if available. */
  faces?: Array<{ x: number; y: number; w: number; h: number }>;
  /** Explicit phase overrides. If unset, the policy decides. */
  phases?: Partial<Record<IsPhase, boolean>>;
  /** Progress callback. */
  onProgress?: (p: number, phase: IsPhase) => void;
  /** Cancellation. */
  signal?: AbortSignal;
};

export type IsReport = {
  ranPhases: IsPhase[];
  timings: Partial<Record<IsPhase, number>>;
  skinPixels: number;
  highlightClipped: number;
  shadowCrushed: number;
  toneCurve: "flat" | "natural" | "cinematic" | "punchy";
};
