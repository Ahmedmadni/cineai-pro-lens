// OPFS is device-local origin storage, not the public Android gallery.
const PREFIX = "cineai-recording-";
export const QUEUE_LIMIT = 16 * 1024 * 1024;

export function isRecordingFile(name: string) {
  return /^cineai-recording-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.capture$/.test(name);
}
async function directory() {
  if (!navigator.storage?.getDirectory) throw new Error("FILE_RECORDING_UNAVAILABLE");
  return navigator.storage.getDirectory();
}
export async function removeRecordingFile(name: string) {
  if (!isRecordingFile(name)) throw new Error("INVALID_RECORDING_FILE");
  await (await directory()).removeEntry(name);
}
export async function readRecordingFile(name: string, mime: string): Promise<Blob> {
  if (!isRecordingFile(name)) throw new Error("INVALID_RECORDING_FILE");
  return withDeadline(async () => {
    const file = await (await (await directory()).getFileHandle(name)).getFile();
    return file.slice(0, file.size, mime);
  }, STORAGE_TIMEOUT_MS, FINALIZE_TIMEOUT_ERROR);
}

/** The soft limit requests a clean stop; the hard limit rejects the recording
 * rather than publishing a truncated container. This bounds queued Blob bytes,
 * not the encoder's internal buffers, JS heap, or a single incoming Blob.
 */
export const WRITE_BACKLOG_ERROR = "RECORDING_WRITE_BACKLOG_EXCEEDED";
export const WRITE_TIMEOUT_ERROR = "RECORDING_WRITE_TIMEOUT";
export const FINALIZE_TIMEOUT_ERROR = "RECORDING_FINALIZE_TIMEOUT";
export const STORAGE_TIMEOUT_MS = 30_000;
const CLEANUP_TIMEOUT_MS = 5_000;

/** Bound the application's wait, not the underlying filesystem operation.
 * A late resolution or rejection is observed by the race and never retries a write.
 */
async function withDeadline<T>(operation: () => Promise<T>, timeoutMs: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), timeoutMs);
    });
    return await Promise.race([Promise.resolve().then(operation), deadline]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** Sequential writer: release each chunk once written and bound retained pending bytes. */
export class DiskChunkQueue {
  private tail: Promise<void> = Promise.resolve();
  private pending = 0;
  private failure: unknown;
  private hasFailed = false;
  private closed = false;
  constructor(private writer: { write(data: Blob): Promise<void> }, private limit = QUEUE_LIMIT, private onFailure?: (error: unknown) => void, private writeTimeoutMs = STORAGE_TIMEOUT_MS) {
    if (!Number.isSafeInteger(limit) || limit <= 0 || limit > Number.MAX_SAFE_INTEGER / 4) {
      throw new RangeError("INVALID_RECORDING_QUEUE_LIMIT");
    }
    if (!Number.isSafeInteger(writeTimeoutMs) || writeTimeoutMs <= 0 || writeTimeoutMs > 2_147_483_647) {
      throw new RangeError("INVALID_RECORDING_WRITE_TIMEOUT");
    }
  }
  private fail(error: unknown) {
    if (this.hasFailed) return;
    this.hasFailed = true;
    this.failure = error;
    try { this.onFailure?.(error); } catch { /* preserve first storage failure */ }
  }
  append(chunk: Blob): boolean {
    if (this.closed || !chunk.size) return false;
    if (this.hasFailed) return true;
    // Allow final encoder chunks beyond the soft stop threshold, but never
    // retain an unbounded backlog. Failure must invalidate the whole export.
    if (chunk.size > this.limit * 4 - this.pending) {
      this.fail(new Error(WRITE_BACKLOG_ERROR));
      return true;
    }
    this.pending += chunk.size;
    this.tail = this.tail.then(async () => {
      try { if (!this.hasFailed) await withDeadline(() => this.writer.write(chunk), this.writeTimeoutMs, WRITE_TIMEOUT_ERROR); }
      catch (error) { this.fail(error); }
      finally { this.pending -= chunk.size; }
    });
    return this.pending >= this.limit;
  }
  async drain() {
    this.closed = true;
    await this.tail;
    if (this.hasFailed) throw this.failure;
  }
}

export async function openDiskRecording(onFailure?: (error: unknown) => void) {
  const root = await directory();
  const name = PREFIX + crypto.randomUUID() + ".capture";
  let writer: FileSystemWritableFileStream;
  try {
    const handle = await root.getFileHandle(name, { create: true });
    writer = await handle.createWritable();
  } catch (error) {
    await root.removeEntry(name).catch(() => {});
    throw error;
  }
  const queue = new DiskChunkQueue(writer, QUEUE_LIMIT, onFailure);
  let bytes = 0, mime = "", settled = false;
  const abortUncommitted = async () => {
    // A timed-out or rejected abort does not establish that the writer stopped.
    // Leave the unique staging file untouched in that case.
    try {
      await withDeadline(() => writer.abort(), CLEANUP_TIMEOUT_MS, FINALIZE_TIMEOUT_ERROR);
    } catch { return; }
    await withDeadline(() => root.removeEntry(name), CLEANUP_TIMEOUT_MS, FINALIZE_TIMEOUT_ERROR).catch(() => {});
  };
  return {
    name,
    append(chunk: Blob) {
      if (settled || !chunk.size) return false;
      bytes += chunk.size;
      if (!mime && chunk.type) mime = chunk.type;
      return queue.append(chunk);
    },
    async finish(fallback: string, beforeCommit?: (bytes: number, mime: string) => void) {
      if (settled) return null;
      settled = true;
      let commitAttempted = false;
      try {
        await queue.drain();
        if (!bytes) throw new Error("EMPTY_RECORDING");
        beforeCommit?.(bytes, mime || fallback);
        commitAttempted = true;
        await withDeadline(() => writer.close(), STORAGE_TIMEOUT_MS, FINALIZE_TIMEOUT_ERROR);
        const blob = await readRecordingFile(name, mime || fallback);
        if (!bytes || blob.size !== bytes) throw new Error("INCOMPLETE_RECORDING");
        return blob;
      } catch (error) {
        // Once close is attempted, preserve the file and journal. A close
        // timeout can still resolve later; do not race it with abort/delete.
        if (!commitAttempted) await abortUncommitted();
        throw error;
      }
    },
    async discard() {
      if (settled) return;
      settled = true;
      await queue.drain().catch(() => {});
      await abortUncommitted();
    },
  };
}
