import { describe, expect, it } from "vitest";
import { thermalLevel, getNativeThermalStatus } from "./thermal";

describe("system thermal policy", () => {
  it("maps every Android thermal state without treating severe as critical", () => {
    expect([0,1,2,3,4,5,6].map(thermalLevel)).toEqual(["nominal","fair","fair","serious","critical","critical","critical"]);
  });
  it("does not treat missing or invalid states as measured values", () => {
    for (const value of [null, undefined, -1, 7, 1.5, NaN, "4"]) expect(thermalLevel(value)).toBeNull();
  });
  it("reports no native thermal measurement on a non-Android runtime", async () => {
    expect(await getNativeThermalStatus()).toBeNull();
  });
});
