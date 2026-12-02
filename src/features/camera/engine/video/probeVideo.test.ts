import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { probeVideo } from "./probeVideo";

function setup() {
  const video = {
    videoWidth: 1920, videoHeight: 1080, duration: 2,
    onloadedmetadata: null as (() => void) | null,
    onerror: null as (() => void) | null,
    removeAttribute: vi.fn(), load: vi.fn(),
  };
  const create = vi.fn(() => "blob:metadata-test");
  const revoke = vi.fn();
  vi.stubGlobal("document", { createElement: () => video });
  vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: revoke });
  return { video, create, revoke };
}

describe("video metadata probe lifecycle", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("returns measured metadata and releases its URL", async () => {
    const { video, revoke } = setup();
    const pending = probeVideo(new Blob(["abcd"]));
    video.onloadedmetadata?.();
    expect(await pending).toEqual({ width: 1920, height: 1080, durationSeconds: 2, averageBitrate: 16 });
    expect(revoke).toHaveBeenCalledExactlyOnceWith("blob:metadata-test");
    expect(vi.getTimerCount()).toBe(0);
  });
  it("still resolves and revokes the URL when decoder cleanup throws", async () => {
    const { video, revoke } = setup();
    video.removeAttribute.mockImplementation(() => { throw new Error("remove failed"); });
    video.load.mockImplementation(() => { throw new Error("decoder failed"); });
    const pending = probeVideo(new Blob(["abcd"]));
    video.onloadedmetadata?.();
    expect(await pending).not.toBeNull();
    expect(revoke).toHaveBeenCalledExactlyOnceWith("blob:metadata-test");
  });
  it("times out and cleans up even if no metadata event arrives", async () => {
    const { video, revoke } = setup();
    const pending = probeVideo(new Blob(["abcd"]));
    await vi.advanceTimersByTimeAsync(5000);
    expect(await pending).toBeNull();
    expect(revoke).toHaveBeenCalledOnce();
    expect(video.onloadedmetadata).toBeNull();
  });
  it("cancels without double cleanup after a late event", async () => {
    const { video, revoke } = setup();
    const controller = new AbortController();
    const pending = probeVideo(new Blob(["abcd"]), controller.signal);
    const late = video.onloadedmetadata;
    controller.abort();
    late?.();
    expect(await pending).toBeNull();
    expect(revoke).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("returns null when object URL creation fails", async () => {
    const { create, revoke } = setup();
    create.mockImplementation(() => { throw new Error("unavailable"); });
    expect(await probeVideo(new Blob(["abcd"]))).toBeNull();
    expect(revoke).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("skips decoder creation for empty or pre-cancelled input", async () => {
    const { create } = setup();
    const controller = new AbortController();
    controller.abort();
    expect(await probeVideo(new Blob())).toBeNull();
    expect(await probeVideo(new Blob(["abcd"]), controller.signal)).toBeNull();
    expect(create).not.toHaveBeenCalled();
  });
});
