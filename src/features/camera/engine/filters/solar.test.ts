import { expect, it } from "vitest";
import { solarMorning } from "./context";
it("uses longitude rather than device timezone for solar morning", () => {
  expect(solarMorning(new Date("2026-11-19T15:00:00Z"), -120)).toBe(true);
  expect(solarMorning(new Date("2026-11-19T15:00:00Z"), 45)).toBe(false);
});