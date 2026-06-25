import { useMemo } from "react";

export type HistogramData = { r: number[]; g: number[]; b: number[]; max: number } | null;

export type ExposureVerdict = "under" | "balanced" | "over";

export type SceneAnalysis = {
  /** Mean luma 0-255. */
  meanLuma: number;
  /** % pixels in shadow clip (0..1). */
  shadowsClipped: number;
  /** % pixels in highlight clip (0..1). */
  highlightsClipped: number;
  /** Spread of pixel distribution (proxy for dynamic range). */
  dynamicRange: "low" | "normal" | "high";
  /** Overall exposure verdict. */
  verdict: ExposureVerdict;
  /** -1 = severely under, 0 = perfect, +1 = severely over. */
  bias: number;
  /** Short Arabic guidance. */
  guidance: string;
};

const EMPTY: SceneAnalysis = {
  meanLuma: 128,
  shadowsClipped: 0,
  highlightsClipped: 0,
  dynamicRange: "normal",
  verdict: "balanced",
  bias: 0,
  guidance: "في انتظار التحليل…",
};

/** Derives lighting verdicts from RGB histogram. Cheap, runs on every histogram tick. */
export function useSceneAnalysis(hist: HistogramData): SceneAnalysis {
  return useMemo(() => {
    if (!hist) return EMPTY;
    const luma = new Array(256).fill(0);
    let total = 0;
    for (let i = 0; i < 256; i++) {
      luma[i] = 0.299 * hist.r[i] + 0.587 * hist.g[i] + 0.114 * hist.b[i];
      total += luma[i];
    }
    if (total === 0) return EMPTY;

    let sum = 0;
    for (let i = 0; i < 256; i++) sum += i * luma[i];
    const meanLuma = sum / total;

    // Clipping windows
    let shadow = 0, highlight = 0;
    for (let i = 0; i < 6; i++) shadow += luma[i];
    for (let i = 250; i < 256; i++) highlight += luma[i];
    const shadowsClipped = shadow / total;
    const highlightsClipped = highlight / total;

    // Dynamic range (proxy = % bins with >0.5% coverage)
    let activeBins = 0;
    for (let i = 0; i < 256; i++) if (luma[i] / total > 0.005) activeBins++;
    const dynamicRange: SceneAnalysis["dynamicRange"] =
      activeBins < 80 ? "low" : activeBins > 180 ? "high" : "normal";

    // Bias: ideal mean ~ 118 (slightly under middle gray for skin)
    const bias = Math.max(-1, Math.min(1, (meanLuma - 118) / 80));
    const verdict: ExposureVerdict =
      bias < -0.25 ? "under" : bias > 0.25 ? "over" : "balanced";

    let guidance = "إضاءة مثالية";
    if (highlightsClipped > 0.05) guidance = "خفّض التعريض — مناطق محروقة";
    else if (shadowsClipped > 0.15) guidance = "زِد الإضاءة — تفاصيل مفقودة بالظلال";
    else if (verdict === "under") guidance = "زِد الإضاءة قليلاً";
    else if (verdict === "over") guidance = "خفّض التعريض قليلاً";
    else if (dynamicRange === "low") guidance = "نطاق ديناميكي منخفض — جرّب HDR";

    return { meanLuma, shadowsClipped, highlightsClipped, dynamicRange, verdict, bias, guidance };
  }, [hist]);
}
