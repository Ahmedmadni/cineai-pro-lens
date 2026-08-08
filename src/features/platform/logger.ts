// Milestone 6 — Structured logger with levels + scoped channels.
// Production-safe: at level "silent" the fast path is a single comparison.
// Consumers: camera, video, ai, pipeline, export, timeline, pwa, storage,
// plugins, performance.

export type LogLevel = "debug" | "info" | "warn" | "error" | "silent";
export type LogChannel =
  | "camera"
  | "video"
  | "ai"
  | "pipeline"
  | "export"
  | "timeline"
  | "pwa"
  | "storage"
  | "plugins"
  | "performance"
  | "app"
  | "ui";

export type LogEntry = {
  ts: number;
  level: Exclude<LogLevel, "silent">;
  channel: LogChannel;
  message: string;
  data?: Record<string, unknown>;
};

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};

type Sink = (e: LogEntry) => void;

class LoggerImpl {
  private level: LogLevel =
    typeof import.meta !== "undefined" && import.meta.env?.PROD ? "warn" : "info";
  private ring: LogEntry[] = [];
  private capacity = 500;
  private sinks: Sink[] = [];

  setLevel(l: LogLevel) {
    this.level = l;
  }
  getLevel() {
    return this.level;
  }
  addSink(s: Sink) {
    this.sinks.push(s);
    return () => {
      this.sinks = this.sinks.filter((x) => x !== s);
    };
  }
  snapshot(): LogEntry[] {
    return this.ring.slice();
  }
  clear() {
    this.ring = [];
  }

  log(
    level: Exclude<LogLevel, "silent">,
    channel: LogChannel,
    message: string,
    data?: Record<string, unknown>,
  ) {
    if (LEVEL_WEIGHT[level] < LEVEL_WEIGHT[this.level]) return;
    const entry: LogEntry = { ts: Date.now(), level, channel, message, data };
    this.ring.push(entry);
    if (this.ring.length > this.capacity) this.ring.shift();

    const fn =
      level === "error"
        ? console.error
        : level === "warn"
          ? console.warn
          : level === "info"
            ? console.info
            : console.debug;
    fn(`[${channel}]`, message, data ?? "");
    for (const s of this.sinks) {
      try {
        s(entry);
      } catch {
        /* ignore */
      }
    }
  }
  debug(c: LogChannel, m: string, d?: Record<string, unknown>) {
    this.log("debug", c, m, d);
  }
  info(c: LogChannel, m: string, d?: Record<string, unknown>) {
    this.log("info", c, m, d);
  }
  warn(c: LogChannel, m: string, d?: Record<string, unknown>) {
    this.log("warn", c, m, d);
  }
  error(c: LogChannel, m: string, d?: Record<string, unknown>) {
    this.log("error", c, m, d);
  }

  scoped(channel: LogChannel) {
    return {
      debug: (m: string, d?: Record<string, unknown>) => this.debug(channel, m, d),
      info: (m: string, d?: Record<string, unknown>) => this.info(channel, m, d),
      warn: (m: string, d?: Record<string, unknown>) => this.warn(channel, m, d),
      error: (m: string, d?: Record<string, unknown>) => this.error(channel, m, d),
    };
  }
}

export const logger = new LoggerImpl();
