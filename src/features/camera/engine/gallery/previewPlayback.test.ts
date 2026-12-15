import { describe, expect, it } from "vitest";
import { formatPreviewTime, isPreviewRate, seekPreviewTime } from "./previewPlayback";

describe("video preview controls", () => {
  it("seeks forward and back using the current playback position", () => {
    expect(seekPreviewTime(6, 12, 5)).toBe(11);
    expect(seekPreviewTime(6, 12, -5)).toBe(1);
  });
  it("clamps at both ends including out-of-range source positions", () => {
    expect(seekPreviewTime(2, 12, -5)).toBe(0);
    expect(seekPreviewTime(10, 12, 5)).toBe(12);
    expect(seekPreviewTime(100, 12, -5)).toBe(12);
    expect(seekPreviewTime(-100, 12, 5)).toBe(0);
  });
  it("does not seek before a finite positive duration is known", () => {
    for (const duration of [null, NaN, Infinity, 0, -1]) expect(seekPreviewTime(2, duration, 5)).toBeNull();
  });
  it("rejects invalid positions and deltas", () => {
    for (const value of [NaN, Infinity, -Infinity]) {
      expect(seekPreviewTime(value, 12, 5)).toBeNull();
      expect(seekPreviewTime(2, 12, value)).toBeNull();
    }
  });
  it("retains fractional positions instead of imposing a frame rate", () => {
    expect(seekPreviewTime(1.25, 12.5, 5)).toBe(6.25);
    expect(seekPreviewTime(12.25, 12.5, 5)).toBe(12.5);
  });
  it("formats unknown times and floors displayed seconds", () => {
    for (const time of [null, NaN, Infinity, -1]) expect(formatPreviewTime(time)).toBe("--:--");
    expect(formatPreviewTime(0)).toBe("0:00");
    expect(formatPreviewTime(59.99)).toBe("0:59");
    expect(formatPreviewTime(60)).toBe("1:00");
  });
  it("formats hour-long clips without wrapping back to minutes", () => {
    expect(formatPreviewTime(3599)).toBe("59:59");
    expect(formatPreviewTime(3600)).toBe("1:00:00");
    expect(formatPreviewTime(3723)).toBe("1:02:03");
  });
  it("limits selectable rates to the supported preview choices", () => {
    for (const rate of [.25, .5, 1, 1.5, 2]) expect(isPreviewRate(rate)).toBe(true);
    for (const rate of [0, -1, NaN, Infinity, .1, 3]) expect(isPreviewRate(rate)).toBe(false);
  });
});
