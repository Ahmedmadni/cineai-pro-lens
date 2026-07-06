// Milestone 4 — Video metadata sidecar (parallel to still MetadataStore).
import type { VideoMetadata } from "./types";

const KEY = "cineai:video-meta:v1";
export const VIDEO_PROCESSING_VERSION = "cineai-m4-1.0";

type Store = Record<string, VideoMetadata>;
function read(): Store {
  if (typeof localStorage === "undefined") return {};
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; }
}
function write(s: Store) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* quota */ } }

export const VideoMetadataStore = {
  get(id: string): VideoMetadata | null { return read()[id] ?? null; },
  put(m: VideoMetadata) { const s = read(); s[m.clipId] = m; write(s); },
  update(id: string, patch: Partial<VideoMetadata>) {
    const s = read(); if (!s[id]) return; s[id] = { ...s[id], ...patch }; write(s);
  },
  remove(id: string) { const s = read(); delete s[id]; write(s); },
  all(): VideoMetadata[] { return Object.values(read()).sort((a, b) => b.createdAt - a.createdAt); },
  exportJson(id: string): string | null { const m = this.get(id); return m ? JSON.stringify(m, null, 2) : null; },
};

export function emptyVideoMetadata(): VideoMetadata {
  return {
    version: VIDEO_PROCESSING_VERSION,
    clipId: "", createdAt: Date.now(), durationMs: 0,
    resolution: "1080", fps: 30, codec: "vp9", container: "webm",
    bitrate: 24_000_000, colorProfile: "standard",
    lutId: null, lutName: null,
    stabilization: "standard", aiModules: [],
    audio: { source: "internal", profile: "voice" },
    gps: null, processingVersion: VIDEO_PROCESSING_VERSION, extras: {},
  };
}
