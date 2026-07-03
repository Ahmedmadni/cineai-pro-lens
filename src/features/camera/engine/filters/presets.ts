// Wave C1 — map existing filter ids to parametric presets so both CSS + WebGL
// engines can drive the same catalog. Values are handcrafted to visually match
// the original CSS filters while unlocking per-param tuning.
import type { FilterParams } from "./types";
import { mergeParams } from "./types";

const P = (o: Partial<FilterParams>): FilterParams => mergeParams(o);

export const FILTER_PARAM_PRESETS: Record<string, FilterParams> = {
  none: P({ intensity: 0 }),

  // Cinematic
  hollywood:    P({ contrast: 0.15, saturation: 0.2, temperature: 0.15, halation: 0.15 }),
  netflix:      P({ contrast: 0.2, saturation: -0.15, temperature: -0.2, shadows: -0.05, fade: 0.05 }),
  "teal-orange":P({ contrast: 0.12, saturation: 0.4, splitShadow: [0.05, 0.35, 0.45], splitHighlight: [0.85, 0.55, 0.25], splitBalance: 0.55 }),
  "dark-cinema":P({ contrast: 0.3, highlights: -0.1, shadows: -0.15, saturation: -0.25, fade: 0.02 }),
  blade:        P({ contrast: 0.35, saturation: 0.45, temperature: 0.25, halation: 0.25, shadows: -0.15 }),
  nolan:        P({ contrast: 0.25, saturation: -0.2, temperature: -0.05 }),

  // Film
  kodak:        P({ temperature: 0.2, saturation: 0.25, contrast: 0.1, grain: 0.1 }),
  fuji:         P({ saturation: 0.2, contrast: 0.08, temperature: -0.08, vibrance: 0.15 }),
  portra:       P({ saturation: 0.1, contrast: 0.05, temperature: 0.12, grain: 0.06 }),
  ektar:        P({ saturation: 0.45, contrast: 0.15, vibrance: 0.2 }),
  ilford:       P({ saturation: -1, contrast: 0.15, grain: 0.15 }),
  cinestill:    P({ saturation: 0.2, contrast: 0.1, halation: 0.35, grain: 0.1, temperature: 0.05 }),

  // Portrait
  "soft-skin":  P({ saturation: 0.05, highlights: 0.08, contrast: -0.05, softness: 0.15 }),
  glow:         P({ highlights: 0.15, saturation: 0.1, bloom: 0.25, softness: 0.1 }),
  studio:       P({ contrast: 0.1, saturation: 0.05, highlights: 0.05 }),
  fashion:      P({ contrast: 0.2, saturation: 0.15, vibrance: 0.15 }),

  // BW
  bw:           P({ saturation: -1, contrast: 0.2 }),
  noir:         P({ saturation: -1, contrast: 0.45, shadows: -0.15 }),
  silver:       P({ saturation: -1, contrast: 0.1, highlights: 0.1 }),
  "high-key-bw":P({ saturation: -1, highlights: 0.25, contrast: 0.1 }),
  "low-key-bw": P({ saturation: -1, shadows: -0.25, contrast: 0.35 }),

  // Vintage
  vintage:      P({ temperature: 0.25, saturation: -0.15, fade: 0.15, grain: 0.1 }),
  polaroid:     P({ temperature: 0.15, saturation: 0.1, fade: 0.2, contrast: -0.05 }),
  "70s":        P({ temperature: 0.3, saturation: 0.3, fade: 0.1, grain: 0.12 }),
  faded:        P({ saturation: -0.3, contrast: -0.1, fade: 0.25 }),
  sepia:        P({ saturation: -0.9, temperature: 0.5, tint: 0.1 }),

  // Color grading
  golden:       P({ temperature: 0.4, saturation: 0.35, highlights: 0.1, halation: 0.1 }),
  cyberpunk:    P({ contrast: 0.4, saturation: 0.6, hueShift: 280, halation: 0.2 }),
  mint:         P({ hueShift: 45, saturation: 0.2, highlights: 0.05 }),
  rose:         P({ hueShift: -30, saturation: 0.2, tint: 0.15 }),
  ocean:        P({ hueShift: 180, saturation: 0.3, temperature: -0.2 }),
  sunset:       P({ temperature: 0.45, saturation: 0.4, hueShift: -15, halation: 0.15 }),

  // Cartoon / anime / sketch — approximations
  toon:         P({ contrast: 0.6, saturation: 0.8, vibrance: 0.3 }),
  pop:          P({ contrast: 0.8, saturation: 1.0, vibrance: 0.4 }),
  comic:        P({ contrast: 0.5, saturation: 0.5, vibrance: 0.25 }),
  "anime-bright":P({ saturation: 0.6, highlights: 0.15, contrast: 0.2 }),
  "anime-night":P({ contrast: 0.3, saturation: 0.4, hueShift: 220, shadows: -0.15 }),
  ghibli:       P({ saturation: 0.3, highlights: 0.1, contrast: 0.05, temperature: -0.05 }),
  pencil:       P({ saturation: -1, contrast: 1, highlights: 0.2 }),
  ink:          P({ saturation: -1, contrast: 1.5 }),
  charcoal:     P({ saturation: -1, contrast: 0.8, shadows: -0.1 }),

  // AI
  "ai-enhance": P({ contrast: 0.12, saturation: 0.18, highlights: 0.05, vibrance: 0.15 }),
  "ai-hdr":     P({ contrast: 0.2, saturation: 0.25, highlights: 0.1, shadows: 0.15 }),
  "ai-dream":   P({ saturation: 0.3, bloom: 0.2, fade: 0.1, softness: 0.15 }),
  "ai-night":   P({ highlights: 0.4, shadows: 0.25, saturation: 0.1, grain: 0.08 }),
};

export function getParamsFor(id: string): FilterParams {
  return FILTER_PARAM_PRESETS[id] ?? FILTER_PARAM_PRESETS.none;
}
