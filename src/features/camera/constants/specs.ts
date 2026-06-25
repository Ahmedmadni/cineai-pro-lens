import type { Ratio, ResolutionKey } from "../types";

export const RESOLUTIONS: Record<ResolutionKey, { w: number; h: number; label: string }> = {
  "8k":   { w: 7680, h: 4320, label: "8K" },
  "4k":   { w: 3840, h: 2160, label: "4K" },
  "1440": { w: 2560, h: 1440, label: "2K" },
  "1080": { w: 1920, h: 1080, label: "FHD" },
  "720":  { w: 1280, h: 720,  label: "HD" },
  "480":  { w: 854,  h: 480,  label: "SD" },
};

export const FPS_OPTIONS = [24, 25, 30, 48, 50, 60, 120, 240];

export const BITRATE_OPTIONS = [
  { id: "low",    label: "منخفض",  value:  4_000_000 },
  { id: "med",    label: "متوسط",   value: 12_000_000 },
  { id: "high",   label: "عالي",    value: 24_000_000 },
  { id: "cinema", label: "سينمائي", value: 50_000_000 },
  { id: "max",    label: "أقصى",    value: 100_000_000 },
];

export const RATIOS: { id: Ratio; label: string }[] = [
  { id: "full", label: "كامل" },
  { id: "9:16", label: "9:16" },
  { id: "4:3",  label: "4:3" },
  { id: "1:1",  label: "1:1" },
  { id: "16:9", label: "16:9" },
  { id: "21:9", label: "21:9" },
];

export const TIMER_OPTIONS = [0, 3, 5, 10];

export const ISO_VALUES = [50, 100, 200, 400, 800, 1600, 3200, 6400];
export const SHUTTER_VALUES = [
  1/8000, 1/4000, 1/2000, 1/1000, 1/500, 1/250, 1/125, 1/60, 1/30, 1/15, 1/8, 1/4, 1/2, 1, 2, 4, 8, 15, 30,
];
export const WB_PRESETS = [
  { id: "auto",   label: "تلقائي", value: null },
  { id: "candle", label: "شمعة",   value: 2000 },
  { id: "tung",   label: "تنغستن", value: 3200 },
  { id: "fluor",  label: "فلوري",  value: 4000 },
  { id: "day",    label: "نهاري",  value: 5500 },
  { id: "cloud",  label: "غائم",   value: 6500 },
  { id: "shade",  label: "ظل",     value: 7500 },
];

export function ratioAspect(r: Ratio): string | undefined {
  switch (r) {
    case "16:9": return "16/9";
    case "9:16": return "9/16";
    case "4:3":  return "4/3";
    case "1:1":  return "1/1";
    case "21:9": return "21/9";
    case "full": return undefined;
  }
}

export function formatShutter(v: number): string {
  if (v >= 1) return `${v}″`;
  return `1/${Math.round(1 / v)}`;
}
