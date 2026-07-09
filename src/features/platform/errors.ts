// Milestone 6 — Centralized error handling utilities.
// Wraps async work with retry + friendly messages and pipes to logger.

import { logger, type LogChannel } from "./logger";

export type AppErrorKind =
  | "camera_permission" | "camera_hardware" | "pipeline" | "capture"
  | "export" | "storage_quota" | "network" | "ai" | "plugin" | "unknown";

export class AppError extends Error {
  kind: AppErrorKind;
  cause?: unknown;
  context?: Record<string, unknown>;
  constructor(kind: AppErrorKind, message: string, opts: { cause?: unknown; context?: Record<string, unknown> } = {}) {
    super(message);
    this.name = "AppError";
    this.kind = kind;
    this.cause = opts.cause;
    this.context = opts.context;
  }
}

const FRIENDLY: Record<AppErrorKind, string> = {
  camera_permission: "Camera access is required. Grant permission and try again.",
  camera_hardware:   "The camera is unavailable. Close other apps using the camera and retry.",
  pipeline:          "The imaging pipeline failed. Retrying with a safer configuration.",
  capture:           "Capture failed. Please try again.",
  export:            "Export failed. We saved your work — try exporting again.",
  storage_quota:     "Device storage is full. Free space and retry.",
  network:           "Network error. Check your connection.",
  ai:                "AI processing failed. Try a lighter mode.",
  plugin:            "A plugin misbehaved and was isolated.",
  unknown:           "Something went wrong.",
};

export function friendlyMessage(err: unknown): string {
  if (err instanceof AppError) return FRIENDLY[err.kind];
  if (err instanceof Error && err.message) return err.message;
  return FRIENDLY.unknown;
}

export type RetryOptions = {
  attempts?: number;
  baseDelayMs?: number;
  channel?: LogChannel;
  signal?: AbortSignal;
  onAttempt?: (n: number, err: unknown) => void;
};

export async function withRetry<T>(fn: () => Promise<T>, opts: RetryOptions = {}): Promise<T> {
  const attempts = opts.attempts ?? 3;
  const base = opts.baseDelayMs ?? 200;
  const channel: LogChannel = opts.channel ?? "app";
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    if (opts.signal?.aborted) throw new AppError("unknown", "Cancelled");
    try { return await fn(); }
    catch (err) {
      last = err;
      logger.warn(channel, `attempt ${i + 1}/${attempts} failed`, { error: String(err) });
      opts.onAttempt?.(i + 1, err);
      if (i === attempts - 1) break;
      await new Promise((r) => setTimeout(r, base * 2 ** i));
    }
  }
  throw last;
}

export function installGlobalErrorHandlers() {
  if (typeof window === "undefined") return;
  window.addEventListener("error", (e) => {
    logger.error("app", "window.error", { message: e.message, filename: e.filename });
  });
  window.addEventListener("unhandledrejection", (e) => {
    logger.error("app", "unhandledrejection", { reason: String(e.reason) });
  });
}
