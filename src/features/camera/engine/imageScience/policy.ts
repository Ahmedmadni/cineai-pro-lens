// Phases 7 + 9 — scene-aware tone/contrast policy.
// Maps a SceneReport into concrete tone-map / render / contrast parameters,
// so every scene gets a dedicated grade without new UI switches.
import type { SceneReport, SceneTag } from "../computational/types";
import type { ToneOptions } from "./toneMap";

export type ScenePolicy = {
  label: string;
  tone: ToneOptions;
  micro: number;                // local-contrast boost
  saturation: number;           // final saturation delta
  highlightRolloff: number;     // filmic shoulder compression
  blackLift: number;            // toe lift
  curve: "flat" | "natural" | "cinematic" | "punchy";
};

const BASE: ScenePolicy = {
  label: "natural",
  tone: { highlight: 0.55, shadow: 0.45, micro: 0.25, midClip: 0.35 },
  micro: 0.3, saturation: 0.08, highlightRolloff: 0.25, blackLift: 0.02,
  curve: "natural",
};

const PRESETS: Partial<Record<SceneTag, Partial<Omit<ScenePolicy, "tone">> & { tone?: Partial<ToneOptions> }>> = {
  portrait: {
    label: "portrait",
    tone: { highlight: 0.7, shadow: 0.55, micro: 0.15, midClip: 0.25 },
    micro: 0.2, saturation: 0.02, highlightRolloff: 0.35, blackLift: 0.03,
    curve: "cinematic",
  },
  skin: { // treated same as portrait for mixed scenes
    tone: { highlight: 0.65, shadow: 0.5, micro: 0.15, midClip: 0.25 },
    saturation: 0.03, highlightRolloff: 0.3,
  },
  sky: {
    tone: { highlight: 0.85, shadow: 0.3, micro: 0.3, midClip: 0.4 },
    saturation: 0.12, highlightRolloff: 0.45, curve: "punchy",
  },
  sunset: {
    label: "sunset",
    tone: { highlight: 0.75, shadow: 0.4, micro: 0.35, midClip: 0.45 },
    micro: 0.35, saturation: 0.18, highlightRolloff: 0.4, blackLift: 0.04,
    curve: "cinematic",
  },
  night: {
    label: "night",
    tone: { highlight: 0.35, shadow: 0.85, micro: 0.2, midClip: 0.5 },
    micro: 0.15, saturation: 0.05, highlightRolloff: 0.15, blackLift: 0.08,
    curve: "flat",
  },
  plant: {
    tone: { highlight: 0.55, shadow: 0.5, micro: 0.35, midClip: 0.4 },
    micro: 0.4, saturation: 0.15, curve: "punchy",
  },
  food: {
    tone: { highlight: 0.5, shadow: 0.5, micro: 0.4, midClip: 0.45 },
    micro: 0.45, saturation: 0.2, highlightRolloff: 0.3, curve: "punchy",
  },
  document: {
    tone: { highlight: 0.4, shadow: 0.55, micro: 0.55, midClip: 0.6 },
    micro: 0.6, saturation: -0.15, highlightRolloff: 0.15, blackLift: 0.0,
    curve: "flat",
  },
  building: {
    tone: { highlight: 0.7, shadow: 0.5, micro: 0.4, midClip: 0.4 },
    micro: 0.4, saturation: 0.06, highlightRolloff: 0.3,
  },
  animal: {
    tone: { highlight: 0.55, shadow: 0.55, micro: 0.35, midClip: 0.35 },
    micro: 0.35, saturation: 0.1,
  },
  car: {
    tone: { highlight: 0.75, shadow: 0.4, micro: 0.35, midClip: 0.4 },
    saturation: 0.1, highlightRolloff: 0.35,
  },
};

type PolicyPatch = Partial<Omit<ScenePolicy, "tone">> & { tone?: Partial<ToneOptions> };

function merge(a: ScenePolicy, b: PolicyPatch): ScenePolicy {
  return {
    ...a, ...b,
    tone: { ...a.tone, ...(b.tone ?? {}) },
  };
}

export function scenePolicy(scene: SceneReport | null | undefined): ScenePolicy {
  if (!scene) return BASE;
  let p: ScenePolicy = BASE;
  const preset = PRESETS[scene.primary];
  if (preset) p = merge(p, preset);
  // Adaptive contrast (Phase 9) — bend curve by light + backlight signals.
  if (scene.lowLight) {
    p = merge(p, {
      tone: { shadow: Math.min(1, p.tone.shadow + 0.15), highlight: Math.max(0, p.tone.highlight - 0.1) },
      micro: Math.max(0, p.micro - 0.1),
      blackLift: Math.min(0.12, p.blackLift + 0.03),
    });
  }
  if (scene.highContrast) {
    p = merge(p, {
      tone: {
        highlight: Math.min(1, p.tone.highlight + 0.15),
        shadow: Math.min(1, p.tone.shadow + 0.15),
      },
      highlightRolloff: Math.min(0.6, p.highlightRolloff + 0.1),
    });
  }
  if (scene.faces > 0) {
    // Face-aware HDR bias: protect faces from crushed shadows.
    p = merge(p, {
      tone: { shadow: Math.min(1, p.tone.shadow + 0.1) },
      saturation: Math.max(-0.2, p.saturation - 0.03),
    });
  }
  return p;
}
