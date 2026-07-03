// Wave C1 — parametric filter definition applied by the WebGL engine.
export type FilterParams = {
  intensity: number;    // 0..1.5   blend of filter over original
  temperature: number;  // -1..1    warm(+)/cool(-)
  tint: number;         // -1..1    green(-)/magenta(+)
  contrast: number;     // -1..1
  highlights: number;   // -1..1
  shadows: number;      // -1..1
  saturation: number;   // -1..1
  vibrance: number;     // -1..1
  fade: number;         // 0..1     lifted-blacks fade
  grain: number;        // 0..1
  bloom: number;        // 0..1
  halation: number;     // 0..1     warm bloom in highlights
  softness: number;     // 0..1     lens softness
  hueShift: number;     // -180..180 degrees
  splitShadow: [number, number, number];    // rgb 0..1
  splitHighlight: [number, number, number]; // rgb 0..1
  splitBalance: number; // 0..1 mix
};

export const DEFAULT_PARAMS: FilterParams = {
  intensity: 1,
  temperature: 0, tint: 0,
  contrast: 0, highlights: 0, shadows: 0,
  saturation: 0, vibrance: 0,
  fade: 0, grain: 0, bloom: 0, halation: 0, softness: 0,
  hueShift: 0,
  splitShadow: [0, 0, 0], splitHighlight: [0, 0, 0], splitBalance: 0.5,
};

export function mergeParams(base: Partial<FilterParams>): FilterParams {
  return { ...DEFAULT_PARAMS, ...base };
}
