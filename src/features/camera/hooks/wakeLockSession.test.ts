import { describe, expect, it, vi } from "vitest";
import { manageWakeLock, type WakeLockSentinel } from "./wakeLockSession";
class Visibility extends EventTarget {
  hidden = false;
  show(hidden: boolean) { this.hidden = hidden; this.dispatchEvent(new Event("visibilitychange")); }
}
const flush = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
const lock = () => ({ release: vi.fn(async () => {}), addEventListener: vi.fn() });

describe("recording screen wake lock", () => {
  it("does not acquire while hidden and releases on hide or cleanup", async () => {
    const vis = new Visibility(); vis.hidden = true;
    const first = lock(), second = lock();
    const request = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    const stop = manageWakeLock(vis, { request });
    expect(request).not.toHaveBeenCalled();
    vis.show(false); await flush();
    expect(request).toHaveBeenCalledTimes(1);
    vis.show(true); await flush();
    expect(first.release).toHaveBeenCalledTimes(1);
    vis.show(false); await flush();
    expect(request).toHaveBeenCalledTimes(2);
    stop(); await flush();
    expect(second.release).toHaveBeenCalledTimes(1);
    vis.show(false); await flush();
    expect(request).toHaveBeenCalledTimes(2);
  });
  it("serializes repeated visible requests and releases late grant after cleanup", async () => {
    const vis = new Visibility();
    const sentinel = lock();
    let resolve!: (value: WakeLockSentinel) => void;
    const request = vi.fn(() => new Promise<WakeLockSentinel>(r => { resolve = r; }));
    const stop = manageWakeLock(vis, { request });
    vis.show(false); vis.show(false);
    expect(request).toHaveBeenCalledTimes(1);
    stop(); resolve(sentinel); await flush();
    expect(sentinel.release).toHaveBeenCalledTimes(1);
    expect(sentinel.addEventListener).not.toHaveBeenCalled();
  });
  it("does not adopt a grant while hidden and permits retry on visibility", async () => {
    const vis = new Visibility();
    const first = lock(), second = lock();
    let resolve!: (value: WakeLockSentinel) => void;
    const request = vi.fn().mockImplementationOnce(() => new Promise<WakeLockSentinel>(r => { resolve = r; })).mockResolvedValueOnce(second);
    const stop = manageWakeLock(vis, { request });
    vis.show(true); resolve(first); await flush();
    expect(first.release).toHaveBeenCalledTimes(1);
    vis.show(false); await flush();
    expect(request).toHaveBeenCalledTimes(2);
    stop(); await flush();
    expect(second.release).toHaveBeenCalledTimes(1);
  });
});
