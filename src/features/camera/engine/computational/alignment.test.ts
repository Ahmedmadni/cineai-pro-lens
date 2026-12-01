import { describe, expect, it } from "vitest";
import { projectionOffset } from "./align";
import { burstDimensions } from "./frameBuffer";
describe("computational capture safeguards", () => {
  it("moves a right-shifted feature left even with brightness gain", () => {
    const a = Float32Array.from([0,0,0,1,6,3,0,0,0,0,0,0]);
    const b = Float32Array.from([3,3,3,3,3,5,15,9,3,3,3,3]);
    expect(projectionOffset(a,b,3).shift).toBe(-2);
    expect(projectionOffset(b,a,3).shift).toBe(2);
  });
  it("does not invent a shift in a flat image", () => {
    expect(projectionOffset(new Float32Array(32).fill(2),new Float32Array(32).fill(5),4)).toEqual({shift:0,err:1});
  });
  it("keeps equal projections aligned", () => {
    const a = Float32Array.from([0,1,8,2,3,1,6,0]);
    expect(projectionOffset(a,a,2).shift).toBe(0);
  });
  it("bounds retained burst pixels and frame count", () => {
    const [w,h] = burstDimensions(7680,4320,12);
    expect(w*h*4*12).toBeLessThanOrEqual(48*1024*1024);
    expect(w*h).toBeLessThanOrEqual(2_000_000);
    expect(() => burstDimensions(1920,1080,13)).toThrow();
  });
});
