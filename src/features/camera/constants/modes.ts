import type { Mode } from "../types";

export type ModeDef = {
  id: Mode;
  label: string;
  kind: "photo" | "video";
  hint: string;
  defaults?: {
    timerSec?: number;
    burst?: number;
    interval?: number;     // ms between frames (timelapse)
    duration?: number;     // ms (long exposure / slow shutter sim)
    speed?: number;        // playback speed multiplier
    fps?: number;
  };
};

export const MODES: ModeDef[] = [
  { id: "photo",        label: "صورة",        kind: "photo", hint: "تصوير فوتوغرافي قياسي" },
  { id: "video",        label: "فيديو",       kind: "video", hint: "تسجيل فيديو احترافي" },
  { id: "pro",          label: "احترافي",     kind: "photo", hint: "تحكم يدوي كامل (ISO، شاتر، WB)" },
  { id: "portrait",     label: "بورتريه",     kind: "photo", hint: "تنعيم الجلد وعمق الحقل" },
  { id: "night",        label: "ليلي",        kind: "photo", hint: "متوسط إطارات SDR للإضاءة المنخفضة", defaults: { duration: 2000 } },
  { id: "panorama",     label: "بانوراما",    kind: "photo", hint: "حرّك الجهاز ببطء أفقياً" },
  { id: "macro",        label: "ماكرو",       kind: "photo", hint: "تصوير قريب جداً للتفاصيل" },
  { id: "slowmo",       label: "حركة بطيئة",  kind: "video", hint: "تسجيل بـ 60+ FPS وعرض بطيء", defaults: { fps: 60, speed: 0.5 } },
  { id: "timelapse",    label: "تايم لابس",   kind: "photo", hint: "لقطة كل فترة وتجميعها", defaults: { interval: 1000 } },
  { id: "hyperlapse",   label: "هايبر لابس",  kind: "video", hint: "فيديو متسارع أثناء الحركة", defaults: { speed: 4 } },
  { id: "longexposure", label: "تعريض طويل",  kind: "photo", hint: "محاكاة التعريض الطويل بمتوسط الإطارات", defaults: { duration: 3000 } },
  { id: "hdr",          label: "HDR (محاكاة)", kind: "photo", hint: "تحسين تباين SDR؛ ليس تعريضًا متعددًا للحساس" },
  { id: "burst",        label: "متتابع",      kind: "photo", hint: "10 لقطات سريعة", defaults: { burst: 10 } },
  { id: "dual",         label: "كاميرتان",    kind: "photo", hint: "أمامية وخلفية معاً" },
  { id: "beauty",       label: "جمال",        kind: "photo", hint: "تنعيم وإشراق تلقائي" },
  { id: "doc",          label: "مستند",       kind: "photo", hint: "تصحيح المنظور للمستندات" },
  { id: "qr",           label: "QR",          kind: "photo", hint: "قراءة باركود و QR" },
  { id: "multishot",    label: "متعدد",       kind: "photo", hint: "سلسلة لقطات بإعدادات مختلفة" },
];

/** Accepts any string so engine-side callers (plugins) can resolve a label
 *  without importing the app's Mode union. Unknown ids fall back to photo. */
export function getMode(id: string): ModeDef {
  return MODES.find((m) => m.id === id) ?? MODES[0];
}
