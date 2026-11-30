import { describe, expect, it } from "vitest";
import { meanFrameAlpha, stackDimensions } from "./frameStackMath";
describe("bounded frame stacks", () => {
  it("does not upscale normal frames", () => expect(stackDimensions(1920,1080)).toEqual([1920,1080]));
  it("enforces the pixel budget even for extreme aspect ratios", () => {
    for (const [width,height] of [[1e6,1],[1,1e6],[1e9,2],[2,1e9]]) {
      const [w,h] = stackDimensions(width,height,100);
      expect(w*h).toBeLessThanOrEqual(100);
      expect(w).toBeGreaterThanOrEqual(1);
      expect(h).toBeGreaterThanOrEqual(1);
    }
    expect(() => stackDimensions(1.2,500)).toThrow();
    expect(() => stackDimensions(100,100,1.2)).toThrow();
  });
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
