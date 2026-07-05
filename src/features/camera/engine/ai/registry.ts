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
  // Milestone 3 — computational photography stubs.
  { id: "deblur", label: "إزالة التشويش", description: "Motion deblur", ready: false, cost: "heavy", run: passthrough },
  { id: "sharpen-ai", label: "حدة ذكية", description: "AI edge-aware sharpening", ready: false, cost: "medium", run: passthrough },
  { id: "wb-ai", label: "توازن أبيض ذكي", description: "Learned white balance", ready: false, cost: "cheap", run: passthrough },
  { id: "skin-tone", label: "بشرة طبيعية", description: "Skin tone recovery", ready: false, cost: "medium", run: passthrough },
  { id: "sky-replace", label: "استبدال السماء", description: "Replace sky region", ready: false, cost: "heavy", run: passthrough },
  { id: "relight", label: "إعادة الإضاءة", description: "Face / scene relighting", ready: false, cost: "heavy", run: passthrough },
  { id: "bg-replace", label: "استبدال الخلفية", description: "Background replacement", ready: false, cost: "heavy", run: passthrough },
  { id: "generative-fill", label: "تعبئة توليدية", description: "Generative inpainting", ready: false, cost: "heavy", run: passthrough },
  { id: "video-stabilize", label: "تثبيت الفيديو", description: "AI video stabilization", ready: false, cost: "heavy", run: passthrough },
  { id: "frame-interpolation", label: "إدراج الإطارات", description: "Frame interpolation (slow-mo)", ready: false, cost: "heavy", run: passthrough },
  { id: "segment-portrait", label: "قطع البورتريه", description: "Semantic person segmentation", ready: false, cost: "medium", run: passthrough },
  { id: "hair-refine", label: "تحسين الشعر", description: "Hair edge refinement", ready: false, cost: "medium", run: passthrough },
  { id: "depth-estimate", label: "تقدير العمق", description: "Monocular depth map", ready: false, cost: "medium", run: passthrough },
  { id: "bokeh-simulate", label: "بوكيه سينمائي", description: "Aperture / bokeh simulation", ready: false, cost: "medium", run: passthrough },
];

export const aiRegistry = new AIRegistry();
for (const s of STUBS) aiRegistry.register(s);
