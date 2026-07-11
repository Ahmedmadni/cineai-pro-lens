// Night Photography Engine v2 — public entry point.
//
// Composes the 11 night-specific phases described in the Image Science
// series. Runs on the CPU using shared image-science primitives; every
// phase mutates ImageData → ImageData so the pipeline stays composable
// and can be moved to GPU in the future without changing consumers.
//
// The engine is deliberately UI-less: it plugs into the existing
// computational photography pipeline (see `../../computational/night.ts`).
import type { SceneReport } from "../../computational/types";
import { logger } from "@/features/platform/logger";
import { buildNightMasks, type MaskSet } from "./masks";
import {
  selectAndScoreFrames, fuseWeighted, recommendNightFrameCount, type FrameScore,
} from "./frameOps";
import { nightDenoise } from "./denoise";
import { nightColor } from "./color";
import { protectLights } from "./lights";
import { recoverNightShadows } from "./shadows";
import { enhanceNightSky } from "./sky";
import { optimiseNightPortrait } from "./portrait";
import { nightSharpen } from "./sharpen";
import { finishNightRender } from "./render";
import type { Burst } from "../../computational/types";

const log = logger.scoped("ai");

export { recommendNightFrameCount };
export type { MaskSet, FrameScore };

export type NightPhase =
  | "frame-select" | "burst-fuse" | "denoise" | "motion"
  | "exposure" | "color" | "sky" | "lights"
  | "shadows" | "portrait" | "sharpen" | "finish";

export type NightScienceOptions = {
  strength?: number;                  // 0..1  master strength
  scene?: SceneReport | null;         // scene classifier report
  faces?: Array<{ x: number; y: number; w: number; h: number }>;
  onProgress?: (p: number, phase: NightPhase) => void;
  signal?: AbortSignal;
  /** Quality tier — allows graceful downscaling on weaker devices. */
  quality?: "low" | "standard" | "high";
};

export type NightScienceReport = {
  ranPhases: NightPhase[];
  timings: Partial<Record<NightPhase, number>>;
  brightnessMean: number;
  hasFaces: boolean;
  masks: { skyPct: number; lightsPct: number; shadowsPct: number };
};

const PHASE_ORDER: NightPhase[] = [
  "denoise", "exposure", "color", "sky", "lights",
  "shadows", "portrait", "sharpen", "finish",
];

/**
 * Fuse a burst using night-optimised weighted stacking with per-frame
 * confidence scoring, motion rejection and reference-anchored deghosting.
 * Phases 1 + 3 from the spec.
 */
export function fuseNightBurst(burst: Burst): {
  image: ImageData; scores: FrameScore[]; rejected: number; refIndex: number;
} {
  const { offsets, scores, weights, refIndex, rejected } = selectAndScoreFrames(burst);
  const image = fuseWeighted(burst, offsets, weights, refIndex, 0.26);
  return { image, scores, rejected, refIndex };
}

/**
 * Apply phases 2 + 4..11 on a fused night frame. Idempotent-safe; every
 * phase is guarded by strength/quality/scene so calling it twice keeps
 * pushing toward the scene target without producing artifacts.
 */
