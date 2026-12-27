import { describe, expect, it } from "vitest";
import type { Preset } from "../types";
import { decodeSavedPresets } from "./useSettingsStore";

const first: Preset = {
  id: "fixture-a", name: "Synthetic scene A", mode: "photo", filterId: "none",
  filterIntensity: 1, resolution: "480", fps: 30, bitrate: 24_000_000,
  ratio: "9:16", iso: null, shutter: null, wb: null, exposure: 0, zoom: 1,
  stabilization: true, hdr: false, raw: false,
};
const second: Preset = { ...first, id: "fixture-b", name: "Synthetic scene B", fps: 24 };

describe("saved camera preset hydration", () => {
  it("keeps the array and every saved setting through repeated reloads", () => {
    const saved = [second, first];
    const loaded = decodeSavedPresets(JSON.stringify(saved));
    expect(Array.isArray(loaded)).toBe(true);
    expect(loaded).toEqual(saved);
    expect(decodeSavedPresets(JSON.stringify(loaded))).toEqual(saved);
  });

  it("recovers the exact legacy numeric-key object, preserving order and identities", () => {
    const previousBuild = JSON.stringify({ ...[second, first] });
    const recovered = decodeSavedPresets(previousBuild);
    expect(recovered).toEqual([second, first]);
    expect(Array.isArray(recovered)).toBe(true);
    expect(decodeSavedPresets(JSON.stringify(recovered))).toEqual([second, first]);
    // Adding/removing after reload requires a real iterable array.
    expect([first, ...recovered].map(preset => preset.id)).toEqual(["fixture-a", "fixture-b", "fixture-a"]);
    expect(recovered.filter(preset => preset.id !== "fixture-a")).toEqual([second]);
  });

  it.each([null, "[]", "{}", "null", "42", "\"text\"", "{broken", '{"other":{}}', '{"1":{}}'])(
    "returns a usable empty list for missing, empty or unrecognized storage %s",
    raw => expect(decodeSavedPresets(raw)).toEqual([]),
  );
});
