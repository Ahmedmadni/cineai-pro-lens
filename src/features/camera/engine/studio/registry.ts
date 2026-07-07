// Milestone 5 — Studio module registry.
// Real ML models can be plugged in later without changing consumers.
import type { StudioModule, StudioOpId, StudioResult, StudioTaskInput, StudioRunReport } from "./types";

class StudioRegistry {
  private modules = new Map<StudioOpId, StudioModule>();
  register(m: StudioModule) { this.modules.set(m.id, m); }
  get(id: StudioOpId) { return this.modules.get(id); }
  list() { return [...this.modules.values()]; }
  listByDomain(domain: StudioModule["domain"]) { return this.list().filter((m) => m.domain === domain); }
}

async function simulate(
  task: StudioTaskInput,
  report: StudioRunReport,
  signal: AbortSignal,
  weight = 1,
): Promise<StudioResult> {
  const steps = Math.max(4, Math.round(8 * weight));
  for (let i = 0; i < steps; i++) {
    if (signal.aborted) throw new Error("cancelled");
    await new Promise((r) => setTimeout(r, 40 + Math.random() * 60 * weight));
    report((i + 1) / steps, `${task.label}…`);
  }
  return {
    taskId: crypto.randomUUID(),
    opId: task.id,
    outputs: task.targets.map((t) => ({ ...t, id: crypto.randomUUID(), meta: { ...t.meta, edited: task.id } })),
    logs: [`${task.label} completed (stub)`],
    metadata: { stub: true, params: task.params ?? {} },
    createdAt: Date.now(),
  };
}

const M = (
  id: StudioOpId, domain: StudioModule["domain"],
  label: string, description: string,
  cost: StudioModule["cost"] = "medium", weight = 1,
): StudioModule => ({
  id, domain, label, description, ready: false, cost,
  run: (task, report, signal) => simulate(task, report, signal, weight),
});

const MODULES: StudioModule[] = [
  // Photo
  M("object-removal", "photo", "إزالة الكائنات", "Inpaint selected objects", "heavy", 1.4),
  M("person-removal", "photo", "إزالة الأشخاص", "Remove people from scene", "heavy", 1.4),
  M("reflection-removal", "photo", "إزالة الانعكاسات", "Suppress glass/water reflections", "heavy", 1.2),
  M("shadow-removal", "photo", "إزالة الظلال", "Balance harsh shadows", "medium", 0.9),
  M("sky-replacement", "photo", "استبدال السماء", "Swap sky region", "heavy", 1.2),
  M("background-replacement", "photo", "استبدال الخلفية", "Replace background scene", "heavy", 1.3),
  M("skin-enhance", "photo", "تحسين البشرة", "AI skin retouch", "medium"),
  M("face-relight", "photo", "إعادة إضاءة الوجه", "Portrait relighting", "heavy", 1.1),
  M("portrait-cleanup", "photo", "تنظيف البورتريه", "Blemish removal + smoothing", "medium"),
  M("ai-sharpen", "photo", "حدة ذكية", "Edge-aware sharpening", "cheap", 0.6),
  M("ai-upscale", "photo", "تكبير الدقة", "Super-resolution", "heavy", 1.5),
  M("ai-denoise", "photo", "إزالة الضوضاء", "AI denoise", "medium"),
  M("color-recovery", "photo", "استعادة الألوان", "Recover faded colors", "cheap", 0.6),
  M("detail-recovery", "photo", "استعادة التفاصيل", "Highlight + shadow detail", "medium"),

  // Video
  M("auto-cut", "video", "قص تلقائي", "Trim dead space", "medium"),
  M("silence-removal", "video", "إزالة الصمت", "Cut silent audio regions", "cheap", 0.7),
  M("smart-highlights", "video", "أبرز اللقطات", "Detect best moments", "medium"),
  M("scene-detection", "video", "كشف المشاهد", "Split into scenes", "cheap", 0.7),
  M("object-tracking", "video", "تتبع الكائنات", "Track selected object", "heavy", 1.3),
  M("auto-reframe", "video", "إعادة تأطير", "Reframe for target ratio", "medium"),
  M("ai-stabilize", "video", "تثبيت ذكي", "AI stabilization pass", "heavy", 1.3),
  M("motion-cleanup", "video", "تنظيف الحركة", "Remove judder / rolling shutter", "medium"),
  M("auto-captions", "video", "ترجمة تلقائية", "Generate captions", "medium"),
  M("speaker-detection", "video", "كشف المتحدث", "Identify speakers", "medium"),
  M("audio-cleanup", "video", "تنظيف الصوت", "Noise + hiss removal", "medium"),

  // Grade
  M("scene-aware", "grade", "تدرج حسب المشهد", "Scene-aware grade", "medium"),
  M("film-emulation", "grade", "محاكاة أفلام", "Film stock emulation", "cheap", 0.6),
  M("match-image", "grade", "مطابقة صورة", "Match reference photo", "medium"),
  M("match-video", "grade", "مطابقة فيديو", "Match reference video", "heavy", 1.2),
  M("ai-exposure", "grade", "تعرض ذكي", "Auto exposure correction", "cheap", 0.5),
  M("ai-wb", "grade", "توازن أبيض", "Auto white balance", "cheap", 0.5),
  M("ai-skin-tone", "grade", "لون البشرة", "Skin tone optimizer", "medium"),
  M("cinematic-suggest", "grade", "اقتراحات سينمائية", "Cinematic look suggestions", "medium"),

  // Creator
  M("instagram-caption", "creator", "تعليق Instagram", "Generate IG caption", "cheap", 0.5),
  M("tiktok-description", "creator", "وصف TikTok", "Generate TikTok text", "cheap", 0.5),
  M("youtube-title", "creator", "عنوان YouTube", "Generate YT title", "cheap", 0.5),
  M("hashtags", "creator", "هاشتاغات", "Suggest hashtags", "cheap", 0.4),
  M("thumbnail-suggest", "creator", "أفكار المصغّرات", "Thumbnail concepts", "cheap", 0.5),
  M("seo-keywords", "creator", "كلمات SEO", "SEO keywords", "cheap", 0.4),
  M("short-summary", "creator", "ملخص قصير", "Short summary", "cheap", 0.4),
  M("marketing-copy", "creator", "نص تسويقي", "Marketing copy", "cheap", 0.5),

  // Reel + batch + prompt
  M("reel-generate", "reel", "توليد Reel/Short", "Vertical short generator", "heavy", 1.8),
  M("batch-filter", "batch", "فلاتر دفعية", "Batch apply filters", "medium"),
  M("batch-lut", "batch", "LUT دفعية", "Batch apply LUTs", "medium"),
  M("batch-resize", "batch", "تغيير الحجم", "Batch resize", "cheap", 0.6),
  M("batch-export", "batch", "تصدير دفعي", "Batch export", "medium"),
  M("batch-enhance", "batch", "تحسين دفعي", "Batch AI enhance", "heavy", 1.4),
  M("batch-watermark", "batch", "علامة مائية", "Batch watermark", "cheap", 0.6),
  M("batch-metadata", "batch", "تعديل الميتاداتا", "Batch metadata update", "cheap", 0.4),
  M("prompt", "prompt", "أمر لغوي", "Natural-language edit", "medium"),
];

export const studioRegistry = new StudioRegistry();
for (const m of MODULES) studioRegistry.register(m);
