import { describe, expect, it } from "vitest";
import { RecordingSession, recorderFormats, recordingBudget } from "./recordingSession";
describe("recording session", () => {
  it("isolates overlapping finalization and preserves start metadata", async () => {
    const a = new RecordingSession({ mode: "video" });
    const b = new RecordingSession({ mode: "slowmo" });
    a.append(new Blob(["old"]));
    b.append(new Blob(["new"]));
    a.append(new Blob(["-end"]));
    expect(await a.finish("video/webm")?.text()).toBe("old-end");
    expect(await b.finish("video/webm")?.text()).toBe("new");
    expect(a.metadata.mode).toBe("video");
  });
  it("uses actual recorded MIME instead of the requested format", () => {
    const a = new RecordingSession(null);
    a.append(new Blob(["video"], { type: "video/mp4" }));
    expect(a.finish("video/webm")?.type).toBe("video/mp4");
  });
  it("never publishes empty, discarded or duplicate captures", () => {
    const a = new RecordingSession(null);
    expect(a.finish("video/mp4")).toBeNull();
    a.append(new Blob(["late"]));
    expect(a.finish("video/mp4")).toBeNull();
    const b = new RecordingSession(null);
    b.append(new Blob(["failed"]));
    b.discard();
    expect(b.finish("video/mp4")).toBeNull();
  });
  it("avoids requiring an audio codec for silent video", () => {
    expect(recorderFormats(false).every(m => !m.includes("opus"))).toBe(true);
    expect(recorderFormats(true)).toContain("video/webm;codecs=vp8,opus");
  });
});

it("signals a soft limit without truncating the final container", async () => {
  const a = new RecordingSession(null, 5);
  expect(a.append(new Blob(["123"]))).toBe(false);
  expect(a.append(new Blob(["456"]))).toBe(true);
  expect(a.bufferedBytes).toBe(6);
  a.append(new Blob(["end"]));
  expect(await a.finish("video/mp4")?.text()).toBe("123456end");
  expect(a.bufferedBytes).toBe(0);
});
it("uses conservative budgets for unknown memory", () => {
  expect(recordingBudget()).toBe(128 * 1024 * 1024);
  expect(recordingBudget(2)).toBe(recordingBudget());
  expect(recordingBudget(8)).toBe(256 * 1024 * 1024);
});
