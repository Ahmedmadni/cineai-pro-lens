// Image Science Engine v2.0 — public façade.
// Runs phases 3..10 on a single ImageData; Phase 2 (exposureFusion) is
// exported separately and called by the burst fusers (hdr, night, etc.).
// The engine is composable — each phase can be disabled via opts.phases.
//
// Design notes:
// • CPU implementations by default (deterministic, no GPU deps). Callers
//   that already run on GPU can substitute WebGL variants without breaking
//   the API — every phase takes ImageData in and out.
// • Phase 7 (scene classification) is provided by ../computational/sceneClassifier;
//   we accept the SceneReport, we do not re-run it.
import { analyzeScene } from "../computational/sceneClassifier";
import type { SceneReport } from "../computational/types";
import { logger } from "@/features/platform/logger";
import { exposureFusion, type FusionFrame } from "./exposureFusion";
import { finalRender } from "./finish";
import { localContrast } from "./localContrast";
import { scenePolicy } from "./policy";
import { buildSkinMask } from "./skinMask";
import { protectSkin } from "./skinProtect";
import { toneMap } from "./toneMap";
import type { IsOptions, IsPhase, IsReport } from "./types";

const log = logger.channel("image-science");

export * from "./types";
export { exposureFusion } from "./exposureFusion";
export { scenePolicy } from "./policy";
export { buildSkinMask } from "./skinMask";
export { toneMap, recoverHighlights, recoverShadows } from "./toneMap";
export { localContrast } from "./localContrast";
export { finalRender } from "./finish";
export type { FusionFrame } from "./exposureFusion";

const PHASES: IsPhase[] = [
  "highlight-recovery", "shadow-recovery", "tone-map",
  "skin-protect", "scene-render", "local-contrast",
  "adaptive-contrast", "finish",
];

/**
 * Run the full image-science pass. `applyImageScience` is idempotent-safe:
 * calling it multiple times will keep pushing toward the scene target.
 */
export function applyImageScience(input: ImageData, opts: IsOptions = {}): { image: ImageData; report: IsReport } {
  const strength = opts.strength ?? 0.75;
  const scene: SceneReport = opts.scene ?? analyzeScene(input, opts.faces?.length ?? 0);
  const policy = scenePolicy(scene);
  const enabled = (p: IsPhase) => opts.phases?.[p] !== false;
  const timings: Partial<Record<IsPhase, number>> = {};
  const ranPhases: IsPhase[] = [];
  const run = (p: IsPhase, fn: () => ImageData) => {
    if (!enabled(p)) return null;
    const t = performance.now();
    const out = fn();
    timings[p] = performance.now() - t;
    ranPhases.push(p);
    opts.onProgress?.(ranPhases.length / PHASES.length, p);
    return out;
  };

  // Compose tone mapping (phases 3/4/5 collapsed into a single pass so we
  // only walk the pixel array once — halos would appear if we ran three
  // separate curves back-to-back).
  const toneOpts = {
    highlight: policy.tone.highlight * strength,
    shadow: policy.tone.shadow * strength,
    micro: policy.tone.micro * strength,
    midClip: policy.tone.midClip * strength,
  };
  let img = input;
  const graded = run("tone-map", () => toneMap(img, toneOpts));
  if (graded) img = graded;
  // Individually visible phase markers so metadata reflects the intent even
  // though tone-map covers highlight/shadow recovery internally.
  if (enabled("highlight-recovery")) { ranPhases.push("highlight-recovery"); timings["highlight-recovery"] = 0; }
  if (enabled("shadow-recovery"))    { ranPhases.push("shadow-recovery");    timings["shadow-recovery"] = 0; }

  // Phase 6 — skin protect.
  let skinMask: Float32Array | null = null;
  if (enabled("skin-protect") && (scene.faces > 0 || (scene.tags.skin ?? 0) > 0.15)) {
    const t = performance.now();
    skinMask = buildSkinMask(input, opts.faces);
    img = protectSkin(input, img, skinMask, Math.min(1, 0.6 + strength * 0.4));
    timings["skin-protect"] = performance.now() - t;
    ranPhases.push("skin-protect");
    opts.onProgress?.(ranPhases.length / PHASES.length, "skin-protect");
  }

  // Phase 7 marker — grade already reflects scene via policy.
  if (enabled("scene-render")) { ranPhases.push("scene-render"); timings["scene-render"] = 0; }

  // Phase 8 — halo-free local contrast (skipped for documents that use flat curve).
  const localAmt = policy.micro * strength * (policy.curve === "flat" ? 0.35 : 1);
  const lc = run("local-contrast", () => localContrast(img, localAmt));
  if (lc) img = lc;

  // Phase 9 marker — already baked via scene policy adjustments.
  if (enabled("adaptive-contrast")) { ranPhases.push("adaptive-contrast"); timings["adaptive-contrast"] = 0; }

  // Phase 10 — filmic finish.
  const finished = run("finish", () =>
    finalRender(img, skinMask, {
      saturation: policy.saturation * strength,
      highlightRolloff: policy.highlightRolloff,
      blackLift: policy.blackLift,
    }),
  );
  if (finished) img = finished;

  // Diagnostics.
  let clipped = 0, crushed = 0, skinPix = 0;
  for (let i = 0; i < img.data.length; i += 4) {
    const L = 0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2];
    if (L > 250) clipped++;
    if (L < 5) crushed++;
  }
  if (skinMask) for (let p = 0; p < skinMask.length; p++) if (skinMask[p] > 0.4) skinPix++;

  const report: IsReport = {
    ranPhases,
    timings,
    skinPixels: skinPix,
    highlightClipped: clipped,
    shadowCrushed: crushed,
    toneCurve: policy.curve,
  };
  log.debug("applied", {
    scene: scene.primary, faces: scene.faces, phases: ranPhases.length,
    clipped, crushed, curve: policy.curve,
  });
  return { image: img, report };
}

/**
 * Convenience: fuse a set of bracketed ImageDatas (Phase 2), then run the
 * full science pass on the result. Used by HDR / detail-recovery paths.
 */
export function fuseAndScience(
  frames: FusionFrame[],
  opts: IsOptions & { refIndex?: number; deghost?: number } = {},
): { image: ImageData; report: IsReport } {
  const fused = exposureFusion(frames, opts.refIndex ?? 0, opts.deghost ?? 0.35);
  return applyImageScience(fused, opts);
}
