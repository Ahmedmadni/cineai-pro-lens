// Wave C4 — Smart filter recommendations driven by the live scene classifier.
import { useEffect, useRef, useState } from "react";
import { startVisibleSampler } from "../../hooks/visibleSampler";
import { analyzeScene } from "../computational/sceneClassifier";
import type { SceneReport, SceneTag } from "../computational/types";
import { pluginRegistry } from "../plugins/registry";
import { getShootContext, primeLocation, PHASE_FILTERS, PHASE_LABEL, SEASON_FILTERS, type ShootContext } from "./context";

const TAG_FILTERS: Record<SceneTag, string[]> = {
  sky: ["ocean", "ai-hdr", "fuji"],
  skin: ["soft-skin", "portra", "glow"],
  portrait: ["soft-skin", "studio", "portra"],
  food: ["kodak", "golden", "ektar"],
  animal: ["ai-enhance", "fuji"],
  plant: ["fuji", "mint", "ektar"],
  document: ["high-key-bw", "ai-enhance"],
  car: ["teal-orange", "blade"],
  building: ["nolan", "silver", "teal-orange"],
  sunset: ["sunset", "golden", "hollywood"],
  night: ["ai-night", "cinestill", "anime-night"],
  unknown: ["hollywood", "kodak", "ai-enhance"],
};

export type FilterSuggestion = { id: string; score: number; reason: SceneTag; why?: string };

const TAG_LABEL: Record<SceneTag, string> = {
  sky: "سماء", skin: "بشرة", portrait: "وجه", food: "طعام", animal: "حيوان", plant: "نبات",
  document: "مستند", car: "سيارة", building: "مبنى", sunset: "غروب", night: "ظلام", unknown: "عام",
};

export function recommendFilters(report: SceneReport, max = 4, ctx?: ShootContext): FilterSuggestion[] {
  const scores = new Map<string, FilterSuggestion>();
  const add = (id: string, score: number, reason: SceneTag, why = TAG_LABEL[reason]) => {
    const prev = scores.get(id);
    if (!prev || prev.score < score) scores.set(id, { id, score, reason, why });
    else if (prev && why !== prev.why) prev.score = Math.min(1, prev.score + 0.08); // agreement bonus
  };
  const tags = Object.entries(report.tags) as [SceneTag, number][];
  tags.filter(([, conf]) => conf >= 0.2).forEach(([tag, conf]) => TAG_FILTERS[tag]?.forEach((id, i) => add(id, conf * (1 - i * 0.15), tag)));
  if (report.lowLight) TAG_FILTERS.night.forEach((id, i) => add(id, 0.9 - i * 0.1, "night"));
  if (report.faces > 0) TAG_FILTERS.portrait.forEach((id, i) => add(id, 0.85 - i * 0.1, "portrait"));
  if (ctx) {
    const reason: SceneTag = ctx.phase === "night" ? "night" : ctx.phase.startsWith("golden") ? "sunset" : "sky";
    const w = report.lowLight && ctx.phase !== "night" ? 0.5 : 0.75; // indoors/dark: trust the scene more
    PHASE_FILTERS[ctx.phase].forEach((id, i) => add(id, w - i * 0.1, reason, PHASE_LABEL[ctx.phase]));
    add(SEASON_FILTERS[ctx.season], 0.45, "unknown", "الموسم");
  }
  pluginRegistry.filterSuggesters().forEach((s) => s(report).forEach((x) => add(x.id, x.score, x.reason)));
  if (scores.size === 0) TAG_FILTERS.unknown.forEach((id, i) => add(id, 0.3 - i * 0.05, "unknown"));
  return [...scores.values()].sort((a, b) => b.score - a.score).slice(0, max);
}

/** Samples the live preview every `intervalMs` at low resolution. */
export function useFilterRecommendations(enabled = true, intervalMs = 3000, videoRef?: React.RefObject<HTMLVideoElement | null>, faceCount = 0) {
  const facesRef = useRef(faceCount);
  facesRef.current = faceCount;
  const [list, setList] = useState<FilterSuggestion[]>([]);
  const [ctx, setCtx] = useState<ShootContext | null>(null);
  useEffect(() => {
    if (!enabled || typeof document === "undefined") return;
    const canvas = document.createElement("canvas");
    canvas.width = 96; canvas.height = 128;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    let last = "";
    let lastCtx = "";
    primeLocation();
    const tick = () => {
      if (document.hidden || !ctx) return;
      const v = videoRef ? videoRef.current : document.querySelector<HTMLVideoElement>("video[data-camera-preview]");
      if (!v || v.readyState < 2 || !v.videoWidth || !v.videoHeight) return;
      try {
        const height = Math.max(1, Math.round(canvas.width * v.videoHeight / v.videoWidth));
        if (canvas.height !== height) canvas.height = height;
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        const sc = getShootContext();
        const ck = `${sc.phase}|${sc.season}|${sc.usingLocation}`;
        if (ck !== lastCtx) { lastCtx = ck; setCtx(sc); }
        const next = recommendFilters(analyzeScene(ctx.getImageData(0, 0, canvas.width, canvas.height), facesRef.current), 4, sc);
        const key = next.map((n) => n.id + n.why).join(",");
        if (key !== last) { last = key; setList(next); }
      } catch { /* tainted or not ready */ }
    };
    tick();
    return startVisibleSampler(document, tick, intervalMs);
  }, [enabled, intervalMs, videoRef]);
  return { list, ctx };
}
