import { useEffect, useMemo, useRef } from "react";
import type { Mode } from "../types";
import type { Settings } from "./useSettingsStore";
import type { SceneAnalysis } from "./useSceneAnalysis";

type AutoState = {
  /** Localized short status describing what AUTO is doing. */
  status: string;
  /** Short adjustments list for the overlay. */
  adjustments: string[];
};

/**
 * Smart AUTO mode: applies sensible adjustments per shooting mode using live scene analysis.
 * Single source of truth — only writes to settings when autoMode is on; never loops on its own writes.
 */
export function useAutoMode(
  settings: Settings,
  analysis: SceneAnalysis,
  update: <K extends keyof Settings>(k: K, v: Settings[K]) => void,
): AutoState {
  const lastAppliedRef = useRef<string>("");

  // Apply once per (autoMode, mode, verdict) tuple to avoid feedback loops.
  useEffect(() => {
    if (!settings.autoMode) return;
    const sig = `${settings.mode}:${analysis.verdict}:${analysis.dynamicRange}`;
    if (lastAppliedRef.current === sig) return;
    lastAppliedRef.current = sig;

    // Always reset manual overrides — AUTO owns them.
    update("iso", null);
    update("shutter", null);
    update("wb", null);
    update("focusManual", null);

    switch (settings.mode) {
      case "photo":
        update("hdr", analysis.dynamicRange === "high" || analysis.verdict !== "balanced");
        update("stabilization", true);
        update("focusPeaking", false);
        break;
      case "portrait":
        update("hdr", false);
        update("stabilization", true);
        update("focusPeaking", false);
        break;
      case "night":
      case "longexposure":
        update("hdr", true);
        update("stabilization", true);
        break;
      case "video":
      case "slowmo":
      case "hyperlapse":
        update("stabilization", true);
        update("zebra", true);
        break;
      case "pro":
        // Pro AUTO keeps manual fields free; turn on monitoring tools.
        update("showHistogram", true);
        update("focusPeaking", true);
        break;
      default:
        update("stabilization", true);
    }
  }, [settings.autoMode, settings.mode, analysis.verdict, analysis.dynamicRange, update]);

  return useMemo<AutoState>(() => {
    if (!settings.autoMode) {
      return { status: "تحكم يدوي", adjustments: [] };
    }
    const adj: string[] = [];
    const label = MODE_STATUS[settings.mode] ?? "تحسين تلقائي";
    if (analysis.verdict === "under") adj.push("رفع التعريض");
    if (analysis.verdict === "over") adj.push("خفض التعريض");
    if (analysis.dynamicRange === "high" && settings.mode !== "video") adj.push("تفعيل HDR");
    if (settings.mode === "night") adj.push("تعريض ممتد + تقليل الضوضاء");
    if (settings.mode === "portrait") adj.push("تحسين البشرة والوجوه");
    if (settings.mode === "video") adj.push("تثبيت + اتساق التعريض");
    return { status: label, adjustments: adj };
  }, [settings.autoMode, settings.mode, analysis.verdict, analysis.dynamicRange]);
}

const MODE_STATUS: Partial<Record<Mode, string>> = {
  photo: "تحسين الحدة والتعريض تلقائياً",
  portrait: "كشف الوجه وتحسين لون البشرة",
  night: "ليلي ذكي — تعريض ممتد",
  video: "تثبيت + اتساق التعريض والإطار",
  slowmo: "تحسين معدل الإطارات والإضاءة",
  pro: "AUTO احترافي — أدوات المراقبة مفعّلة",
  hdr: "دمج تعريضات متعدد تلقائي",
  longexposure: "تعريض طويل ذكي",
};
