import type { FilterDef, FilterCategory } from "../types";

export const FILTER_CATEGORIES: { id: FilterCategory | "all"; label: string }[] = [
  { id: "all", label: "الكل" },
  { id: "cinematic", label: "سينمائي" },
  { id: "film", label: "أفلام" },
  { id: "portrait", label: "بورتريه" },
  { id: "bw", label: "أبيض وأسود" },
  { id: "vintage", label: "فينتاج" },
  { id: "color", label: "تدرّج لوني" },
  { id: "cartoon", label: "كرتون" },
  { id: "anime", label: "أنمي" },
  { id: "sketch", label: "رسم" },
  { id: "ai", label: "ذكاء اصطناعي" },
];

export const FILTERS: FilterDef[] = [
  { id: "none", name: "أصلي", category: "cinematic", css: "none" },

  // Cinematic
  { id: "hollywood", name: "هوليوود", category: "cinematic", css: "contrast(1.15) saturate(1.2) sepia(0.15) hue-rotate(-10deg)" },
  { id: "netflix", name: "نتفليكس", category: "cinematic", css: "contrast(1.2) saturate(0.85) brightness(0.9) hue-rotate(190deg)" },
  { id: "teal-orange", name: "تيل وبرتقالي", category: "cinematic", css: "contrast(1.1) saturate(1.4) hue-rotate(-15deg)" },
  { id: "dark-cinema", name: "سينما داكنة", category: "cinematic", css: "contrast(1.3) brightness(0.75) saturate(0.7)" },
  { id: "blade", name: "بليد رانر", category: "cinematic", css: "contrast(1.35) saturate(1.5) hue-rotate(15deg) brightness(0.85)" },
  { id: "nolan", name: "نولان", category: "cinematic", css: "contrast(1.25) saturate(0.75) brightness(0.95)" },

  // Film emulation
  { id: "kodak", name: "كوداك", category: "film", css: "sepia(0.25) saturate(1.3) contrast(1.1) brightness(1.05)" },
  { id: "fuji", name: "فوجي", category: "film", css: "saturate(1.25) contrast(1.08) hue-rotate(-5deg)" },
  { id: "portra", name: "بورترا 400", category: "film", css: "saturate(1.1) contrast(1.05) sepia(0.1) brightness(1.05)" },
  { id: "ektar", name: "إيكتار", category: "film", css: "saturate(1.5) contrast(1.15)" },
  { id: "ilford", name: "إلفورد", category: "film", css: "grayscale(1) contrast(1.15) brightness(1.05)" },
  { id: "cinestill", name: "سينستيل", category: "film", css: "saturate(1.2) contrast(1.1) hue-rotate(-8deg) brightness(1.02)" },

  // Portrait
  { id: "soft-skin", name: "بشرة ناعمة", category: "portrait", css: "saturate(1.05) brightness(1.08) contrast(0.95)" },
  { id: "glow", name: "توهج", category: "portrait", css: "brightness(1.15) saturate(1.1) contrast(0.92)" },
  { id: "studio", name: "استوديو", category: "portrait", css: "contrast(1.1) saturate(1.05) brightness(1.05)" },
  { id: "fashion", name: "فاشن", category: "portrait", css: "contrast(1.2) saturate(1.15) brightness(1.05)" },

  // BW
  { id: "bw", name: "أبيض وأسود", category: "bw", css: "grayscale(1) contrast(1.2)" },
  { id: "noir", name: "نوار", category: "bw", css: "grayscale(1) contrast(1.5) brightness(0.9)" },
  { id: "silver", name: "فضي", category: "bw", css: "grayscale(1) contrast(1.1) brightness(1.1)" },
  { id: "high-key-bw", name: "هاي-كي", category: "bw", css: "grayscale(1) brightness(1.25) contrast(1.1)" },
  { id: "low-key-bw", name: "لو-كي", category: "bw", css: "grayscale(1) brightness(0.8) contrast(1.4)" },

  // Vintage
  { id: "vintage", name: "فينتاج", category: "vintage", css: "sepia(0.5) contrast(1.05) brightness(1.05) saturate(0.8)" },
  { id: "polaroid", name: "بولارويد", category: "vintage", css: "sepia(0.35) contrast(0.95) brightness(1.1) saturate(1.1)" },
  { id: "70s", name: "السبعينات", category: "vintage", css: "sepia(0.4) saturate(1.3) hue-rotate(-15deg)" },
  { id: "faded", name: "باهت", category: "vintage", css: "saturate(0.7) brightness(1.1) contrast(0.9)" },
  { id: "sepia", name: "سيبيا", category: "vintage", css: "sepia(1)" },

  // Color grading
  { id: "golden", name: "الساعة الذهبية", category: "color", css: "sepia(0.35) saturate(1.4) hue-rotate(-20deg) brightness(1.1)" },
  { id: "cyberpunk", name: "سايبربانك", category: "color", css: "contrast(1.4) saturate(1.6) hue-rotate(280deg)" },
  { id: "mint", name: "منت", category: "color", css: "hue-rotate(45deg) saturate(1.2) brightness(1.05)" },
  { id: "rose", name: "وردي", category: "color", css: "hue-rotate(-30deg) saturate(1.2) brightness(1.05)" },
  { id: "ocean", name: "محيط", category: "color", css: "hue-rotate(180deg) saturate(1.3) brightness(0.95)" },
  { id: "sunset", name: "غروب", category: "color", css: "sepia(0.3) saturate(1.5) hue-rotate(-25deg) brightness(1.1)" },

  // Cartoon
  { id: "toon", name: "كرتون", category: "cartoon", css: "contrast(1.6) saturate(1.8) brightness(1.05)" },
  { id: "pop", name: "بوب آرت", category: "cartoon", css: "contrast(1.8) saturate(2) brightness(1.1)" },
  { id: "comic", name: "كوميك", category: "cartoon", css: "contrast(1.5) saturate(1.5) brightness(1.05)" },

  // Anime
  { id: "anime-bright", name: "أنمي ساطع", category: "anime", css: "saturate(1.6) brightness(1.15) contrast(1.2)" },
  { id: "anime-night", name: "أنمي ليلي", category: "anime", css: "contrast(1.3) saturate(1.4) brightness(0.85) hue-rotate(220deg)" },
  { id: "ghibli", name: "غيبلي", category: "anime", css: "saturate(1.3) brightness(1.1) contrast(1.05) hue-rotate(-5deg)" },

  // Sketch
  { id: "pencil", name: "قلم رصاص", category: "sketch", css: "grayscale(1) contrast(2) brightness(1.2) invert(0.05)" },
  { id: "ink", name: "حبر", category: "sketch", css: "grayscale(1) contrast(3) brightness(1)" },
  { id: "charcoal", name: "فحم", category: "sketch", css: "grayscale(1) contrast(1.8) brightness(0.9)" },

  // AI-enhanced
  { id: "ai-enhance", name: "AI تحسين", category: "ai", css: "contrast(1.12) saturate(1.18) brightness(1.05)" },
  { id: "ai-hdr", name: "AI HDR", category: "ai", css: "contrast(1.2) saturate(1.25) brightness(1.08)" },
  { id: "ai-dream", name: "AI حلم", category: "ai", css: "saturate(1.3) brightness(1.1) contrast(0.95) hue-rotate(-10deg)" },
  { id: "ai-night", name: "AI ليلي", category: "ai", css: "brightness(1.4) contrast(1.2) saturate(1.1)" },
];

export function getFiltersByCategory(cat: FilterCategory | "all"): FilterDef[] {
  if (cat === "all") return FILTERS;
  return FILTERS.filter((f) => f.category === cat);
}

/** Combine a base CSS filter with an intensity (0-1.5) */
export function withIntensity(css: string, intensity: number): string {
  if (css === "none" || intensity === 1) return css;
  if (intensity === 0) return "none";
  // Scale numeric arguments in css filter functions
  return css.replace(/(\w+)\(([^)]+)\)/g, (_, fn, args) => {
    const parts = args.split(/\s+/).map((arg: string) => {
      const m = arg.match(/^(-?\d*\.?\d+)(deg|%)?$/);
      if (!m) return arg;
      const base = parseFloat(m[1]);
      const unit = m[2] ?? "";
      // For brightness/contrast/saturate base around 1, others around 0
      if (["brightness", "contrast", "saturate"].includes(fn)) {
        const adj = 1 + (base - 1) * intensity;
        return `${adj.toFixed(3)}${unit}`;
      }
      return `${(base * intensity).toFixed(3)}${unit}`;
    });
    return `${fn}(${parts.join(" ")})`;
  });
}
