/** Select distinct decoded frames on a media-time grid, without catch-up bursts. */
export class FrameCadence {
  private previous = -Infinity;
  private next = -Infinity;
  private readonly interval: number;
  constructor(fps: number) {
    if (!Number.isFinite(fps) || fps <= 0 || fps > 60) throw new Error("Invalid recording FPS");
    this.interval = 1 / fps;
  }
  accept(mediaSeconds: number): boolean {
    if (!Number.isFinite(mediaSeconds) || mediaSeconds < 0 || mediaSeconds <= this.previous) return false;
    this.previous = mediaSeconds;
    if (this.next === -Infinity) { this.next = mediaSeconds + this.interval; return true; }
    // Small tolerance for timestamp rounding. Missed intervals are skipped.
    const tolerance = 0.001;
    if (mediaSeconds + tolerance < this.next) return false;
    const steps = Math.max(1, Math.floor((mediaSeconds + tolerance - this.next) / this.interval) + 1);
    this.next += steps * this.interval;
    return true;
  }
}
