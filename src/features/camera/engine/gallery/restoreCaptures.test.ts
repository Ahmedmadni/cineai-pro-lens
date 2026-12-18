import { describe, expect, it, vi } from "vitest";
import type { Capture } from "../../types";
import { restoreGalleryCaptures } from "./restoreCaptures";

const capture = (id: string, createdAt = 1): Capture => ({ id, createdAt, type: "photo", mode: "photo", filter: "none", blob: new Blob([id]), url: "blob:live-" + id });
const record = (id: string, createdAt = 1): Omit<Capture, "url"> => { const { url: _url, ...stored } = capture(id, createdAt); return stored; };
const urls = () => ({ create: vi.fn((blob: Blob) => "blob:restored-" + blob.size), revoke: vi.fn() });

describe("late gallery restoration", () => {
  it("preserves current captures and their Blob identities instead of overwriting them", () => {
    const live = capture("one", 20), stored = record("one", 1), io = urls();
    const result = restoreGalleryCaptures([live], [stored, record("two", 10)], new Set(), io);
    expect(result.map(item => item.id)).toEqual(["one", "two"]); expect(result[0]).toBe(live); expect(io.create).toHaveBeenCalledTimes(1);
    expect(live.blob).not.toBe(stored.blob);
  });
  it("excludes deleted snapshot records while retaining live pending deletions until confirmed", () => {
    const pending = capture("pending"), io = urls();
    expect(restoreGalleryCaptures([pending], [record("removed"), record("pending")], new Set(["removed", "pending"]), io)).toEqual([pending]);
    expect(io.create).not.toHaveBeenCalled();
  });
  it("deduplicates stored IDs before allocating object URLs", () => {
    const stored = record("one"), io = urls();
    expect(restoreGalleryCaptures([], [stored, record("one")], new Set(), io)).toHaveLength(1);
    expect(io.create).toHaveBeenCalledExactlyOnceWith(stored.blob); expect(io.revoke).not.toHaveBeenCalled();
  });
  it("ignores unavailable and empty media without allocating URLs", () => {
    const io = urls(), empty = { ...record("empty"), blob: new Blob() }, missing = { ...record("missing"), blob: undefined } as unknown as Omit<Capture, "url">;
    expect(restoreGalleryCaptures([], [empty, missing], new Set(), io)).toEqual([]); expect(io.create).not.toHaveBeenCalled();
  });
  it("releases partially allocated URLs on failure and leaves the current list intact", () => {
    const live = capture("live"), current = [live], records = [record("one"), record("two")], io = urls();
    io.create.mockReturnValueOnce("blob:first").mockImplementationOnce(() => { throw new Error("allocation failed"); });
    expect(() => restoreGalleryCaptures(current, records, new Set(), io)).toThrow("allocation failed");
    expect(io.revoke).toHaveBeenCalledExactlyOnceWith("blob:first"); expect(current).toEqual([live]); expect(records[0]).not.toHaveProperty("url");
  });
  it("continues rollback even if one URL cleanup throws", () => {
    const io = urls();
    io.create.mockReturnValueOnce("blob:first").mockReturnValueOnce("blob:second").mockImplementationOnce(() => { throw new Error("allocation failed"); });
    io.revoke.mockImplementationOnce(() => { throw new Error("cleanup failed"); });
    expect(() => restoreGalleryCaptures([], [record("one"), record("two"), record("three")], new Set(), io)).toThrow("allocation failed");
    expect(io.revoke.mock.calls).toEqual([["blob:first"], ["blob:second"]]);
  });
  it("retains original video bytes and local-file metadata without reading media", () => {
    const stored = { ...record("video"), type: "video" as const, mode: "video" as const, localFile: "recording.capture", blob: new Blob(["original"], { type: "video/webm" }) }, io = urls();
    const read = vi.spyOn(stored.blob, "arrayBuffer");
    const result = restoreGalleryCaptures([], [stored], new Set(), io);
    expect(result[0].blob).toBe(stored.blob); expect(result[0].localFile).toBe(stored.localFile); expect(result[0].blob.type).toBe("video/webm"); expect(read).not.toHaveBeenCalled();
  });
});
