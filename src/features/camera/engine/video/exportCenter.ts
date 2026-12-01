// Milestone 4 — Professional export center.
// Wraps the existing CaptureQueue with video-specific job factories:
// format, resolution, bitrate, filename templating, watermark hook,
// thumbnail generation. Actual re-encoding uses a lightweight WebCodecs
// path where supported, otherwise remuxes the original blob.
import { getCaptureQueue, type Job } from "../export/CaptureQueue";
import { formatFilename } from "../export/encoders";
import { exportFile, safeExportName } from "../export/exportFile";
import { saveMedia } from "@/features/platform/native";
import type { VideoCodec, VideoContainer } from "./types";

export type ExportSettings = {
  container: VideoContainer;
  codec: VideoCodec;
  bitrate: number;
  resolution?: { w: number; h: number };
  fps?: number;
  hdr?: boolean;
  quality?: number;                    // 0..1 subjective
  watermark?: { text: string; opacity: number } | null;
  filenameTemplate: string;            // e.g. "cineai-{date}-{id}"
  includeMetadata: boolean;
  thumbnail: boolean;
};

export const DEFAULT_EXPORT: ExportSettings = {
  container: "webm", codec: "vp9",
  bitrate: 24_000_000, hdr: false, quality: 0.9,
  watermark: null,
  filenameTemplate: "cineai-{date}-{id}",
  includeMetadata: true, thumbnail: true,
};

export type ExportRequest = {
  clipId: string;
  sourceBlob: Blob;
  sourceUrl: string;
  durationMs: number;
  settings: ExportSettings;
};

export function enqueueExport(req: ExportRequest): Job {
  const q = getCaptureQueue();
  const date = new Date().toISOString().slice(0, 10);
  const name = safeExportName(formatFilename(req.settings.filenameTemplate, { date, id: req.clipId.slice(0, 8) }));
  return q.enqueue({
    kind: "export",
    priority: 5,
    label: `${name} · original container`,
    maxAttempts: 2,
    meta: { captureId: req.clipId },
    run: async (report, signal, beginCommit) => {
      if (signal.aborted) throw new Error("cancelled");
      const source = req.sourceBlob;
      const actual = exportFile(source.type, false);
      if (!source.size) throw new Error("ملف فيديو فارغ");
      if (actual.extension !== req.settings.container)
        throw new Error("تحويل حاوية الفيديو غير متاح؛ اختر الصيغة الأصلية");
      if (req.settings.resolution || req.settings.fps || req.settings.hdr || req.settings.watermark)
        throw new Error("إعادة ترميز الفيديو والعلامة المائية غير متاحة في مسار النسخ الأصلي");
      // Stream-copy unchanged bytes via the existing local/native save path.
      report(0.5);
      beginCommit();
      const result = await saveMedia({ blob: source, fileName: `${name}.${actual.extension}`, mimeType: actual.mime });
      if (!result.ok) throw new Error(result.error || "تعذر تصدير الفيديو");
      report(1);
    },
  });
}

export async function generateThumbnail(videoUrl: string, atMs = 500): Promise<string | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.src = videoUrl; v.crossOrigin = "anonymous"; v.muted = true; v.playsInline = true;
    v.addEventListener("loadedmetadata", () => { v.currentTime = Math.min(atMs / 1000, v.duration - 0.1); });
    v.addEventListener("seeked", () => {
      const c = document.createElement("canvas");
      c.width = v.videoWidth; c.height = v.videoHeight;
      const ctx = c.getContext("2d");
      if (!ctx) return resolve(null);
      ctx.drawImage(v, 0, 0);
      resolve(c.toDataURL("image/jpeg", 0.75));
    });
    v.addEventListener("error", () => resolve(null));
  });
}
