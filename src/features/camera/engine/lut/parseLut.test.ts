import { describe, expect, it } from "vitest";
import { parseCube } from "./parseCube";
import { parse3dl } from "./parse3dl";
const identity = "0 0 0\n1 0 0\n0 1 0\n1 1 0\n0 0 1\n1 0 1\n0 1 1\n1 1 1";
describe("LUT validation", () => {
  it("loads a complete red-fastest identity cube", () => {
    const lut = parseCube("LUT_3D_SIZE 2\n" + identity);
    expect(lut.size).toBe(2);
    expect(Array.from(lut.data)).toEqual(identity.split(/\s+/).map(Number));
  });
  it("rejects missing, extra and nonfinite data", () => {
    expect(() => parseCube("LUT_3D_SIZE 2\n0 0 0")).toThrow();
    expect(() => parseCube("LUT_3D_SIZE 2\n" + identity + "\n0 0 0")).toThrow();
    expect(() => parseCube("LUT_3D_SIZE 2\n" + identity.replace("0 0 0", "NaN 0 0"))).toThrow();
  });
  it("rejects ambiguous sizes and unsupported input domains", () => {
    expect(() => parseCube("LUT_3D_SIZE 999999\n" + identity)).toThrow();
    expect(() => parseCube("LUT_3D_SIZE 2.5\n" + identity)).toThrow();
    expect(() => parseCube("LUT_1D_SIZE 2\nLUT_3D_SIZE 2\n" + identity)).toThrow();
    expect(() => parseCube("LUT_3D_SIZE 2\nDOMAIN_MAX 2 2 2\n" + identity)).toThrow();
  });
  it("expands a supported 1D curve in the same channel order", () => {
    expect(Array.from(parseCube("LUT_1D_SIZE 2\n0 0 0\n1 1 1").data)).toEqual(identity.split(/\s+/).map(Number));
  });
  it("rejects invalid 3dl edges and sample values", () => {
    expect(() => parse3dl("0 0 0")).toThrow();
    expect(() => parse3dl(identity.replace("0 0 0", "-1 0 0"))).toThrow();
    expect(() => parse3dl(identity.replace("0 0 0", "4096 0 0"))).toThrow();
    expect(parse3dl(identity).data.length).toBe(24);
  });
});