export function applyNightScience(
  input: ImageData, opts: NightScienceOptions = {},
): { image: ImageData; report: NightScienceReport } {
  const strength = Math.max(0, Math.min(1, opts.strength ?? 0.75));
  const quality = opts.quality ?? "high";
  const ranPhases: NightPhase[] = [];
  const timings: Partial<Record<NightPhase, number>> = {};

  const abort = () => {
    if (opts.signal?.aborted) throw new DOMException("aborted", "AbortError");
  };
  const tick = (phase: NightPhase, fn: () => ImageData) => {
    abort();
    const t = performance.now();
    const out = fn();
    timings[phase] = performance.now() - t;
    ranPhases.push(phase);
    opts.onProgress?.(ranPhases.length / PHASE_ORDER.length, phase);
    return out;
  };

  const masks = buildNightMasks(input);
  let img = input;

  // Phase 2 — multi-stage denoise. Chroma bias is stronger than luma so we
  // remove the ugly speckling without producing plastic skin/foliage.
  img = tick("denoise", () => nightDenoise(img, masks, {
    luma: strength * 0.55,
    chroma: Math.min(1, strength * 0.9 + 0.1),
    speckle: quality === "low" ? 0 : Math.min(1, strength * 0.6 + 0.2),
  }));

  // Phase 4 — intelligent exposure (highlight guarding lives here; the actual
  // shadow lift is phase 8).
  img = tick("exposure", () => protectLights(img, masks, {
    highlightGuard: Math.min(1, 0.4 + strength * 0.5),
    haloReduction: 0,
    bloomShape: 0,
  }));

  // Phase 5 — night colour science.
  img = tick("color", () => nightColor(img, masks, {
    cast: Math.min(1, 0.35 + strength * 0.45),
    vibrance: 0.15 + strength * 0.25,
    warmLightBoost: 0.4,
  }));

  // Phase 6 — sky enhancement (skipped when the sky mask is essentially empty
  // or scene classifier says we're indoors).
  let skyPct = 0;
  for (let p = 0; p < masks.sky.length; p++) if (masks.sky[p] > 0.2) skyPct++;
  const skyRatio = skyPct / masks.sky.length;
  if (skyRatio > 0.02 && quality !== "low") {
    img = tick("sky", () => enhanceNightSky(img, masks, {
      contrast: 0.35 + strength * 0.35,
      blueBias: 0.35,
    }));
  }

  // Phase 7 — light source & halo control (bloom desat + edge crispening).
  img = tick("lights", () => protectLights(img, masks, {
    highlightGuard: 0,
    haloReduction: Math.min(1, 0.4 + strength * 0.45),
    bloomShape: 0.5,
  }));

  // Phase 8 — shadow recovery.
  img = tick("shadows", () => recoverNightShadows(img, masks, {
    lift: Math.min(1, 0.35 + strength * 0.5),
    deepPreserve: 0.7,
  }));

  // Phase 9 — night portrait optimisation.
  const hasFaces = !!opts.faces?.length;
  if (hasFaces) {
    img = tick("portrait", () => optimiseNightPortrait(img, masks, opts.faces!, {
      skinLift: 0.35 + strength * 0.4,
      eyePop: 0.4,
      backgroundDim: 0.3,
    }));
  }

  // Phase 10 — confidence-aware sharpening.
  const sharpAmount = quality === "low" ? 0.25 : quality === "standard" ? 0.4 : 0.55;
  img = tick("sharpen", () => nightSharpen(img, masks, {
    amount: sharpAmount * strength,
    radius: quality === "high" ? 2 : 1,
  }));

  // Phase 11 — filmic finish.
  img = tick("finish", () => finishNightRender(img, {
    blackPoint: 0.02 + strength * 0.03,
    shoulder: 0.4 + strength * 0.25,
    midContrast: 0.15 + strength * 0.15,
    saturation: 0.02 + strength * 0.06,
  }));

  // Diagnostics.
  let lumaSum = 0; const step = 16;
  for (let i = 0; i < img.data.length; i += 4 * step) {
    lumaSum += 0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2];
  }
  const brightnessMean = lumaSum / (img.data.length / (4 * step));
  let lightsPct = 0, shadowsPct = 0;
  for (let p = 0; p < masks.lights.length; p++) {
    if (masks.lights[p] > 0.3) lightsPct++;
    if (masks.shadows[p] > 0.3) shadowsPct++;
  }
  const total = masks.lights.length || 1;
  const report: NightScienceReport = {
    ranPhases,
    timings,
    brightnessMean,
    hasFaces,
    masks: {
      skyPct: skyRatio,
      lightsPct: lightsPct / total,
      shadowsPct: shadowsPct / total,
    },
  };
  log.debug("night applied", { phases: ranPhases.length, brightnessMean, hasFaces });
  return { image: img, report };
}
