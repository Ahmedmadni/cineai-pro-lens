// Milestone 4 — Professional recording presets.
import type { RecordingPreset, RecordingPresetId } from "./types";

export const RECORDING_PRESETS: Record<RecordingPresetId, RecordingPreset> = {
  cinema: {
    id: "cinema", label: "سينمائي",
    description: "24fps · 180° shutter · Cinema color · تثبيت سينمائي",
    fps: 24, bitrate: 50_000_000, shutter: 1 / 48,
    colorProfile: "cinema", stabilization: "cinematic",
    audio: "cinema", dynamicRange: "extended",
  },
  documentary: {
    id: "documentary", label: "وثائقي",
    description: "25fps · Flat · تثبيت معزز · صوت واضح",
    fps: 25, bitrate: 30_000_000, shutter: 1 / 50,
    colorProfile: "flat", stabilization: "enhanced",
    audio: "voice", dynamicRange: "extended",
  },
  interview: {
    id: "interview", label: "مقابلة",
    description: "30fps · بشرة طبيعية · صوت صوتي · ترايبود",
    fps: 30, bitrate: 24_000_000, shutter: 1 / 60,
    colorProfile: "standard", stabilization: "tripod",
    audio: "voice", dynamicRange: "sdr",
  },
  vlog: {
    id: "vlog", label: "فلوغ",
    description: "30fps · قياسي · تثبيت معزز · صوت متعدد",
    fps: 30, bitrate: 20_000_000, shutter: null,
    colorProfile: "standard", stabilization: "enhanced",
    audio: "voice", dynamicRange: "sdr",
  },
  travel: {
    id: "travel", label: "سفر",
    description: "30fps · HDR · مشي · صوت محيطي",
    fps: 30, bitrate: 24_000_000, shutter: null,
    colorProfile: "hdr", stabilization: "walking",
    audio: "ambient", dynamicRange: "hdr",
  },
  sports: {
    id: "sports", label: "رياضة",
    description: "60fps · تثبيت جري · شاتر سريع",
    fps: 60, bitrate: 35_000_000, shutter: 1 / 250,
    colorProfile: "standard", stabilization: "running",
    audio: "ambient", dynamicRange: "sdr",
  },
  action: {
    id: "action", label: "أكشن",
    description: "60fps · تثبيت سينمائي · Bitrate عالي",
    fps: 60, bitrate: 50_000_000, shutter: 1 / 120,
    colorProfile: "flat", stabilization: "cinematic",
    audio: "ambient", dynamicRange: "extended",
  },
  night: {
    id: "night", label: "ليلي",
    description: "24fps · شاتر بطيء · تقليل ضوضاء عالي",
    fps: 24, bitrate: 40_000_000, shutter: 1 / 24,
    colorProfile: "cinema", stabilization: "tripod",
    audio: "ambient", dynamicRange: "extended",
  },
  hdr: {
    id: "hdr", label: "HDR",
    description: "30fps · Rec.709 · نطاق ديناميكي واسع",
    fps: 30, bitrate: 60_000_000, shutter: null,
    colorProfile: "hdr", stabilization: "enhanced",
    audio: "cinema", dynamicRange: "hdr",
  },
};

export const RECORDING_PRESET_LIST = Object.values(RECORDING_PRESETS);
