import { describe, expect, it } from "vitest";
import { FrameCadence } from "./frameCadence";
describe("decoded frame cadence", () => {
  it("rejects invalid frame rates", () => {
    for (const fps of [0, NaN, 61, Infinity]) expect(() => new FrameCadence(fps)).toThrow();
  });
  it("rejects repeated or regressing timestamps", () => {
    const c = new FrameCadence(30);
    expect(c.accept(1)).toBe(true);
    expect(c.accept(1)).toBe(false);
    expect(c.accept(0.9)).toBe(false);
    expect(c.accept(1.034)).toBe(true);
  });
  it("selects 30 of 60 evenly spaced decoded frames in one second", () => {
    const c = new FrameCadence(30);
    expect(Array.from({length:60},(_,i)=>i/60).filter(t=>c.accept(t))).toHaveLength(30);
  });
  it("skips elapsed intervals rather than replaying old frames", () => {
    const c = new FrameCadence(24);
    expect(c.accept(0)).toBe(true);
    expect(c.accept(2)).toBe(true);
    expect(c.accept(2.01)).toBe(false);
    expect(c.accept(2.042)).toBe(true);
  });
});
