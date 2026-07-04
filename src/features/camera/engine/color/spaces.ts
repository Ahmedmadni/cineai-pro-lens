// Wave C2 — Color management primitives.
// Data-only descriptors + tiny conversion helpers. The shader consumes an
// enum uniform; heavy conversion (ICC / matrix chains) lives here for future
// CPU stages and metadata.

export type ColorSpaceId = "sRGB" | "DisplayP3" | "Rec709";

export type ColorSpace = {
  id: ColorSpaceId;
  label: string;
  gamma: number;
  primaries: { r: [number, number]; g: [number, number]; b: [number, number] };
  whitePoint: [number, number];
  hdr: boolean;
};

export const COLOR_SPACES: Record<ColorSpaceId, ColorSpace> = {
  sRGB: {
    id: "sRGB", label: "sRGB", gamma: 2.2,
    primaries: { r: [0.64, 0.33], g: [0.30, 0.60], b: [0.15, 0.06] },
    whitePoint: [0.3127, 0.3290], hdr: false,
  },
  DisplayP3: {
    id: "DisplayP3", label: "Display P3", gamma: 2.2,
    primaries: { r: [0.68, 0.32], g: [0.265, 0.69], b: [0.15, 0.06] },
    whitePoint: [0.3127, 0.3290], hdr: false,
  },
  Rec709: {
    id: "Rec709", label: "Rec. 709", gamma: 2.4,
    primaries: { r: [0.64, 0.33], g: [0.30, 0.60], b: [0.15, 0.06] },
    whitePoint: [0.3127, 0.3290], hdr: false,
  },
};

/** Detect if the browser can display Display-P3 (feature test). */
export function isP3Supported(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(color-gamut: p3)").matches;
}
