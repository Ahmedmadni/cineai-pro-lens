import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateThumbnail } from "./videoThumbnail";

function setup(duration = 1) {
  const video = {
    duration, currentTime: 0, seeking: false, readyState: 2,
    videoWidth: 1280, videoHeight: 720,
    onloadedmetadata: null as (() => void) | null,
    onloadeddata: null as (() => void) | null,
    onseeked: null as (() => void) | null,
    onerror: null as (() => void) | null,
    pause: vi.fn(), removeAttribute: vi.fn(), load: vi.fn(),
  };
  const canvas = {
    width: 0, height: 0,
    getContext: vi.fn(() => ({ drawImage: vi.fn() })),
    toDataURL: vi.fn(() => "data:image/jpeg;base64,test"),
  };
  vi.stubGlobal("document", { createElement: (tag: string) => tag === "video" ? video : canvas });
  return { video, canvas };
}

describe("video thumbnail lifecycle", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  it("resolves after seeking and releases decoder resources", async () => {
    const { video, canvas } = setup();
    const promise = generateThumbnail("blob:test", 500);
    video.onloadedmetadata?.();
    expect(video.currentTime).toBe(0.5);
    video.onseeked?.();
    expect(await promise).toBe("data:image/jpeg;base64,test");
    expect(canvas.width).toBe(1280);
    expect(video.removeAttribute).toHaveBeenCalledWith("src");
    expect(video.onseeked).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("renders sub-100 ms clips without requiring a seek", async () => {
    const { video } = setup(0.04);
    const promise = generateThumbnail("blob:test");
    video.onloadedmetadata?.();
    expect(video.currentTime).toBe(0);
    expect(await promise).not.toBeNull();
  });
  it("times out when the decoder never emits events", async () => {
    const { video } = setup();
    const promise = generateThumbnail("blob:test");
    await vi.advanceTimersByTimeAsync(5000);
    expect(await promise).toBeNull();
    expect(video.pause).toHaveBeenCalledOnce();
  });
  it("returns null if the canvas cannot export", async () => {
    const { video, canvas } = setup();
    canvas.toDataURL.mockImplementation(() => { throw new Error("tainted canvas"); });
    const promise = generateThumbnail("blob:test", 0);
    video.onloadedmetadata?.();
    expect(await promise).toBeNull();
    expect(video.load).toHaveBeenCalledOnce();
  });
  it("waits for frame data at timestamp zero", async () => {
    const { video, canvas } = setup();
    video.readyState = 1;
    const promise = generateThumbnail("blob:test", 0);
    video.onloadedmetadata?.();
    expect(canvas.toDataURL).not.toHaveBeenCalled();
    video.readyState = 2;
    video.onloadeddata?.();
    expect(await promise).not.toBeNull();
  });
  it("cleans up after a playback error", async () => {
    const { video } = setup();
    const promise = generateThumbnail("blob:test");
    video.onerror?.();
    expect(await promise).toBeNull();
    expect(video.onloadedmetadata).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
});
