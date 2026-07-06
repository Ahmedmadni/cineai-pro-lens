// Milestone 4 — Video engine core types.
// A dedicated video processing pipeline separated from still-image capture,
// sharing reusable modules (LUT, AI registry, metadata, perf).

export type VideoStageId =
  | "source"
  | "frameScheduler"
  | "frameBuffer"
  | "gpu"
  | "stabilize"
  | "denoise"
  | "color"
  | "lut"
  | "ai"
  | "encoder"
  | "queue"
  | "storage";

export type StabilizationMode =
  | "off" | "standard" | "enhanced" | "walking" | "running" | "tripod" | "cinematic";

export type ColorProfile = "standard" | "flat" | "cinema" | "log" | "hdr" | "rec709";

export type VideoCodec = "h264" | "vp9" | "vp8" | "hevc" | "av1";
export type VideoContainer = "mp4" | "webm" | "mov";

export type RecordingPresetId =
  | "cinema" | "documentary" | "interview" | "vlog"
  | "travel" | "sports" | "action" | "night" | "hdr";

export type AudioProfileId = "voice" | "music" | "ambient" | "cinema" | "off";

export type RecordingPreset = {
  id: RecordingPresetId;
  label: string;
  description: string;
  fps: number;
  bitrate: number;
  shutter: number | null;      // preferred shutter (auto if null)
  colorProfile: ColorProfile;
  stabilization: StabilizationMode;
  audio: AudioProfileId;
  dynamicRange: "sdr" | "hdr" | "extended";
};

export type VideoMetadata = {
  version: string;
  clipId: string;
  createdAt: number;
  durationMs: number;
  resolution: string;
  fps: number;
  codec: VideoCodec | string;
  container: VideoContainer | string;
  bitrate: number;
  colorProfile: ColorProfile;
  lutId: string | null;
  lutName: string | null;
  stabilization: StabilizationMode;
  aiModules: string[];
  audio: {
    source: "internal" | "external" | "bluetooth" | "none";
    micLabel?: string;
    profile: AudioProfileId;
    sampleRate?: number;
    channels?: number;
  };
  gps?: { lat: number; lng: number } | null;
  processingVersion: string;
  extras: Record<string, unknown>;
};
