/** Values observed from the recording source, not proof of encoded frame rate. */
export type SourceMetrics = { width: number | null; height: number | null; fps: number | null; encoderBitrate: number | null; audio: boolean };
const positive = (v: unknown): number | null => typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;
export function sourceMetrics(settings: MediaTrackSettings, encoderBitrate: number, audio: boolean): SourceMetrics {
  return { width: positive(settings.width), height: positive(settings.height), fps: positive(settings.frameRate), encoderBitrate: positive(encoderBitrate), audio };
}
export function averageBitrate(bytes: number, durationSeconds: number): number | null {
  if (!Number.isFinite(bytes) || bytes <= 0 || !Number.isFinite(durationSeconds) || durationSeconds <= 0) return null;
  return Math.round(bytes * 8 / durationSeconds);
}
export class ActiveRecordingClock {
  private accumulated = 0;
  private since: number | null = null;
  start(now: number) { if (this.since === null) this.since = now; }
  pause(now: number) {
    if (this.since !== null) this.accumulated += Math.max(0, now - this.since);
    this.since = null;
  }
  seconds(now: number) { return (this.accumulated + (this.since === null ? 0 : Math.max(0, now - this.since))) / 1000; }
}
