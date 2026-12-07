import { describe, expect, it, vi } from "vitest";
import { DiskChunkQueue, isRecordingFile, WRITE_BACKLOG_ERROR, WRITE_TIMEOUT_ERROR, FINALIZE_TIMEOUT_ERROR, STORAGE_TIMEOUT_MS, openDiskRecording, readRecordingFile } from "./diskRecording";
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
  // Allow all promise continuations to release the pending byte accounting.
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(queue.append(new Blob(["a"]))).toBe(false);
  await queue.drain();
  expect(writes).toEqual([16, 1]);
});

it("rejects invalid queue limits", () => {
  for (const limit of [0, -1, NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER]) {
    expect(() => new DiskChunkQueue({ async write() {} }, limit)).toThrow(RangeError);
  }
});

it("times out an unresponsive write, skips queued chunks and preserves first failure", async () => {
  vi.useFakeTimers();
  try {
    let rejectLate!: (error: Error) => void;
    const stalled = new Promise<void>((_, reject) => { rejectLate = reject; });
    const writer = { write: vi.fn(() => stalled) };
    const notify = vi.fn();
    const queue = new DiskChunkQueue(writer, 100, notify, 50);
    queue.append(new Blob(["a"]));
    queue.append(new Blob(["b"]));
    const result = queue.drain().catch(error => error);
    await vi.advanceTimersByTimeAsync(50);
    const error = await result;
    expect(error).toEqual(new Error(WRITE_TIMEOUT_ERROR));
    expect(notify).toHaveBeenCalledTimes(1);
    expect(writer.write).toHaveBeenCalledTimes(1);
    rejectLate(new Error("late write rejection"));
    await vi.advanceTimersByTimeAsync(1);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  } finally { vi.useRealTimers(); }
});

it("does not time out a successful write later", async () => {
  vi.useFakeTimers();
  try {
    const notify = vi.fn();
    const queue = new DiskChunkQueue({ async write() {} }, 100, notify, 50);
    queue.append(new Blob(["a"]));
    await queue.drain();
    await vi.advanceTimersByTimeAsync(100);
    expect(notify).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  } finally { vi.useRealTimers(); }
});

function mockStorage(writer: { write: (blob: Blob) => Promise<void>; close: () => Promise<void>; abort: () => Promise<void> }) {
  const handle = { createWritable: vi.fn(async () => writer), getFile: vi.fn(async () => new Blob(["a"])) };
  const root = { getFileHandle: vi.fn(async () => handle), removeEntry: vi.fn(async () => {}) };
  vi.stubGlobal("navigator", { storage: { getDirectory: async () => root } });
  vi.stubGlobal("crypto", { randomUUID: () => "12345678-1234-1234-1234-123456789012" });
  return { root, handle };
}

it("preserves journal and staging file when commit times out", async () => {
  vi.useFakeTimers();
  try {
    let closeLate!: () => void;
    const writer = {
      write: vi.fn(async () => {}),
      close: vi.fn(() => new Promise<void>(resolve => { closeLate = resolve; })),
      abort: vi.fn(async () => {}),
    };
    const { root, handle } = mockStorage(writer);
    const recording = await openDiskRecording();
    recording.append(new Blob(["a"], { type: "video/mp4" }));
    const journal = vi.fn();
    const result = recording.finish("video/mp4", journal).catch(error => error);
    await vi.advanceTimersByTimeAsync(STORAGE_TIMEOUT_MS);
    expect(await result).toEqual(new Error(FINALIZE_TIMEOUT_ERROR));
    expect(journal).toHaveBeenCalledWith(1, "video/mp4");
    expect(writer.close).toHaveBeenCalledTimes(1);
    expect(writer.abort).not.toHaveBeenCalled();
    expect(root.removeEntry).not.toHaveBeenCalled();
    expect(handle.getFile).not.toHaveBeenCalled();
    closeLate();
    await vi.advanceTimersByTimeAsync(1);
    expect(root.removeEntry).not.toHaveBeenCalled();
  } finally { vi.unstubAllGlobals(); vi.useRealTimers(); }
});

it("returns after a stalled write and abort without deleting an uncertain file", async () => {
  vi.useFakeTimers();
  try {
    const writer = {
      write: vi.fn(() => new Promise<void>(() => {})),
      close: vi.fn(async () => {}),
      abort: vi.fn(() => new Promise<void>(() => {})),
    };
    const { root } = mockStorage(writer);
    const recording = await openDiskRecording();
    recording.append(new Blob(["a"]));
    const result = recording.finish("video/mp4").catch(error => error);
    await vi.advanceTimersByTimeAsync(STORAGE_TIMEOUT_MS + 5_000);
    expect(await result).toEqual(new Error(WRITE_TIMEOUT_ERROR));
    expect(writer.close).not.toHaveBeenCalled();
    expect(writer.abort).toHaveBeenCalledTimes(1);
    expect(root.removeEntry).not.toHaveBeenCalled();
  } finally { vi.unstubAllGlobals(); vi.useRealTimers(); }
});

it("cleans only uncommitted files after confirmed abort", async () => {
  const writer = {
    write: vi.fn(async () => { throw new Error("disk full"); }),
    close: vi.fn(async () => {}),
    abort: vi.fn(async () => {}),
  };
  try {
    const { root } = mockStorage(writer);
    const recording = await openDiskRecording();
    recording.append(new Blob(["a"]));
    await expect(recording.finish("video/mp4")).rejects.toThrow("disk full");
    expect(writer.close).not.toHaveBeenCalled();
    expect(writer.abort).toHaveBeenCalledTimes(1);
    expect(root.removeEntry).toHaveBeenCalledWith(recording.name);
  } finally { vi.unstubAllGlobals(); }
});

it("bounds recovery reads even when obtaining the storage directory stalls", async () => {
  vi.useFakeTimers();
  try {
    vi.stubGlobal("navigator", { storage: { getDirectory: () => new Promise(() => {}) } });
    const result = readRecordingFile("cineai-recording-12345678-1234-1234-1234-123456789012.capture", "video/mp4").catch(error => error);
    await vi.advanceTimersByTimeAsync(STORAGE_TIMEOUT_MS);
    expect(await result).toEqual(new Error(FINALIZE_TIMEOUT_ERROR));
    expect(vi.getTimerCount()).toBe(0);
  } finally { vi.unstubAllGlobals(); vi.useRealTimers(); }
});
