// Night engine — Phases 1 + 3: intelligent burst fusion.
// Scores each frame for sharpness, exposure, and motion vs. reference; drops
// unusable frames; weights the survivors when averaging. Alignment is reused
// from the existing computational engine (integer projection search).
import { estimateOffsets, drawAligned, type Offset } from "../../computational/align";
import { frameToImageData, newCanvas } from "../../computational/fusion";
import type { Burst, Frame } from "../../computational/types";
import { luma8 } from "../luma";

export type FrameScore = {
  index: number;
  offset: Offset;
  sharpness: number;   // 0..1
  exposure: number;    // 0..1  (well-exposedness vs midtone)
  motion: number;      // 0..1  (higher = more motion vs reference)
  confidence: number;  // 0..1  final weight
  rejected: boolean;
};

function quickSharpness(img: ImageData): number {
  const { width: w, height: h, data } = img;
  const step = Math.max(1, Math.round(Math.min(w, h) / 160));
  let sumSq = 0, n = 0;
  for (let y = step; y < h - step; y += step) {
    for (let x = step; x < w - step; x += step) {
      const i = (y * w + x) * 4;
      const l = luma8(data[i], data[i + 1], data[i + 2]);
      const lx = luma8(data[i + 4], data[i + 5], data[i + 6]);
      const ly = luma8(data[i + w * 4], data[i + w * 4 + 1], data[i + w * 4 + 2]);
      const gx = lx - l, gy = ly - l;
      sumSq += gx * gx + gy * gy; n++;
    }
  }
  return Math.min(1, (sumSq / n) / 1800);
}

function wellExposed(l: number) {
  // Broad gaussian centred on mid-shadow (0.35) — night bias.
  const d = l - 0.35;
  return Math.exp(-(d * d) / (2 * 0.28 * 0.28));
}

function motionDiff(a: ImageData, b: ImageData): number {
  const { width: w, height: h } = a;
  const step = Math.max(2, Math.round(Math.min(w, h) / 96));
  let sum = 0, n = 0;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4;
      if (a.data[i+3] === 0 || b.data[i+3] === 0) continue;
      const la = luma8(a.data[i], a.data[i + 1], a.data[i + 2]);
      const lb = luma8(b.data[i], b.data[i + 1], b.data[i + 2]);
      sum += Math.abs(la - lb); n++;
    }
  }
  return n ? Math.min(1, sum / n / 30) : 1;
}

/**
 * Score every frame, drop the worst, and return the selected set with fusion
 * weights. Always keeps at least 3 frames (or all of them, whichever is less).
 */
export function selectAndScoreFrames(burst: Burst): {
  offsets: Offset[];
  scores: FrameScore[];
  weights: Float32Array;
  refIndex: number;
  rejected: number;
} {
  const offsets = estimateOffsets(burst.frames);

  // Pre-render aligned ImageData for scoring — reused when we fuse.
  const rendered: ImageData[] = [];
  for (let i = 0; i < burst.frames.length; i++) {
    const f = burst.frames[i];
    const c = newCanvas(f.width, f.height);
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    drawAligned(ctx, f, offsets[i]);
    rendered.push(ctx.getImageData(0, 0, f.width, f.height));
    c.width = c.height = 1;
  }

  // Reference = sharpest of the first three frames — often the trigger frame
  // is the most stable one, but not always.
  const preview = rendered.slice(0, Math.min(3, rendered.length));
  let refIndex = 0, bestSharp = -1;
  for (let i = 0; i < preview.length; i++) {
    const s = quickSharpness(preview[i]);
    if (s > bestSharp) { bestSharp = s; refIndex = i; }
  }
  const ref = rendered[refIndex];

  const scores: FrameScore[] = rendered.map((img, i) => {
    const sharp = quickSharpness(img);
    // exposure — mean well-exposedness.
    let sumExp = 0, n = 0;
    const step = Math.max(2, Math.round(Math.min(img.width, img.height) / 96));
    for (let y = 0; y < img.height; y += step) {
      for (let x = 0; x < img.width; x += step) {
        const p = (y * img.width + x) * 4;
        const l = luma8(img.data[p], img.data[p + 1], img.data[p + 2]) / 255;
        sumExp += wellExposed(l); n++;
      }
    }
    const exposure = sumExp / n;
    const motion = i === refIndex ? 0 : motionDiff(ref, img);
    const offErr = Math.hypot(offsets[i].dx, offsets[i].dy);
    const alignPenalty = Math.min(1, offErr / (Math.max(img.width, img.height) * 0.04));
    const confidence = Math.max(
      0,
      0.45 * sharp + 0.30 * exposure + 0.15 * (1 - motion) + 0.10 * (1 - alignPenalty),
    );
    return { index: i, offset: offsets[i], sharpness: sharp, exposure, motion, confidence, rejected: false };
  });

  // Reject frames with excessive motion or way below the median confidence.
  const sortedConf = [...scores].map((s) => s.confidence).sort((a, b) => a - b);
  const median = sortedConf[Math.floor(sortedConf.length / 2)];
  const minKeep = Math.min(scores.length, 3);
  const sortedByConf = [...scores].sort((a, b) => b.confidence - a.confidence);
  const forcedKeep = new Set(sortedByConf.slice(0, minKeep).map((s) => s.index));

  let rejected = 0;
  for (const s of scores) {
    const tooMuchMotion = s.motion > 0.55;
    const tooDim = s.confidence < median * 0.55;
    if (s.index !== refIndex && (tooMuchMotion || (!forcedKeep.has(s.index) && tooDim))) {
      s.rejected = true; rejected++;
    }
  }

  // Give the reference an extra pull so alignment doesn't drift.
  scores[refIndex].confidence = Math.min(1, scores[refIndex].confidence * 1.15);

  const weights = new Float32Array(scores.length);
  let sum = 0;
  for (const s of scores) {
    weights[s.index] = s.rejected ? 0 : s.confidence;
    sum += weights[s.index];
  }
  if (sum > 0) for (let i = 0; i < weights.length; i++) weights[i] /= sum;

  return { offsets, scores, weights, refIndex, rejected };
}

