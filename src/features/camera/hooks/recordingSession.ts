/** Isolate chunks and capture metadata for every recording. */
export class RecordingSession<T> {
  private chunks: Blob[] = [];
  private settled = false;
  private bytes = 0;
  constructor(readonly metadata: T, private readonly softLimitBytes = Infinity) {}
  get bufferedBytes() { return this.bytes; }
  append(chunk: Blob) {
    if (this.settled || !chunk.size) return false;
    this.chunks.push(chunk);
    this.bytes += chunk.size;
    return this.bytes >= this.softLimitBytes;
  }
  finish(mimeType: string): Blob | null {
    if (this.settled) return null;
    this.settled = true;
    const chunks = this.chunks;
    this.chunks = [];
    this.bytes = 0;
    if (!chunks.length) return null;
    return new Blob(chunks, { type: chunks.find(chunk => chunk.type)?.type || mimeType });
  }
  discard() {
    this.settled = true;
    this.chunks = [];
    this.bytes = 0;
  }
}

/** Soft session limit, not a measurement of JS heap or free device RAM. */
export function recordingBudget(deviceMemoryGB?: number) {
  return (typeof deviceMemoryGB === "number" && deviceMemoryGB >= 6 ? 256 : 128) * 1024 * 1024;
}
export function recorderFormats(hasAudio: boolean): string[] {
  return hasAudio
    ? ["video/mp4", "video/webm;codecs=vp8,opus", "video/webm;codecs=vp9,opus", "video/webm"]
    : ["video/mp4", "video/webm;codecs=vp8", "video/webm;codecs=vp9", "video/webm"];
}
