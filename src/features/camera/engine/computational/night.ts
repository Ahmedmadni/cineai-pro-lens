// Milestone 3 — Computational night mode.
// Stacks a long burst with equal weight, aggressive deghosting for handheld
// motion, and strong post-fusion NR + local contrast.
import { alignBurst, canvasToBlob, meanFuse, newCanvas } from "./fusion";
import { denoise } from "./denoise";
import { sharpen } from "./sharpen";
import { applyImageScience } from "../imageScience";
import { analyzeScene } from "./sceneClassifier";
import type { Burst, FusionOptions, FusionResult } from "./types";

/** Simple local contrast (CLAHE-ish): boost luma minus wide blur. */
function localContrast(img: ImageData, amount: number): ImageData {
  if (amount <= 0) return img;
  const { width: w, height: h, data } = img;
  const out = new ImageData(new Uint8ClampedArray(data), w, h);
  const radius = 6;
  const boost = amount;
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      let sum = 0, n = 0;
      for (let dy = -radius; dy <= radius; dy += 3) {
        for (let dx = -radius; dx <= radius; dx += 3) {
          const nx = Math.min(w - 1, Math.max(0, x + dx));
          const ny = Math.min(h - 1, Math.max(0, y + dy));
          const i = (ny * w + nx) * 4;
          sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          n++;
        }
      }
      const avg = sum / n;
      for (let by = 0; by < 2 && y + by < h; by++) {
        for (let bx = 0; bx < 2 && x + bx < w; bx++) {
          const i = ((y + by) * w + (x + bx)) * 4;
          const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          const k = 1 + boost * ((l - avg) / 128);
          out.data[i]     = Math.min(255, Math.max(0, data[i] * k));
          out.data[i + 1] = Math.min(255, Math.max(0, data[i + 1] * k));
          out.data[i + 2] = Math.min(255, Math.max(0, data[i + 2] * k));
        }
      }
    }
  }
  return out;
}

/** Hot pixel suppression — 3x3 median of luma outliers. */
function killHotPixels(img: ImageData): ImageData {
  const { width: w, height: h, data } = img;
  const out = new ImageData(new Uint8ClampedArray(data), w, h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const ci = (y * w + x) * 4;
      const cl = 0.2126 * data[ci] + 0.7152 * data[ci + 1] + 0.0722 * data[ci + 2];
      let neighborSum = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const i = ((y + dy) * w + (x + dx)) * 4;
          neighborSum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        }
      const avg = neighborSum / 8;
      if (cl - avg > 60) {
        out.data[ci]     = (data[ci - 4] + data[ci + 4]) >> 1;
        out.data[ci + 1] = (data[ci - 3] + data[ci + 5]) >> 1;
        out.data[ci + 2] = (data[ci - 2] + data[ci + 6]) >> 1;
      }
    }
  }
  return out;
}

export async function fuseNight(
  burst: Burst,
  opts: FusionOptions = { mode: "night" },
): Promise<FusionResult> {
  const t0 = performance.now();
  const stages: Record<string, number> = {};
  const strength = opts.strength ?? 0.7;

  opts.onProgress?.(0.05, "align");
  let s = performance.now();
  const offsets = alignBurst(burst);
  stages.align = performance.now() - s;
  const maxOffsetPx = Math.max(...offsets.map((o) => Math.hypot(o.dx, o.dy)));
  const handheld = maxOffsetPx > 3;

  opts.onProgress?.(0.3, "stack");
  s = performance.now();
  let img = meanFuse(burst, offsets, () => 1, handheld ? 0.28 : 0);
  stages.stack = performance.now() - s;

  opts.onProgress?.(0.55, "hotPixels");
  s = performance.now();
  img = killHotPixels(img);
  stages.hotPixels = performance.now() - s;

  opts.onProgress?.(0.7, "denoise");
  s = performance.now();
  img = denoise(img, strength);
  stages.denoise = performance.now() - s;

  opts.onProgress?.(0.85, "localContrast");
  s = performance.now();
  img = localContrast(img, strength * 0.6);
  stages.localContrast = performance.now() - s;

  if (opts.sharpen ?? true) {
    s = performance.now();
    img = sharpen(img, 0.4);
    stages.sharpen = performance.now() - s;
  }

  // Image Science Engine — phases 3..10 (night-biased via scene report).
  s = performance.now();
  const scene = analyzeScene(img);
  scene.lowLight = true;
  const science = applyImageScience(img, {
    strength: Math.min(1, strength + 0.1),
    scene,
    onProgress: (p) => opts.onProgress?.(0.9 + 0.09 * p, "science"),
    signal: opts.signal,
  });
  img = science.image;
  stages.science = performance.now() - s;

  const canvas = newCanvas(img.width, img.height);
  canvas.getContext("2d")!.putImageData(img, 0, 0);
  const blob = await canvasToBlob(canvas);
  opts.onProgress?.(1, "done");
  return {
    canvas, blob,
    metadata: {
      mode: "night",
      frameCount: burst.frames.length,
      totalMs: performance.now() - t0,
      stages,
      alignment: { maxOffsetPx, rejected: 0 },
      aiModules: ["image-science-v2", ...science.report.ranPhases],
    },
  };
}
