import { describe, expect, it } from "vitest";
import { meanFrameAlpha, stackDimensions } from "./frameStackMath";
describe("bounded frame stacks", () => {
  it("does not upscale normal frames", () => expect(stackDimensions(1920,1080)).toEqual([1920,1080]));
  it("bounds 8K and preserves its aspect approximately", () => {
    const [w,h] = stackDimensions(7680,4320);
    expect(w*h).toBeLessThanOrEqual(8_000_000);
    expect(w/h).toBeCloseTo(7680/4320, 2);
  });
  it("uses an unbiased running average", () => {
    let mean = 0;
    [10, 20, 60, 30].forEach((v,i) => { const a = meanFrameAlpha(i+1); mean = mean*(1-a)+v*a; });
    expect(mean).toBeCloseTo(30);
    expect(meanFrameAlpha(1)).toBe(1);
  });
  it("rejects malformed dimensions and counts", () => {
    expect(() => stackDimensions(0,1080)).toThrow();
    expect(() => meanFrameAlpha(0)).toThrow();
  });
});
