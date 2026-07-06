// Milestone 4 — Stabilization catalog.
// Real algorithmic stabilization requires WebGPU / native APIs.
// This module exposes descriptive presets that map to MediaTrackConstraints
// hints, CSS transform smoothing, and future AI stabilization plug-ins.
import type { StabilizationMode } from "./types";

export type StabilizationSpec = {
  id: StabilizationMode;
  label: string;
  description: string;
  /** Aggressiveness of frame smoothing 0..1 */
  smoothing: number;
  /** Crop factor applied for headroom (1 = no crop) */
  crop: number;
  /** Preferred browser constraint hint */
  hint: "none" | "on" | "auto";
};

export const STABILIZATION_MODES: Record<StabilizationMode, StabilizationSpec> = {
  off:        { id: "off",        label: "إيقاف",    description: "بدون تثبيت — أفضل جودة",   smoothing: 0.00, crop: 1.00, hint: "none" },
  standard:   { id: "standard",   label: "قياسي",    description: "تثبيت خفيف للاستخدام العام", smoothing: 0.25, crop: 1.03, hint: "on"   },
  enhanced:   { id: "enhanced",   label: "معزز",     description: "تثبيت أقوى — يقلل الاهتزاز", smoothing: 0.45, crop: 1.05, hint: "on"   },
  walking:    { id: "walking",    label: "مشي",      description: "مناسب أثناء المشي",           smoothing: 0.60, crop: 1.08, hint: "on"   },
  running:    { id: "running",    label: "جري",      description: "تثبيت قوي أثناء الجري",       smoothing: 0.80, crop: 1.12, hint: "on"   },
  tripod:     { id: "tripod",     label: "ترايبود",  description: "تثبيت افتراضي مع تصحيح دقيق", smoothing: 0.15, crop: 1.01, hint: "auto" },
  cinematic:  { id: "cinematic",  label: "سينمائي",  description: "منحنى حركة ناعم",             smoothing: 0.55, crop: 1.06, hint: "on"   },
};

export function stabilizationConstraints(mode: StabilizationMode): MediaTrackConstraintSet[] {
  const spec = STABILIZATION_MODES[mode];
  if (spec.hint === "none") return [];
  return [{ ...(spec.hint === "on" ? { advanced: [{}] } : {}) } as unknown as MediaTrackConstraintSet];
}
