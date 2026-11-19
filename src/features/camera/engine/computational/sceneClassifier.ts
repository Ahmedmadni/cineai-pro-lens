// Milestone 3 — Heuristic scene classifier.
// Real ML models plug in via the AI registry later; this ships a fast
// baseline usable in the live loop.
import type { SceneReport, SceneTag } from "./types";

export function analyzeScene(img: ImageData, faces = 0, motion = 0): SceneReport {
  const { width: w, height: h, data } = img;
  const tags: Partial<Record<SceneTag, number>> = {};
  let skyish = 0, skinish = 0, greenish = 0, warmSunset = 0;
  let sumLuma = 0, samples = 0, bright = 0, dark = 0;
  const histogram = new Uint32Array(256);

  const topBand = Math.floor(h * 0.35);
  for (let y = 0; y < h; y += 4) {
    for (let x = 0; x < w; x += 4) {
      const i = (y * w + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      sumLuma += l; samples++;
      histogram[Math.round(l)]++;
      if (l > 235) bright++;
      if (l < 20) dark++;
      // Sky: blue-dominant in top third
      if (y < topBand && b > 140 && b > r + 15 && b > g - 10) skyish++;
      // Skin: reddish, r > g > b, mid luma
      if (r > 95 && g > 40 && b > 20 && r > g && g > b && r - b > 15 && l > 60 && l < 210) skinish++;
      // Plant: green-dominant
      if (g > r + 15 && g > b + 15) greenish++;
      // Sunset: warm colors, low sun
      if (y > h * 0.4 && r > 180 && g > 100 && b < 120) warmSunset++;
    }
  }
  if (!samples) return { primary: "unknown", tags: {}, lowLight: false, highContrast: false, motion, faces };
  const meanLuma = sumLuma / samples;
  let cumulative = 0, median = 0, shadowFraction = 0;
  for (let i = 0; i < histogram.length; i++) {
    cumulative += histogram[i];
    if (i === 64) shadowFraction = cumulative / samples;
    if (cumulative < samples / 2) median = i + 1;
  }
  // Small lamps must not hide a dark scene; a black subject alone is not night.
  const lowLight = median < 48 && shadowFraction > 0.65 && meanLuma < 85;
  const highContrast = (bright + dark) / samples > 0.14;

  const totalTop = ((topBand / 4) * (w / 4));
  tags.sky = Math.min(1, skyish / Math.max(1, totalTop));
  tags.skin = Math.min(1, skinish / samples * 6);
  tags.plant = Math.min(1, greenish / samples * 3);
  tags.sunset = Math.min(1, warmSunset / samples * 8);
  if (lowLight) tags.night = Math.max(0.4, 1 - median / 80);
  if (faces > 0) tags.portrait = Math.min(1, 0.4 + faces * 0.3);

  let primary: SceneTag = "unknown";
  let best = 0.25;
  for (const [tag, v] of Object.entries(tags)) {
    if ((v ?? 0) > best) { best = v as number; primary = tag as SceneTag; }
  }

  return { primary, tags, lowLight, highContrast, motion, faces };
}
