import { useEffect, useState, useCallback } from "react";
import type { Preset, Mode, Ratio, ResolutionKey } from "../types";
import type { RecordingAudioMode } from "../engine/video/audio/recordingAudio";
import { webWorkingSpace } from "../engine/color/outputPolicy";
import type { CompositionType } from "../components/overlays/CompositionOverlays";


const STORAGE_KEY = "cineai:settings:v1";
const PRESETS_KEY = "cineai:presets:v1";

export type Settings = {
  mode: Mode;
  filterId: string;
  filterIntensity: number;
  filterCategory: string;
  resolution: ResolutionKey;
  fps: number;
  bitrate: number;
  ratio: Ratio;
  grid: boolean;
  mirror: boolean;
  micOn: boolean;
  audioMonitor: boolean;
  recordingAudio: RecordingAudioMode;
  timerSec: number;
  stabilization: boolean;
  hdr: boolean;
  raw: boolean;
  showHistogram: boolean;
  focusPeaking: boolean;
  zebra: boolean;
  iso: number | null;
  shutter: number | null;
  wb: number | null;
  focusManual: number | null;
  // Pro HUD / assistants
  autoMode: boolean;
  showExposurePanel: boolean;
  showExposureMeter: boolean;
  showLevel: boolean;
  showComposition: boolean;
  showGoldenRatio: boolean;
  showReadiness: boolean;
  showClipping: boolean;
  // Live exposure overlays
  zebraThreshold: number;          // 0..255 (default 235)
  clipThreshold: number;           // 0..255 (default 250)
  shadowsClip: boolean;            // show shadow clipping in blue
  shadowThreshold: number;         // 0..255 (default 6)
  // Smart detection
  faceDetection: boolean;          // auto in portrait/beauty
  docEdges: boolean;               // auto in doc
  // Wave B — diagnostics + assistant
  showWaveform: boolean;
  showVectorscope: boolean;
  showLumaHistogram: boolean;
  composition: CompositionType;
  sceneAssistant: boolean;
  contextualHud: boolean;
  // Wave C1 — Live filter engine + filter UX
  useFilterEngine: boolean;
  filterFavorites: string[];
  filterRecents: string[];
  beforeAfter: boolean;
  beforeAfterFraction: number;
  // Wave C2 — LUT engine + color management + diagnostics
  lutId: string | null;
  lutIntensity: number;
  lutBlend: "normal" | "multiply" | "screen" | "overlay" | "soft-light";
  lutFavorites: string[];
  lutRecents: string[];
  colorSpace: "sRGB" | "DisplayP3" | "Rec709";
  showDiagnostics: boolean;
};


export const DEFAULT_SETTINGS: Settings = {
  mode: "photo",
  filterId: "none",
  filterIntensity: 1,
  filterCategory: "all",
  resolution: "1080",
  fps: 30,
  bitrate: 24_000_000,
  ratio: "9:16",
  grid: false,
  mirror: true,
  micOn: true,
  audioMonitor: false,
  recordingAudio: "raw",
  timerSec: 0,
  stabilization: true,
  hdr: false,
  raw: false,
  showHistogram: false,
  focusPeaking: false,
  zebra: false,
  iso: null,
  shutter: null,
  wb: null,
  focusManual: null,
  autoMode: true,
  showExposurePanel: true,
  showExposureMeter: true,
  showLevel: false,
  showComposition: false,
  showGoldenRatio: false,
  showReadiness: true,
  showClipping: true,
  zebraThreshold: 235,
  clipThreshold: 250,
  shadowsClip: false,
  shadowThreshold: 6,
  faceDetection: true,
  docEdges: true,
  showWaveform: false,
  showVectorscope: false,
  showLumaHistogram: false,
  composition: "off",
  sceneAssistant: true,
  contextualHud: true,
  useFilterEngine: true,
  filterFavorites: [],
  filterRecents: [],
  beforeAfter: false,
  beforeAfterFraction: 0.5,
  lutId: null,
  lutIntensity: 1,
  lutBlend: "normal",
  lutFavorites: [],
  lutRecents: [],
  colorSpace: "sRGB",
  showDiagnostics: false,
};


function load<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

/** Presets are a list, not a settings object. Older builds spread a parsed
 * array into an object with numeric keys on hydration and saved it back.
 * Restore that specific legacy shape so previously saved presets are visible. */
export function decodeSavedPresets(raw: string | null): Preset[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    if (Array.isArray(value)) return value as Preset[];
    if (!value || typeof value !== "object") return [];
    const keys = Object.keys(value);
    if (!keys.every((key, index) => key === String(index))) return [];
    return Object.values(value) as Preset[];
  } catch {
    return [];
  }
}

function save(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* quota */ }
}

export function useSettingsStore() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const loaded = load(STORAGE_KEY, DEFAULT_SETTINGS);
    setSettings({ ...loaded, colorSpace: webWorkingSpace(loaded.colorSpace) });
    let rawPresets: string | null = null;
    try { rawPresets = localStorage.getItem(PRESETS_KEY); } catch { /* unavailable */ }
    setPresets(decodeSavedPresets(rawPresets));
    setHydrated(true);
  }, []);

  useEffect(() => { if (hydrated) save(STORAGE_KEY, settings); }, [settings, hydrated]);
  useEffect(() => { if (hydrated) save(PRESETS_KEY, presets); }, [presets, hydrated]);

  const update = useCallback(<K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((s) => ({ ...s, [key]: key === "colorSpace" ? webWorkingSpace(value) : value }));
  }, []);

  const reset = useCallback(() => setSettings(DEFAULT_SETTINGS), []);

  const savePreset = useCallback((name: string) => {
    const p: Preset = {
      id: crypto.randomUUID(),
      name,
      mode: settings.mode,
      filterId: settings.filterId,
      filterIntensity: settings.filterIntensity,
      resolution: settings.resolution,
      fps: settings.fps,
      bitrate: settings.bitrate,
      ratio: settings.ratio,
      iso: settings.iso,
      shutter: settings.shutter,
      wb: settings.wb,
      exposure: 0,
      zoom: 1,
      stabilization: settings.stabilization,
      hdr: settings.hdr,
      raw: settings.raw,
    };
    setPresets((p2) => [p, ...p2]);
    return p;
  }, [settings]);

  const applyPreset = useCallback((p: Preset) => {
    setSettings((s) => ({
      ...s,
      mode: p.mode,
      filterId: p.filterId,
      filterIntensity: p.filterIntensity,
      resolution: p.resolution,
      fps: p.fps,
      bitrate: p.bitrate,
      ratio: p.ratio,
      iso: p.iso,
      shutter: p.shutter,
      wb: p.wb,
      stabilization: p.stabilization,
      hdr: p.hdr,
      raw: p.raw,
    }));
  }, []);

  const deletePreset = useCallback((id: string) => {
    setPresets((arr) => arr.filter((x) => x.id !== id));
  }, []);

  return { settings, update, reset, presets, savePreset, applyPreset, deletePreset };
}
