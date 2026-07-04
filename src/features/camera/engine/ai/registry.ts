// Wave C2 — AI module registry.
// Stub implementations pass frames through untouched, but the contract is
// wired end-to-end so real models can be dropped in without pipeline edits.
import type { AIModule, AIModuleId } from "./types";

class AIRegistry {
  private modules = new Map<AIModuleId, AIModule>();
  register(m: AIModule) { this.modules.set(m.id, m); }
  get(id: AIModuleId) { return this.modules.get(id); }
  list() { return [...this.modules.values()]; }
}

const passthrough = async (): Promise<{ metadata: Record<string, unknown> }> => ({ metadata: { stub: true } });

const STUBS: AIModule[] = [
  { id: "noise-reduce", label: "خفض الضوضاء", description: "AI Noise Reduction", ready: false, cost: "medium", run: passthrough },
  { id: "upscale", label: "تكبير الدقة", description: "Super-resolution 2x", ready: false, cost: "heavy", run: passthrough },
  { id: "portrait-enhance", label: "تحسين البورتريه", description: "Skin + facial enhancement", ready: false, cost: "medium", run: passthrough },
  { id: "sky-recovery", label: "استعادة السماء", description: "Recover blown-out sky", ready: false, cost: "medium", run: passthrough },
  { id: "reflection-removal", label: "إزالة الانعكاسات", description: "Remove glass reflections", ready: false, cost: "heavy", run: passthrough },
  { id: "object-removal", label: "إزالة الكائنات", description: "Inpaint selected regions", ready: false, cost: "heavy", run: passthrough },
  { id: "color-matching", label: "مطابقة الألوان", description: "Match colors to reference", ready: false, cost: "medium", run: passthrough },
  { id: "scene-enhance", label: "تحسين المشهد", description: "Adaptive scene enhancer", ready: false, cost: "cheap", run: passthrough },
];

export const aiRegistry = new AIRegistry();
for (const s of STUBS) aiRegistry.register(s);
