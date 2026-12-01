import { describe, expect, it } from "vitest";
import { packNativeLut } from "./nativeLut";
import type { Lut } from "@/features/camera/engine/lut/types";
const lut = { id: "x", name: "Test", format: "cube", size: 2, data: Float32Array.from({ length: 24 }, (_, i) => i / 23), createdAt: 0 } satisfies Lut;
describe("native LUT payload", () => {
  it("uses the existing RGB8 order and intensity", () => {
    const packed = packNativeLut(lut, 0.5, "overlay");
    expect(packed.size).toBe(2);
    expect(packed.intensity).toBe(0.5);
    expect(packed.blend).toBe("overlay");
    expect(Array.from(atob(packed.rgb), c => c.charCodeAt(0))).toEqual(Array.from(lut.data, v => Math.round(v * 255)));
  });
  it("rejects incomplete or oversized cubes and nonfinite values", () => {
    expect(() => packNativeLut({ ...lut, size: 64 }, 1, "normal")).toThrow();
    expect(() => packNativeLut({ ...lut, data: new Float32Array(23) }, 1, "normal")).toThrow();
    expect(() => packNativeLut({ ...lut, data: Float32Array.from({ length: 24 }, () => NaN) }, 1, "normal")).toThrow();
    expect(() => packNativeLut(lut, NaN, "normal")).toThrow();
  });
});
