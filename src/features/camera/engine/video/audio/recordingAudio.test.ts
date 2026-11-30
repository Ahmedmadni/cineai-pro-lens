import { describe, it, expect } from "vitest";
import { AUDIO_PRESETS, normalizeAudioMode, prepareRecordingAudio } from "./recordingAudio";
describe("recording audio modes", () => {
  it("defaults unrecognized persisted values to raw", () => {
    for (const v of [null, undefined, {}, "unknown", 1]) expect(normalizeAudioMode(v)).toBe("raw");
  });
  it("preserves supported optional modes", () => {
    expect(normalizeAudioMode("speech")).toBe("speech");
    expect(normalizeAudioMode("wind")).toBe("wind");
  });
  it("never stops the original raw track on disposal", async () => {
    let stopped = 0;
    const track = {readyState:"live", stop:()=>{ stopped++; }};
    const source = {getAudioTracks:()=>[track]} as unknown as MediaStream;
    const result = await prepareRecordingAudio(source,"raw");
    expect(result.stream).toBe(source);
    result.dispose();
    expect(stopped).toBe(0);
  });
  it("rejects multiple audio tracks before constructing a DSP context", async () => {
    const track = {readyState:"live"};
    const source = {getAudioTracks:()=>[track,track]} as unknown as MediaStream;
    await expect(prepareRecordingAudio(source,"speech")).rejects.toThrow();
  });
  it("uses a stronger low-cut for wind without claiming noise cancellation", () => {
    expect(AUDIO_PRESETS.raw.highPassHz).toBe(0);
    expect(AUDIO_PRESETS.wind.highPassHz).toBeGreaterThan(AUDIO_PRESETS.speech.highPassHz);
    expect(AUDIO_PRESETS.speech.ratio).toBe(3);
  });
});
