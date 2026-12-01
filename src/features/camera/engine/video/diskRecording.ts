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
  const file = await (await (await directory()).getFileHandle(name)).getFile();
  return file.slice(0, file.size, mime);
}

/** Sequential writer: release each chunk once written and bound the pending queue. */
export class DiskChunkQueue {
  private tail: Promise<void> = Promise.resolve();
  private pending = 0;
  private failure: unknown;
  private hasFailed = false;
  private closed = false;
  constructor(private writer: { write(data: Blob): Promise<void> }, private limit = QUEUE_LIMIT, private onFailure?: (error: unknown) => void) {}
  append(chunk: Blob): boolean {
    if (this.closed || !chunk.size) return false;
    if (this.hasFailed) return true;
    this.pending += chunk.size;
    this.tail = this.tail.then(async () => {
      try { if (!this.hasFailed) await this.writer.write(chunk); }
      catch (error) { this.hasFailed = true; this.failure = error; try { this.onFailure?.(error); } catch { /* preserve storage failure */ } }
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
        await writer.close();
        const blob = await readRecordingFile(name, mime || fallback);
        if (!bytes || blob.size !== bytes) throw new Error("INCOMPLETE_RECORDING");
        return blob;
      } catch (error) {
        await writer.abort().catch(() => {});
        // Once close is attempted the commit outcome can be uncertain. Preserve the file and journal.
        if (!commitAttempted) await root.removeEntry(name).catch(() => {});
        throw error;
      }
    },
    async discard() {
      if (settled) return;
      settled = true;
      await queue.drain().catch(() => {});
      await writer.abort().catch(() => {});
      await root.removeEntry(name).catch(() => {});
    },
  };
}
