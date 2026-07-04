// Wave C2 — LUT data types.
export type LutFormat = "cube" | "3dl";
export type LutBlendMode = "normal" | "multiply" | "screen" | "overlay" | "soft-light";

export type Lut = {
  id: string;
  name: string;
  format: LutFormat;
  /** Cube edge length. Typical: 17, 32, 33, 64. */
  size: number;
  /** Flat RGB float array — length = size^3 * 3, values 0..1. */
  data: Float32Array;
  category?: string;
  createdAt: number;
  builtIn?: boolean;
};

export type LutState = {
  activeId: string | null;
  intensity: number;      // 0..1
  blend: LutBlendMode;
  opacity: number;        // 0..1
};

export const DEFAULT_LUT_STATE: LutState = {
  activeId: null,
  intensity: 1,
  blend: "normal",
  opacity: 1,
};
