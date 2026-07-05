// Milestone 3 — Lens simulation presets.
// Descriptions consumed by the WebGL filter engine and the portrait module.
export type LensPresetId =
  | "35mm" | "50mm" | "85mm" | "135mm"
  | "anamorphic" | "vintage" | "cinemaPrime";

export type LensPreset = {
  id: LensPresetId;
  label: string;
  focalLength: number;   // mm equivalent
  aperture: number;      // f-stop
  /** 0..1 barrel (+) / pincushion (-) distortion. */
  distortion: number;
  /** 0..1 chromatic aberration amount. */
  chromaticAberration: number;
  bloom: number;
  halation: number;
  /** 0..1 lens breathing on focus change. */
  breathing: number;
  bokeh: {
    shape: "circular" | "cat-eye" | "swirl" | "hexagonal";
    softness: number;
    highlight: number;
  };
  focusFalloff: number; // 0..1 how quickly OOF areas soften
  characterCurve: [number, number, number]; // r/g/b tint bias -0.1..+0.1
};

export const LENS_PRESETS: LensPreset[] = [
  { id: "35mm", label: "35mm Documentary", focalLength: 35, aperture: 1.8,
    distortion: 0.06, chromaticAberration: 0.05, bloom: 0.05, halation: 0.03,
    breathing: 0.1, bokeh: { shape: "circular", softness: 0.5, highlight: 0.3 },
    focusFalloff: 0.35, characterCurve: [0, 0, 0] },
  { id: "50mm", label: "50mm Standard", focalLength: 50, aperture: 1.4,
    distortion: 0.02, chromaticAberration: 0.03, bloom: 0.08, halation: 0.05,
    breathing: 0.05, bokeh: { shape: "circular", softness: 0.7, highlight: 0.5 },
    focusFalloff: 0.5, characterCurve: [0.01, 0, -0.01] },
  { id: "85mm", label: "85mm Portrait", focalLength: 85, aperture: 1.2,
    distortion: 0, chromaticAberration: 0.02, bloom: 0.1, halation: 0.07,
    breathing: 0.03, bokeh: { shape: "cat-eye", softness: 0.85, highlight: 0.7 },
    focusFalloff: 0.75, characterCurve: [0.02, 0.005, -0.02] },
  { id: "135mm", label: "135mm Telephoto", focalLength: 135, aperture: 2.0,
    distortion: -0.02, chromaticAberration: 0.015, bloom: 0.06, halation: 0.04,
    breathing: 0.02, bokeh: { shape: "circular", softness: 0.9, highlight: 0.8 },
    focusFalloff: 0.85, characterCurve: [0, 0, 0] },
  { id: "anamorphic", label: "Anamorphic 2.39", focalLength: 40, aperture: 2.8,
    distortion: 0.1, chromaticAberration: 0.08, bloom: 0.25, halation: 0.2,
    breathing: 0.1, bokeh: { shape: "cat-eye", softness: 0.8, highlight: 0.9 },
    focusFalloff: 0.6, characterCurve: [-0.02, 0, 0.03] },
  { id: "vintage", label: "Vintage 60s", focalLength: 55, aperture: 2.0,
    distortion: 0.05, chromaticAberration: 0.12, bloom: 0.2, halation: 0.25,
    breathing: 0.15, bokeh: { shape: "swirl", softness: 0.6, highlight: 0.6 },
    focusFalloff: 0.55, characterCurve: [0.04, 0.02, -0.03] },
  { id: "cinemaPrime", label: "Cinema Prime T1.5", focalLength: 50, aperture: 1.5,
    distortion: 0, chromaticAberration: 0.01, bloom: 0.15, halation: 0.1,
    breathing: 0.02, bokeh: { shape: "circular", softness: 0.95, highlight: 0.9 },
    focusFalloff: 0.9, characterCurve: [0, 0.005, 0] },
];

export function getLensPreset(id: LensPresetId) {
  return LENS_PRESETS.find((l) => l.id === id) ?? LENS_PRESETS[1];
}
