// Milestone 3 — Capture quality scoring.
// Cheap CPU heuristics that map to a 0..100 score with textual suggestions.
import type { QualityScore } from "./types";

/** Laplacian variance — classic sharpness proxy. Returns 0..1. */
export function measureSharpness(img: ImageData): number {
  const { width: w, height: h, data } = img;
  let sum = 0, sumSq = 0, n = 0;
  const step = Math.max(1, Math.round(Math.min(w, h) / 240));
  for (let y = step; y < h - step; y += step) {
    for (let x = step; x < w - step; x += step) {
      const i = (y * w + x) * 4;
      const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      const l2 =
        0.2126 * data[i - step * 4] + 0.7152 * data[i - step * 4 + 1] + 0.0722 * data[i - step * 4 + 2] +
        0.2126 * data[i + step * 4] + 0.7152 * data[i + step * 4 + 1] + 0.0722 * data[i + step * 4 + 2] +
        0.2126 * data[i - step * w * 4] + 0.7152 * data[i - step * w * 4 + 1] + 0.0722 * data[i - step * w * 4 + 2] +
        0.2126 * data[i + step * w * 4] + 0.7152 * data[i + step * w * 4 + 1] + 0.0722 * data[i + step * w * 4 + 2];
      const lap = 4 * l - l2;
      sum += lap; sumSq += lap * lap; n++;
    }
  }
  if (!n) return 0;
  const mean = sum / n;
  const variance = sumSq / n - mean * mean;
  return Math.max(0, Math.min(1, variance / 2000));
}

export function scoreCapture(img: ImageData, faces = 0): QualityScore {
  const { data } = img;
  let sum = 0, dark = 0, bright = 0;
  const bins = new Uint32Array(256);
  const step = 4;
  const N = data.length / 4;
  for (let i = 0; i < data.length; i += 4 * step) {
    const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    sum += l;
    if (l < 12) dark++;
    else if (l > 243) bright++;
    bins[Math.min(255, Math.max(0, Math.round(l)))]++;
  }
  const samples = N / step;
  const meanLuma = sum / samples;
  const exposureScore = 1 - Math.min(1, Math.abs(meanLuma - 128) / 96);
  const clipping = (dark + bright) / samples;
  const dynamicRange = 1 - Math.min(1, clipping * 6);
  const sharpness = measureSharpness(img);
  const noise = Math.max(0, Math.min(1, 0.4 - sharpness * 0.4));
  const focus = sharpness;
  const composition = 0.7; // placeholder — real rule-of-thirds analysis later
  const faceQuality = faces > 0 ? Math.min(1, sharpness + 0.2) : 0;
  const overall = Math.round(
    (sharpness * 0.25 + exposureScore * 0.2 + dynamicRange * 0.15 +
      (1 - noise) * 0.15 + focus * 0.15 + composition * 0.1) * 100,
  );

  const suggestions: string[] = [];
  if (sharpness < 0.35) suggestions.push("قد تكون الصورة غير حادة — ثبّت الجهاز أو أعد التركيز");
  if (meanLuma < 60) suggestions.push("إضاءة منخفضة — جرّب الوضع الليلي");
  if (meanLuma > 200) suggestions.push("تعريض زائد — قلّل EV");
  if (bright / samples > 0.03) suggestions.push("مناطق محترقة — استخدم HDR");
  if (dark / samples > 0.15) suggestions.push("ظلال محجوبة — ارفع الظلال أو استخدم HDR");
  if (!suggestions.length) suggestions.push("صورة جيدة الجودة");

  return {
    overall, sharpness, motionBlur: 1 - sharpness, noise,
    exposure: exposureScore, composition, focus, dynamicRange, faceQuality,
    suggestions,
  };
}
