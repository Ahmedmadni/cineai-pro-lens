// Wave C2 — Capture metadata schema.
// Written at capture time by the pipeline and stored alongside the Capture.
// Editable post-hoc via the Metadata Inspector (Wave C3).

export const PROCESSING_VERSION = "cineai-c2-1.0";

export type CaptureMetadata = {
  version: string;
  captureId: string;
  createdAt: number;
  // Camera
  mode: string;
  facing: "user" | "environment";
  resolution: string;
  fps: number;
  ratio: string;
  // Exposure
  iso: number | null;
  shutter: number | null;
  wb: number | null;
  exposureComp: number;
  zoom: number;
  // Look
  filterId: string;
  filterName: string;
  filterIntensity: number;
  lutId: string | null;
  lutName: string | null;
  lutIntensity: number;
  lutBlend: string;
  colorSpace: string;
  // AI / enhancements
  aiModules: string[];
  // Pipeline diagnostics
  renderMs?: number;
  pipelineMs?: number;
  // Free-form extras
  extras: Record<string, unknown>;
};

export function emptyMetadata(): CaptureMetadata {
  return {
    version: PROCESSING_VERSION,
    captureId: "",
    createdAt: Date.now(),
    mode: "photo", facing: "environment",
    resolution: "1080", fps: 30, ratio: "9:16",
    iso: null, shutter: null, wb: null,
    exposureComp: 0, zoom: 1,
    filterId: "none", filterName: "None", filterIntensity: 1,
    lutId: null, lutName: null, lutIntensity: 1, lutBlend: "normal",
    colorSpace: "unknown",
    aiModules: [],
    extras: {},
  };
}
