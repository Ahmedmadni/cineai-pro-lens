import { describe, expect, it } from "vitest";
import { audioLevels } from "./levelMath";
describe("raw audio monitoring", () => {
  it("reports silence", () => expect(audioLevels(new Float32Array(10))).toEqual({rms:0,peak:0,clip:false}));
  it("uses linear RMS without doubling", () => expect(audioLevels(Float32Array.of(0.5,-0.5)).rms).toBe(0.5));
  it("detects clipping separately from RMS", () => expect(audioLevels(Float32Array.of(1,0,0,0))).toEqual({rms:0.5,peak:1,clip:true}));
  it("ignores nonfinite samples", () => expect(audioLevels(Float32Array.of(NaN,Infinity,0.5))).toEqual({rms:0.5,peak:0.5,clip:false}));
});
