import { describe, expect, it, vi } from "vitest";
import { DiskChunkQueue } from "./diskRecording";

describe("disk writer rejection handling", () => {
  for (const reason of [undefined, null, false, 0, "", new Error("disk failure")]) {
    it("stops subsequent writes and rejects drain for " + String(reason), async () => {
      const write = vi.fn(async (_chunk: Blob) => { throw reason; });
      const onFailure = vi.fn();
      const queue = new DiskChunkQueue({ write }, 1024, onFailure);
      queue.append(new Blob(["first"]));
      queue.append(new Blob(["second"]));
      let rejected = false;
      try { await queue.drain(); }
      catch (error) { rejected = true; expect(error).toBe(reason); }
      expect(rejected).toBe(true);
      expect(write).toHaveBeenCalledTimes(1);
      expect(onFailure).toHaveBeenCalledTimes(1);
      expect(onFailure).toHaveBeenCalledWith(reason);
    });
  }
  it("drains successful writes in order", async () => {
    const seen: string[] = [];
    const queue = new DiskChunkQueue({ async write(chunk) { seen.push(await chunk.text()); } });
    queue.append(new Blob(["first"]));
    queue.append(new Blob(["second"]));
    await queue.drain();
    expect(seen).toEqual(["first", "second"]);
  });
});
