import { describe, it, expect } from "vitest";
import { AUDIO_PRESETS, normalizeAudioMode } from "./recordingAudio";
describe("recording audio modes", () => {
  it("defaults unrecognized persisted values to raw", () => {
    for (const v of [null, undefined, {}, "unknown", 1]) expect(normalizeAudioMode(v)).toBe("raw");
  });
  it("preserves supported optional modes", () => {
    expect(normalizeAudioMode("speech")).toBe("speech");
    expect(normalizeAudioMode("wind")).toBe("wind");
  });
  it("uses a stronger low-cut for wind without claiming noise cancellation", () => {
    expect(AUDIO_PRESETS.raw.highPassHz).toBe(0);
    expect(AUDIO_PRESETS.wind.highPassHz).toBeGreaterThan(AUDIO_PRESETS.speech.highPassHz);
    expect(AUDIO_PRESETS.speech.ratio).toBe(3);
  });
});
