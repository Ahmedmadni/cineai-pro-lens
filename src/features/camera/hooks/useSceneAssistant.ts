import { useEffect, useRef, useState } from "react";
import type { SceneAnalysis } from "./useSceneAnalysis";
import type { DetectedFace } from "./useFaceDetection";
import type { Tilt } from "./useDeviceTilt";
import type { Mode } from "../types";

export type Suggestion = {
  id: string;
  text: string;
  severity: "info" | "warn";
  /** Optional action key the caller can react to. */
  action?: "enable-hdr" | "enable-night" | "enable-portrait" | "level" | "move-closer" | "shutter";
};

type Inputs = {
  enabled: boolean;
  mode: Mode;
  analysis: SceneAnalysis;
  faces: DetectedFace[];
  tilt: Tilt;
  recording: boolean;
};

const MIN_INTERVAL = 4000;    // never more than one every 4s
const DISPLAY_MS = 3200;

/**
 * Non-blocking scene assistant.
 * Reads analysis + face + tilt each render, emits at most one suggestion / 4s.
 */
export function useSceneAssistant(inp: Inputs): Suggestion | null {
  const [current, setCurrent] = useState<Suggestion | null>(null);
  const lastAt = useRef(0);
  const lastId = useRef<string>("");

  useEffect(() => {
    if (!inp.enabled) { setCurrent(null); return; }
    const now = performance.now();
    if (now - lastAt.current < MIN_INTERVAL) return;

    const s = pickSuggestion(inp);
    if (!s || s.id === lastId.current) return;

    lastAt.current = now;
    lastId.current = s.id;
    setCurrent(s);
    const t = setTimeout(() => setCurrent((c) => (c?.id === s.id ? null : c)), DISPLAY_MS);
    return () => clearTimeout(t);
  }, [inp]);

  return current;
}

function pickSuggestion(inp: Inputs): Suggestion | null {
  const { analysis, faces, tilt, mode, recording } = inp;

  // While recording, only urgent warnings.
  if (recording) {
    if (analysis.highlightsClipped > 0.08)
      return { id: "rec-clip", text: "مناطق محروقة في التسجيل — خفّض التعريض", severity: "warn" };
    return null;
  }

  // Horizon tilt
  if (tilt.supported && !tilt.level && Math.abs(tilt.roll) > 5)
    return { id: "tilt", text: "الأفق مائل — عدّل زاوية الكاميرا", severity: "warn", action: "level" };

  // Backlit face: face detected but overall image bright + face zone dim (proxied by shadow clip)
  if (faces.length > 0 && analysis.highlightsClipped > 0.05 && analysis.meanLuma > 140)
    return { id: "backlit", text: "إضاءة خلفية قوية — فعّل HDR", severity: "info", action: "enable-hdr" };

  // Underexposed face
  if (faces.length > 0 && analysis.verdict === "under")
    return { id: "face-under", text: "الوجه غير مضاء بشكل كافٍ", severity: "warn" };

  // Face too small
  if (faces.length > 0 && faces[0].w < 0.12 && (mode === "photo" || mode === "portrait"))
    return { id: "closer", text: "اقترب قليلاً لتحسين تفاصيل الوجه", severity: "info", action: "move-closer" };

  // Suggest portrait mode
  if (mode === "photo" && faces.length === 1 && faces[0].w > 0.2)
    return { id: "portrait-rec", text: "وضع البورتريه سيبرز الموضوع", severity: "info", action: "enable-portrait" };

  // Night mode recommended
  if (mode === "photo" && analysis.meanLuma < 40)
    return { id: "night-rec", text: "الإضاءة منخفضة — وضع الليل مُوصى به", severity: "info", action: "enable-night" };

  // HDR for high dynamic range
  if (mode === "photo" && analysis.dynamicRange === "high" && analysis.highlightsClipped > 0.03)
    return { id: "hdr", text: "مدى ديناميكي واسع — فعّل HDR", severity: "info", action: "enable-hdr" };

  // Blur risk in low light photo
  if (mode === "photo" && analysis.meanLuma < 70 && analysis.verdict === "under")
    return { id: "shutter", text: "قد تظهر ضبابية — زِد سرعة الغالق أو ثبّت الجهاز", severity: "info", action: "shutter" };

  return null;
}
