import { describe, expect, it } from "vitest";
import { shouldMonitorAudio } from "./audioMonitorPolicy";

describe("monitor-only audio resource policy", () => {
  const base = { isVideo: true, micOn: true, ready: true, audioMonitor: false, recording: false };
  it("does not create a monitor graph for idle video preview with meter off", () => {
    expect(shouldMonitorAudio(base)).toBe(false);
  });
  it("keeps preview and recording HUD meters available independently", () => {
    expect(shouldMonitorAudio({ ...base, audioMonitor: true })).toBe(true);
    expect(shouldMonitorAudio({ ...base, recording: true })).toBe(true);
    expect(shouldMonitorAudio({ ...base, recording: true, audioMonitor: true })).toBe(true);
  });
  it("never enables monitoring without a ready video and enabled microphone", () => {
    for (const key of ["isVideo", "micOn", "ready"] as const) {
      expect(shouldMonitorAudio({ ...base, recording: true, audioMonitor: true, [key]: false })).toBe(false);
    }
  });
});
