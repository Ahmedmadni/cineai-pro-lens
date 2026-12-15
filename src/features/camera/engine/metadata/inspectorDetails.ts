import type { Capture } from "../../types";
import type { VideoProbe } from "../video/probeVideo";
import { MetadataStore } from "./sidecar";

type RecordValue = Record<string, unknown>;
const record = (value: unknown): value is RecordValue => !!value && typeof value === "object" && !Array.isArray(value);
const own = (value: RecordValue | null, key: string): unknown => value && Object.hasOwn(value, key) ? value[key] : undefined;
const text = (value: unknown): string | null => typeof value === "string" && value.trim() ? value.trim() : null;
const finite = (value: unknown): number | null => typeof value === "number" && Number.isFinite(value) ? value : null;
const positive = (value: unknown): number | null => typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
const intensity = (value: unknown): number | null => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;

export function captureDimensions(width: unknown, height: unknown) {
  if (typeof width !== "number" || typeof height !== "number" || !Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0) return null;
  let a = width, b = height;
  while (b) { const remainder = a % b; a = b; b = remainder; }
  return { resolution: `${width}×${height}`, ratio: `${width / a}:${height / a}` };
}

export function formatRecordedShutter(seconds: number | null): string | null {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return null;
  const inverse = 1 / seconds;
  return seconds >= 1 || !Number.isFinite(inverse) || Math.abs(inverse - Math.round(inverse)) > 1e-6 ? `${seconds} ث` : `1/${Math.round(inverse)} ث`;
}

export function readInspectorSidecar(id: string): unknown {
  try { const value: unknown = MetadataStore.get(id); return record(value) && own(value, "captureId") === id ? value : null; } catch { return null; }
}

/** A read-only projection: saved settings never become measured file claims. */
export function buildInspectorDetails(capture: Capture, stored: unknown, observed: VideoProbe | null = null) {
  const saved = record(stored) && own(stored, "captureId") === capture.id ? stored : null;
  const videoDimensions = observed ? captureDimensions(observed.width, observed.height) : null;
  const dimensions = capture.type === "video" ? videoDimensions : captureDimensions(capture.width, capture.height);
  const observedFile = capture.type === "video" && observed && videoDimensions ? { width: observed.width, height: observed.height,
    durationSeconds: positive(observed.durationSeconds), averageBitrate: positive(observed.averageBitrate) } : null;
  const ai = own(saved, "aiModules");
  const extras = own(saved, "extras");
  const facing = own(saved, "facing");
  const timestamp = finite(capture.createdAt);
  return {
    captureId: capture.id, createdAt: timestamp !== null && Number.isFinite(new Date(timestamp).getTime()) ? timestamp : null, mode: text(capture.mode),
    metadataSource: saved ? "stored-sidecar" as const : "capture-record" as const,
    dimensionsSource: dimensions ? capture.type === "video" ? "video-file" as const : "capture-record" as const : null,
    resolution: dimensions?.resolution ?? null, ratio: dimensions?.ratio ?? null,
    fps: null, declaredFps: positive(own(saved, "fps")),
    facing: facing === "user" || facing === "environment" ? facing : null,
    iso: positive(own(saved, "iso")), shutter: positive(own(saved, "shutter")), wb: positive(own(saved, "wb")),
    exposureComp: finite(own(saved, "exposureComp")), zoom: positive(own(saved, "zoom")),
    filterName: text(capture.filter) ?? text(own(saved, "filterName")), filterId: text(own(saved, "filterId")), filterIntensity: intensity(own(saved, "filterIntensity")),
    lutId: text(own(saved, "lutId")), lutName: text(own(saved, "lutName")), lutIntensity: intensity(own(saved, "lutIntensity")), lutBlend: text(own(saved, "lutBlend")),
    colorSpace: null, declaredColorSpace: text(own(saved, "colorSpace")),
    aiModules: Array.isArray(ai) ? [...new Set(ai.map(text).filter((value): value is string => value !== null))] : [],
    version: text(own(saved, "version")), renderMs: finite(own(saved, "renderMs")), pipelineMs: finite(own(saved, "pipelineMs")),
    extras: record(extras) ? extras : {}, observedFile, mime: capture.blob?.type || null,
  };
}
