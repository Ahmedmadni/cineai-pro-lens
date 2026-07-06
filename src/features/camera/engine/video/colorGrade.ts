// Milestone 4 — Professional color grading controls.
// Feeds the existing WebGL filter engine via extended params. New sliders
// (exposure/contrast/highlights/shadows/whites/blacks/vibrance/tint/hue/
// splitToning/grain/bloom/halation/vignette/lensDistortion) map directly
// to shader uniforms exposed by WebGLFilterRenderer.

export type ColorGrade = {
  exposure: number;      // stops -3..+3
  contrast: number;      // -1..+1
  highlights: number;    // -1..+1
  shadows: number;       // -1..+1
  whites: number;        // -1..+1
  blacks: number;        // -1..+1
  temperature: number;   // kelvin offset -1..+1 (relative)
  tint: number;          // -1..+1 (green<->magenta)
  saturation: number;    // -1..+1
  vibrance: number;      // -1..+1
  hueShift: number;      // -180..+180 degrees
  splitShadow: [number, number, number];    // 0..1 rgb tint for shadows
  splitHighlight: [number, number, number]; // 0..1 rgb tint for highlights
  grain: number;         // 0..1
  bloom: number;         // 0..1
  halation: number;      // 0..1
  vignette: number;      // 0..1
  lensDistortion: number; // -1..+1
};

export const NEUTRAL_GRADE: ColorGrade = {
  exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0,
  temperature: 0, tint: 0, saturation: 0, vibrance: 0, hueShift: 0,
  splitShadow: [0, 0, 0], splitHighlight: [0, 0, 0],
  grain: 0, bloom: 0, halation: 0, vignette: 0, lensDistortion: 0,
};

/** Merge a grade over the base filter params passed to WebGLFilterRenderer. */
export function mergeGradeIntoParams<T extends Record<string, unknown>>(base: T, g: Partial<ColorGrade>): T {
  return { ...base, ...g } as T;
}
