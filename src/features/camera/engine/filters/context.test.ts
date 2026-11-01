import { describe, it, expect } from "vitest";
import { phaseFromHour, phaseFromElevation, seasonOf } from "./context";

describe("shoot context", () => {
  it("evening 18:00 is golden hour", () => expect(phaseFromHour(18)).toBe("golden-evening"));
  it("23:00 is night", () => expect(phaseFromHour(23)).toBe("night"));
  it("sun 4° above horizon in the evening is golden hour", () => expect(phaseFromElevation(4, false)).toBe("golden-evening"));
  it("sun 3° below horizon is blue hour", () => expect(phaseFromElevation(-3, true)).toBe("blue-morning"));
  it("seasons flip in the southern hemisphere", () => {
    expect(seasonOf(6, 25)).toBe("summer");
    expect(seasonOf(6, -33)).toBe("winter");
  });
});
