import { describe, expect, it } from "vitest";
import { DiskChunkQueue, isRecordingFile } from "./diskRecording";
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
