import { describe, it, expect } from "vitest";
import { sampleLutRgb, lutSwatch } from "./swatch";
import { BUILTIN_LUTS } from "./presets";
describe("LUT color samples", () => {
  it("samples identity with red-fastest ordering", () => {
    const identity = BUILTIN_LUTS[0];
    expect(sampleLutRgb(identity, [1, 0, 0])).toEqual([255, 0, 0]);
    expect(sampleLutRgb(identity, [0, 1, 0])).toEqual([0, 255, 0]);
    expect(sampleLutRgb(identity, [0, 0, 1])).toEqual([0, 0, 255]);
  });
  it("uses trilinear interpolation", () => {
    const rgb = sampleLutRgb(BUILTIN_LUTS[0], [0.25, 0.5, 0.75]);
    expect(rgb).toEqual([64, 128, 191]);
  });
  it("shows actual differences, not random identifier hues", () => {
    expect(lutSwatch(BUILTIN_LUTS[0])).toHaveLength(8);
    expect(lutSwatch(BUILTIN_LUTS[1])).not.toEqual(lutSwatch(BUILTIN_LUTS[0]));
    expect(lutSwatch({ ...BUILTIN_LUTS[1], id: "other-id" })).toEqual(lutSwatch(BUILTIN_LUTS[1]));
  });
});
