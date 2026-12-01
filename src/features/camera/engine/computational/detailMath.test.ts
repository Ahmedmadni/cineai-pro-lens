import { describe, expect, it } from "vitest";
import { detailDelta, upscaleDimensions } from "./detailMath";
describe("computational detail protection", () => {
  it("bounds upscaled output and retains aspect ratio", () => {
    const [w,h] = upscaleDimensions(1920,1080,4);
    expect(w*h).toBeLessThanOrEqual(4_000_000);
    expect(w/h).toBeCloseTo(1920/1080,2);
    expect(upscaleDimensions(640,480,2)).toEqual([1280,960]);
  });
  it("rejects invalid or oversized source dimensions", () => {
    expect(() => upscaleDimensions(0,480)).toThrow();
    expect(() => upscaleDimensions(7680,4320)).toThrow();
  });
  it("does not sharpen minor noise or a flat field", () => {
    expect(detailDelta(120,120,1,120,120)).toBe(0);
    expect(detailDelta(120,119,1,118,122)).toBe(0);
    expect(detailDelta(120,121,1,118,122)).toBe(0);
  });
  it("limits bright and dark edge overshoot", () => {
    expect(detailDelta(220,100,1,20,220)).toBe(4);
    expect(detailDelta(20,120,1,20,220)).toBe(-4);
  });
});
