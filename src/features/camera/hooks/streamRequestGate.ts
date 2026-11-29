/** Reject late camera acquisitions after a switch, teardown or backgrounding. */
export class StreamRequestGate {
  private generation = 0;

  begin(): number {
    return ++this.generation;
  }

  invalidate(): void {
    ++this.generation;
  }

  isCurrent(request: number): boolean {
    return request === this.generation;
  }

  accept(request: number, stream: Pick<MediaStream, "getTracks">): boolean {
    if (this.isCurrent(request)) return true;
    stream.getTracks().forEach((track) => track.stop());
    return false;
  }
}
