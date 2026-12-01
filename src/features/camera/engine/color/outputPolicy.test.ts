import { describe, expect, it } from "vitest";
import { webWorkingSpace, describeUnverifiedColorSpace } from "./outputPolicy";
describe("SDR color output contract", () => {
  it("normalizes legacy and invalid preferences without pretending to transform gamut", () => {
    for (const value of ["sRGB","DisplayP3","Rec709",undefined,null,"HDR",42]) expect(webWorkingSpace(value)).toBe("sRGB");
  });
  it("does not report a legacy setting as measured file metadata", () => {
    expect(describeUnverifiedColorSpace("DisplayP3")).toContain("غير مقاس");
    expect(describeUnverifiedColorSpace("unknown")).toBe("غير مقاس من الملف");
  });
});
