// Milestone 3 — Real-time capture assistant.
// Turns a SceneReport + QualityScore into a small set of ranked recommendations
// the UI can surface via SceneAssistantToast.
import type { QualityScore, SceneReport } from "./types";

export type Intent =
  | "hdr" | "night" | "portrait" | "detail"
  | "expose-down" | "expose-up" | "compose-thirds"
  | "steady" | "clean-lens" | "switch-lens-tele" | "switch-lens-wide";

export type Recommendation = {
  intent: Intent;
  severity: "info" | "warn";
  message: string;
  action?: string;
};

export function recommend(scene: SceneReport, quality?: QualityScore): Recommendation[] {
  const out: Recommendation[] = [];
  if (scene.lowLight) {
    out.push({ intent: "night", severity: "info", message: "إضاءة منخفضة — الوضع الليلي سيحسّن التفاصيل", action: "night" });
  }
  if (scene.highContrast) {
    out.push({ intent: "hdr", severity: "info", message: "تباين عالٍ — استخدم HDR لاستعادة الظلال والإبرازات", action: "hdr" });
  }
  if (scene.faces > 0 && scene.primary !== "portrait") {
    out.push({ intent: "portrait", severity: "info", message: "تم اكتشاف وجه — وضع البورتريه سيبرز الموضوع", action: "portrait" });
  }
  if (scene.tags.sunset && (scene.tags.sunset ?? 0) > 0.5) {
    out.push({ intent: "detail", severity: "info", message: "غروب — قلّل التعريض قليلاً لألوان أغنى", action: "expose-down" });
  }
  if (quality) {
    if (quality.sharpness < 0.3) {
      out.push({ intent: "steady", severity: "warn", message: "قد تفقد الحدة — ثبّت الجهاز" });
    }
    if (quality.exposure < 0.4) {
      out.push({
        intent: quality.sharpness > 0.5 && quality.overall < 55 ? "expose-up" : "expose-down",
        severity: "warn",
        message: "التعريض غير متوازن — اضبط EV",
      });
    }
    if (quality.overall < 45) {
      out.push({ intent: "clean-lens", severity: "warn", message: "جودة منخفضة — تحقق من العدسة والإضاءة" });
    }
  }
  return out.slice(0, 3);
}

/** Should we warn the user BEFORE capture that the result will be poor? */
export function shouldBlockCapture(quality?: QualityScore) {
  return !!quality && quality.overall < 30;
}
