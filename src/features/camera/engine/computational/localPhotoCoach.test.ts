import { describe, expect, it } from "vitest";
import { evaluatePhotoLocally } from "./localPhotoCoach";
import { measureSharpness } from "./quality";

function frame(value: number, width = 16, height = 16): ImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set([value, value, value, 255], i);
  return { width, height, data } as ImageData;
}

describe("offline photo coach", () => {
  it("reports low light and offers night capture guidance", () => {
    const result = evaluatePhotoLocally(frame(20));
    expect(result).toContain("الإضاءة: منخفضة");
    expect(result).toContain("الوضع الليلي");
  });
  it("reports highlights without inventing a composition grade", () => {
    const result = evaluatePhotoLocally(frame(255));
    expect(result).toContain("الإضاءة: مرتفعة");
    expect(result).toContain("التكوين الفني غير مقاس");
  });
  it("keeps sharpness finite for a one-pixel image", () => {
    expect(measureSharpness(frame(100, 1, 1))).toBe(0);
    expect(evaluatePhotoLocally(frame(100, 1, 1))).not.toContain("NaN");
  });
});
