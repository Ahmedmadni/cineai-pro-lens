import { describe, it, expect } from "vitest";
import { exportFile, safeExportName } from "./exportFile";
describe("truthful file export", () => {
  it("matches extensions to actual MIME", () => {
    expect(exportFile("image/jpeg",true)).toEqual({extension:"jpg",mime:"image/jpeg"});
    expect(exportFile("video/webm;codecs=vp8",false)).toEqual({extension:"webm",mime:"video/webm"});
    expect(exportFile("video/mp4",false).extension).toBe("mp4");
  });
  it("rejects unknown formats", () => {
    expect(() => exportFile("application/octet-stream",false)).toThrow();
    expect(() => exportFile("video/mp4",true)).toThrow();
    for (const key of ["constructor","__proto__","toString"]) expect(() => exportFile(key,true)).toThrow();
  });
  it("sanitizes export paths", () => {
    expect(safeExportName("../a/b")).toBe("_a_b");
    expect(safeExportName("...")).toBe("cineai");
  });
});
