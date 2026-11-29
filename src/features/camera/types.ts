export type Mode =
  | "photo" | "video" | "pro" | "portrait" | "night"
  | "panorama" | "macro" | "slowmo" | "timelapse" | "hyperlapse"
  | "longexposure" | "hdr" | "burst" | "dual" | "beauty"
  | "doc" | "qr" | "multishot";

export type Facing = "user" | "environment";
export type Ratio = "full" | "16:9" | "4:3" | "1:1" | "9:16" | "21:9";

export type FilterDef = {
  id: string;
  name: string;
  category: FilterCategory;
  css: string;
};

export type FilterCategory =
  | "cinematic" | "film" | "portrait" | "bw" | "vintage"
  | "color" | "cartoon" | "anime" | "sketch" | "ai";

export type Capture = {
  id: string;
  type: "photo" | "video";
  url: string;
  blob: Blob;
  /** OPFS backing file, retained until local gallery deletion. */
  localFile?: string;
  filter: string;
  mode: Mode;
  createdAt: number;
  width?: number;
  height?: number;
};

export type ResolutionKey = "8k" | "4k" | "1440" | "1080" | "720" | "480";

export type Preset = {
  id: string;
  name: string;
  mode: Mode;
  filterId: string;
  filterIntensity: number;
  resolution: ResolutionKey;
  fps: number;
  bitrate: number;
  ratio: Ratio;
  iso: number | null;
  shutter: number | null;
  wb: number | null;
  exposure: number;
  zoom: number;
  stabilization: boolean;
  hdr: boolean;
  raw: boolean;
};

export type DeviceCapabilities = {
  zoom: { min: number; max: number; step: number } | null;
  exposure: { min: number; max: number; step: number } | null;
  iso: { min: number; max: number; step: number } | null;
  shutter: { min: number; max: number; step: number } | null;
  wb: { min: number; max: number; step: number } | null;
  focus: { min: number; max: number; step: number } | null;
  torch: boolean;
  facingModes: string[];
  exposureModes?: string[];
  wbModes?: string[];
  focusModes?: string[];
};