/**
 * Weighted burst fusion with per-pixel deghosting. Motion-heavy pixels fall
 * back to the reference frame so moving subjects stay sharp.
 */
export function fuseWeighted(
  burst: Burst,
  offsets: Offset[],
  weights: Float32Array,
  refIndex: number,
  deghostThreshold = 0.28,
): ImageData {
  const { width: w, height: h } = burst;
  const acc = new Float32Array(w * h * 3);
  const wAcc = new Float32Array(w * h);

  const ref = frameToImageData(burst.frames[0]);
  const refDrawn = (() => {
    const c = newCanvas(w, h);
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    drawAligned(ctx, burst.frames[refIndex], offsets[refIndex]);
    const data = ctx.getImageData(0, 0, w, h);
    c.width = c.height = 1;
    return data;
  })();

  for (let i = 0; i < burst.frames.length; i++) {
    if (weights[i] <= 0) continue;
    const f = burst.frames[i];
    const c = newCanvas(w, h);
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    drawAligned(ctx, f, offsets[i]);
    const img = ctx.getImageData(0, 0, w, h);
    c.width = c.height = 1;
    const evGain = Math.pow(2, -f.ev);

    for (let p = 0; p < w * h; p++) {
      const s = p * 4, d = p * 3;
      if (img.data[s + 3] === 0) continue;
      const r = img.data[s] * evGain;
      const g = img.data[s + 1] * evGain;
      const b = img.data[s + 2] * evGain;

      let wgt = weights[i];
      if (i !== refIndex) {
        const reference = refDrawn.data[s+3] ? refDrawn.data : ref.data;
        const rr = reference[s], rg = reference[s + 1], rb = reference[s + 2];
        const diff = (Math.abs(r - rr) + Math.abs(g - rg) + Math.abs(b - rb)) / (3 * 255);
        if (diff > deghostThreshold) {
          // Soft roll-off: proportionally down-weight ghosted pixels.
          const t = Math.min(1, (diff - deghostThreshold) / deghostThreshold);
          wgt *= 1 - t;
          if (wgt <= 0.0001) continue;
        }
      }

      acc[d] += r * wgt;
      acc[d + 1] += g * wgt;
      acc[d + 2] += b * wgt;
      wAcc[p] += wgt;
    }
  }

  const out = new ImageData(w, h);
  for (let p = 0; p < w * h; p++) {
    const s = p * 4, d = p * 3;
    if (wAcc[p] > 0) {
      out.data[s] = Math.min(255, acc[d] / wAcc[p]);
      out.data[s + 1] = Math.min(255, acc[d + 1] / wAcc[p]);
      out.data[s + 2] = Math.min(255, acc[d + 2] / wAcc[p]);
    } else {
      // Fully ghosted — fall back to reference frame.
      out.data[s] = ref.data[s];
      out.data[s + 1] = ref.data[s + 1];
      out.data[s + 2] = ref.data[s + 2];
    }
    out.data[s + 3] = 255;
  }
  return out;
}

/**
 * Adaptive frame count recommendation based on a live source's mean brightness.
 * Darker scenes get more frames; well-lit scenes get fewer. Bounded 4..12.
 */
export function recommendNightFrameCount(video: HTMLVideoElement, base = 8): number {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) return base;
  try {
    const sw = 64, sh = Math.max(16, Math.round((h / w) * 64));
    const c = document.createElement("canvas");
    c.width = sw; c.height = sh;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(video, 0, 0, sw, sh);
    const { data } = ctx.getImageData(0, 0, sw, sh);
    let sum = 0, n = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum += luma8(data[i], data[i + 1], data[i + 2]); n++;
    }
    const mean = sum / n; // 0..255
    // 0 (pitch dark) -> 12, 30 -> 10, 60 -> 8, 100+ -> 5
    if (mean < 15) return 12;
    if (mean < 35) return 10;
    if (mean < 65) return 8;
    if (mean < 100) return 6;
    return Math.max(4, base - 3);
  } catch {
    return base;
  }
}

// Frame typed re-export so consumers don't need two imports.
export type { Frame };
