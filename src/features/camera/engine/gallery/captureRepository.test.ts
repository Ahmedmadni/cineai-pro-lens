import { describe, expect, it } from "vitest";
import { mergeCaptures, toStoredCapture } from "./captureRepository";
import type { Capture } from "../../types";

const capture = (id: string, createdAt: number, url = "blob:" + id): Capture =>
  ({ id, createdAt, url, blob: new Blob([id]), type: "photo", filter: "none", mode: "photo" });

describe("local gallery records", () => {
  it("stores media and metadata but not ephemeral object URLs", () => {
    const c = capture("one", 100);
    const stored = toStoredCapture(c);
    expect(stored).not.toHaveProperty("url");
    expect(stored.blob).toBe(c.blob);
    expect(stored.createdAt).toBe(100);
  });
  it("retains new captures made during restore and avoids duplicate ids", () => {
    const newer = capture("one", 200, "blob:current");
    const result = mergeCaptures([newer], [capture("one", 100), capture("two", 50)], new Set());
    expect(result.map(c => c.id)).toEqual(["one", "two"]);
    expect(result[0]).toBe(newer);
  });
  it("does not resurrect a capture deleted while restore was pending", () => {
    expect(mergeCaptures([], [capture("one", 100)], new Set(["one"]))).toEqual([]);
  });
});
