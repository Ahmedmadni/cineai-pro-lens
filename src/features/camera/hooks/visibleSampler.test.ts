import { afterEach, describe, expect, it, vi } from "vitest";
import { startVisibleSampler } from "./visibleSampler";

class Visibility extends EventTarget {
  hidden = false;
  setHidden(value: boolean) { this.hidden = value; this.dispatchEvent(new Event("visibilitychange")); }
}
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

describe("optional camera analysis scheduling", () => {
  it("runs only when visible and removes timers while hidden", async () => {
    vi.useFakeTimers();
    const visibility = new Visibility();
    visibility.hidden = true;
    const sample = vi.fn();
    const stop = startVisibleSampler(visibility, sample, 100);
    expect(vi.getTimerCount()).toBe(0);
    visibility.setHidden(false);
    await vi.advanceTimersByTimeAsync(300);
    expect(sample).toHaveBeenCalledTimes(3);
    visibility.setHidden(true);
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(sample).toHaveBeenCalledTimes(3);
    visibility.setHidden(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(sample).toHaveBeenCalledTimes(4);
    stop();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("never overlaps slow async detections, even across visibility changes", async () => {
    vi.useFakeTimers();
    const visibility = new Visibility();
    let finish!: () => void;
    const sample = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
    const stop = startVisibleSampler(visibility, sample, 100);
    await vi.advanceTimersByTimeAsync(400);
    expect(sample).toHaveBeenCalledTimes(1);
    visibility.setHidden(true);
    visibility.setHidden(false);
    await vi.advanceTimersByTimeAsync(400);
    expect(sample).toHaveBeenCalledTimes(1);
    finish();
    await vi.advanceTimersByTimeAsync(100);
    expect(sample).toHaveBeenCalledTimes(2);
    stop();
    finish();
    await vi.advanceTimersByTimeAsync(500);
    expect(sample).toHaveBeenCalledTimes(2);
  });
  it("continues after rejected analysis without leaking timers", async () => {
    vi.useFakeTimers();
    const visibility = new Visibility();
    const sample = vi.fn(async () => {}).mockRejectedValueOnce(new Error("detector unavailable"));
    const stop = startVisibleSampler(visibility, sample, 100);
    await vi.advanceTimersByTimeAsync(200);
    expect(sample).toHaveBeenCalledTimes(2);
    stop();
    visibility.setHidden(true);
    visibility.setHidden(false);
    await vi.advanceTimersByTimeAsync(500);
    expect(sample).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });
});
