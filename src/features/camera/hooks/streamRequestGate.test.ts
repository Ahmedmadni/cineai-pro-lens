import { describe, expect, it, vi } from "vitest";
import { StreamRequestGate } from "./streamRequestGate";

function fakeStream() {
  const stop = vi.fn();
  const stream = { getTracks: () => [{ stop }] } as unknown as MediaStream;
  return { stream, stop };
}

describe("camera request lifetime", () => {
  it("stops late streams after backgrounding or teardown", () => {
    const gate = new StreamRequestGate();
    const request = gate.begin();
    gate.invalidate();
    const { stream, stop } = fakeStream();
    expect(gate.accept(request, stream)).toBe(false);
    expect(stop).toHaveBeenCalledOnce();
  });

  it("accepts only the most recent camera request", () => {
    const gate = new StreamRequestGate();
    const old = gate.begin();
    const current = gate.begin();
    const stale = fakeStream();
    const live = fakeStream();
    expect(gate.accept(current, live.stream)).toBe(true);
    expect(gate.accept(old, stale.stream)).toBe(false);
    expect(stale.stop).toHaveBeenCalledOnce();
    expect(live.stop).not.toHaveBeenCalled();
  });
});
