import { describe, expect, it } from "vitest";
import { manualConstraints, supportedValues, shutterUnits } from "./manualConstraints";
import type { DeviceCapabilities } from "../types";

const range = { min: 100, max: 800, step: 1 };
const caps: DeviceCapabilities = { zoom: null, exposure: null, iso: range, shutter: range, wb: null, focus: null, torch: false, facingModes: [], exposureModes: ["manual", "continuous"], wbModes: ["continuous"], focusModes: ["continuous"] };
const input = { zoom: 1, exposure: 0, flash: true, iso: null, shutter: null, wb: null, focusManual: null };
describe("hardware-bound controls", () => {
  it("filters presets using the actual range and exposure units", () => {
    expect(supportedValues([50, 100, 800, 1600], range)).toEqual([100, 800]);
    expect(supportedValues([1/1000, 1/60, 1], range, shutterUnits)).toEqual([1/60]);
  });
  it("requests manual exposure only for supported values", () => {
    expect(manualConstraints(caps, { ...input, iso: 200, shutter: 1/60 })).toContainEqual({ iso: 200, exposureTime: 10000/60, exposureMode: "manual" });
    expect(manualConstraints(caps, { ...input, iso: 1600 })).toContainEqual({ exposureMode: "continuous" });
  });
  it("restores automatic modes and omits unsupported torch", () => {
    expect(manualConstraints(caps, input)).toEqual([{ exposureMode: "continuous" }, { whiteBalanceMode: "continuous" }, { focusMode: "continuous" }]);
  });
  it("does not assume numeric ranges imply a usable manual mode", () => {
    expect(manualConstraints({ ...caps, exposureModes: [] }, { ...input, iso: 200 })).not.toContainEqual({ iso: 200, exposureMode: "manual" });
  });
});
