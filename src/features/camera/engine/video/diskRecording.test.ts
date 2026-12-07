import { describe, expect, it } from "vitest";
import { DiskChunkQueue, isRecordingFile, WRITE_BACKLOG_ERROR } from "./diskRecording";
describe("file-backed recording queue", () => {
  it("writes in order and signals backlog without dropping the final chunk", async () => {
    const chunks: string[] = [];
    const queue = new DiskChunkQueue({ async write(b) { chunks.push(await b.text()); } }, 4);
    expect(queue.append(new Blob(["ab"]))).toBe(false);
    expect(queue.append(new Blob(["cd"]))).toBe(true);
    queue.append(new Blob(["end"]));
    await queue.drain();
    expect(chunks).toEqual(["ab", "cd", "end"]);
  });
  it("propagates disk errors and avoids writing more after failure", async () => {
    let writes = 0;
    const queue = new DiskChunkQueue({ async write() { writes++; throw new Error("disk full"); } });
    queue.append(new Blob(["a"]));
    queue.append(new Blob(["b"]));
    await expect(queue.drain()).rejects.toThrow("disk full");
    expect(writes).toBe(1);
  });
  it("restricts local file names to recording identifiers", () => {
    expect(isRecordingFile("cineai-recording-12345678-1234-1234-1234-123456789012.capture")).toBe(true);
    expect(isRecordingFile("../settings")).toBe(false);
  });
});

it("reports a write failure immediately, before finalization", async () => {
  let reported = "";
  let notify!: () => void;
  const signal = new Promise<void>(resolve => { notify = resolve; });
  const queue = new DiskChunkQueue({ async write() { throw new Error("quota"); } }, 100, error => {
    reported = (error as Error).message; notify();
  });
  queue.append(new Blob(["a"]));
  await signal;
  expect(reported).toBe("quota");
  expect(queue.append(new Blob(["b"]))).toBe(true);
  await expect(queue.drain()).rejects.toThrow("quota");
});

it("accepts the exact hard ceiling but fails closed before retaining extra chunks", async () => {
  let release!: () => void;
  let started!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const writing = new Promise<void>(resolve => { started = resolve; });
  const writes: number[] = [];
  const failures: unknown[] = [];
  const queue = new DiskChunkQueue({ async write(blob) {
    writes.push(blob.size);
    started();
    await gate;
    throw new Error("late writer error");
  } }, 4, error => { failures.push(error); });
  expect(queue.append(new Blob(["1234"]))).toBe(true);
  await writing;
  expect(queue.append(new Blob(["123456789012"]))).toBe(true);
  expect(failures).toHaveLength(0);
  expect(queue.append(new Blob(["x"]))).toBe(true);
  expect(queue.append(new Blob(["more"]))).toBe(true);
  expect(failures).toHaveLength(1);
  expect(failures[0]).toEqual(new Error(WRITE_BACKLOG_ERROR));
  release();
  await expect(queue.drain()).rejects.toBe(failures[0]);
  expect(writes).toEqual([4]);
});

it("does not queue an oversized first chunk even if notification throws", async () => {
  let writes = 0;
  const queue = new DiskChunkQueue({ async write() { writes++; } }, 4, () => { throw new Error("observer"); });
  expect(queue.append(new Blob(["12345678901234567"]))).toBe(true);
  await expect(queue.drain()).rejects.toThrow(WRITE_BACKLOG_ERROR);
  expect(writes).toBe(0);
});

it("releases written byte budget for later chunks", async () => {
  let complete!: () => void;
  const wrote = new Promise<void>(resolve => { complete = resolve; });
  const writes: number[] = [];
  const queue = new DiskChunkQueue({ async write(blob) {
    writes.push(blob.size);
    if (writes.length === 1) complete();
  } }, 4);
  expect(queue.append(new Blob(["1234567890123456"]))).toBe(true);
  await wrote;
  // Allow the writer continuation to release the pending byte accounting.
  await Promise.resolve();
  expect(queue.append(new Blob(["a"]))).toBe(false);
  await queue.drain();
  expect(writes).toEqual([16, 1]);
});

it("rejects invalid queue limits", () => {
  for (const limit of [0, -1, NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER]) {
    expect(() => new DiskChunkQueue({ async write() {} }, limit)).toThrow(RangeError);
  }
});
