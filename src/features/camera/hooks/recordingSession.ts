/** Isolate chunks and capture metadata for every recording. */
export class RecordingSession<T> {
  private chunks: Blob[] = [];
  private settled = false;
  constructor(readonly metadata: T) {}
  append(chunk: Blob) {
    if (!this.settled && chunk.size) this.chunks.push(chunk);
  }
  finish(mimeType: string): Blob | null {
    if (this.settled) return null;
    this.settled = true;
    const chunks = this.chunks;
    this.chunks = [];
    if (!chunks.length) return null;
    return new Blob(chunks, { type: chunks.find(chunk => chunk.type)?.type || mimeType });
  }
  discard() {
    this.settled = true;
    this.chunks = [];
  }
}
export function recorderFormats(hasAudio: boolean): string[] {
  return hasAudio
    ? ["video/mp4", "video/webm;codecs=vp8,opus", "video/webm;codecs=vp9,opus", "video/webm"]
    : ["video/mp4", "video/webm;codecs=vp8", "video/webm;codecs=vp9", "video/webm"];
}
