// Milestone 4 — Video processing pipeline.
// A modular, replaceable stage graph for live video frames. Real-time GPU
// filtering and LUT rendering happen in WebGLFilterRenderer (Wave C1/C2);
// this pipeline coordinates *policy* — which stages are enabled, what
// stabilization/color/audio profile is active — and exposes a single
// facade that the recorder + HUD consume.
import type {
  ColorProfile, RecordingPreset, StabilizationMode, VideoStageId, AudioProfileId,
} from "./types";
import { RECORDING_PRESETS } from "./presets";
import { STABILIZATION_MODES } from "./stabilization";

export type VideoPipelineState = {
  presetId: RecordingPreset["id"] | null;
  fps: number;
  bitrate: number;
  colorProfile: ColorProfile;
  stabilization: StabilizationMode;
  audioProfile: AudioProfileId;
  lutId: string | null;
  aiModules: string[];
  enabledStages: Set<VideoStageId>;
};

export const DEFAULT_STAGES: VideoStageId[] = [
  "source", "frameScheduler", "frameBuffer", "gpu",
  "stabilize", "denoise", "color", "lut", "ai",
  "encoder", "queue", "storage",
];

export class VideoPipeline {
  private state: VideoPipelineState = {
    presetId: null,
    fps: 30, bitrate: 24_000_000,
    colorProfile: "standard", stabilization: "standard",
    audioProfile: "voice",
    lutId: null, aiModules: [],
    enabledStages: new Set(DEFAULT_STAGES),
  };
  private listeners = new Set<(s: VideoPipelineState) => void>();

  get(): VideoPipelineState { return this.state; }

  applyPreset(id: RecordingPreset["id"]) {
    const p = RECORDING_PRESETS[id];
    this.state = {
      ...this.state,
      presetId: p.id,
      fps: p.fps, bitrate: p.bitrate,
      colorProfile: p.colorProfile,
      stabilization: p.stabilization,
      audioProfile: p.audio,
    };
    this.emit();
  }
  setStabilization(mode: StabilizationMode) {
    if (this.state.stabilization === mode) return;
    this.state = { ...this.state, stabilization: mode }; this.emit();
  }
  setLut(id: string | null) {
    if (this.state.lutId === id) return;
    this.state = { ...this.state, lutId: id }; this.emit();
  }
  setAiModules(ids: string[]) {
    const cur = this.state.aiModules;
    if (cur.length === ids.length && cur.every((v, i) => v === ids[i])) return;
    this.state = { ...this.state, aiModules: ids }; this.emit();
  }
  toggleStage(id: VideoStageId, enabled: boolean) {
    const next = new Set(this.state.enabledStages);
    enabled ? next.add(id) : next.delete(id);
    this.state = { ...this.state, enabledStages: next }; this.emit();
  }

  /** Suggested crop factor for the preview based on active stabilization. */
  cropFactor(): number { return STABILIZATION_MODES[this.state.stabilization].crop; }

  subscribe(fn: (s: VideoPipelineState) => void) {
    this.listeners.add(fn); fn(this.state);
    return () => this.listeners.delete(fn);
  }
  private emit() { for (const l of this.listeners) { try { l(this.state); } catch { /* noop */ } } }
}

let singleton: VideoPipeline | null = null;
export function getVideoPipeline(): VideoPipeline {
  if (!singleton) singleton = new VideoPipeline();
  return singleton;
}
