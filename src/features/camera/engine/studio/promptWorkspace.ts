// Milestone 5 — Prompt workspace.
// Translates natural language into pipeline operations using the studio
// registry. Heuristic mapping today, LLM-backed later without changing
// the surface.
import type { StudioOpId, StudioTaskInput, StudioTarget } from "./types";

type Rule = { patterns: RegExp[]; opId: StudioOpId; params?: Record<string, unknown> };

const RULES: Rule[] = [
  { patterns: [/warm|أدفأ|دافئ/i], opId: "ai-wb", params: { direction: "warm" } },
  { patterns: [/cool|أبرد|بارد/i], opId: "ai-wb", params: { direction: "cool" } },
  { patterns: [/remove (the )?people|أزل الأشخاص/i], opId: "person-removal" },
  { patterns: [/remove (the )?object|أزل الكائن/i], opId: "object-removal" },
  { patterns: [/reflection|انعكاس/i], opId: "reflection-removal" },
  { patterns: [/shadow|ظل/i], opId: "shadow-removal" },
  { patterns: [/sunset|غروب/i], opId: "film-emulation", params: { look: "cinematic-sunset" } },
  { patterns: [/cinematic|سينمائي/i], opId: "cinematic-suggest" },
  { patterns: [/skin|بشرة/i], opId: "ai-skin-tone" },
  { patterns: [/noise|ضوضاء/i], opId: "ai-denoise" },
  { patterns: [/sharpen|حدة/i], opId: "ai-sharpen" },
  { patterns: [/upscale|تكبير/i], opId: "ai-upscale" },
  { patterns: [/sky|سماء/i], opId: "sky-replacement" },
  { patterns: [/background|خلفية/i], opId: "background-replacement" },
  { patterns: [/caption|تعليق/i], opId: "instagram-caption" },
  { patterns: [/hashtag|هاشتاغ/i], opId: "hashtags" },
];

export type PromptPlan = { opId: StudioOpId; label: string; params: Record<string, unknown> };

export function planFromPrompt(prompt: string): PromptPlan[] {
  const plans: PromptPlan[] = [];
  for (const rule of RULES) {
    if (rule.patterns.some((p) => p.test(prompt))) {
      plans.push({ opId: rule.opId, label: rule.opId, params: rule.params ?? {} });
    }
  }
  if (plans.length === 0) plans.push({ opId: "cinematic-suggest", label: "cinematic-suggest", params: { prompt } });
  return plans;
}

export function toTasks(prompt: string, targets: StudioTarget[]): StudioTaskInput[] {
  return planFromPrompt(prompt).map((p) => ({
    id: p.opId, domain: "prompt",
    label: `${prompt}`,
    targets, params: p.params, nonDestructive: true,
  }));
}
