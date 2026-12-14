import { saveMedia } from "@/features/platform/native";
import type { Capture } from "../../types";
import type { JobInput } from "./CaptureQueue";
import { encodeCanvas, exportDimensions, formatFilename, type ImageFormat } from "./encoders";
import { decodeExportImage } from "./decodeExportImage";
import { exportFile, safeExportName } from "./exportFile";
import { videoFormat } from "../video/videoFormat";

export type ExportSettings = { format: ImageFormat; quality: number; maxWidth: number; watermark: string; template: string };

function stamp(canvas: HTMLCanvasElement, text: string) {
  const ctx = canvas.getContext("2d")!;
  const size = Math.max(14, Math.round(canvas.width * 0.025));
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = size * 0.5;
  ctx.textBaseline = "bottom";
  ctx.fillText(text, size * 0.8, canvas.height - size * 0.8);
}

export function createExportJobs(captures: readonly Capture[], settings: ExportSettings, batchId: string): JobInput[] {
  const unique = [...new Map(captures.map(capture => [capture.id, { ...capture }])).values()];
  const options = { ...settings };
  return unique.map((capture, index) => {
    const isPhoto = capture.type === "photo";
    const date = new Date(capture.createdAt);
    const baseName = safeExportName(formatFilename(options.template, { mode: capture.mode, id: capture.id.slice(0, 8),
      date: Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : "unknown", filter: capture.filter }));
    // Append after sanitization/truncation so even a fixed template stays unique within this batch.
    const name = unique.length > 1 ? `${baseName}-${String(index + 1).padStart(3, "0")}` : baseName;
    return {
      kind: "export", priority: 8, maxAttempts: 2, batchId,
      label: `${name}.${isPhoto ? (options.format === "jpeg" ? "jpg" : options.format) : videoFormat(capture.blob.type).extension}`,
      run: async (report, signal, beginCommit) => {
        const check = () => { if (signal.aborted) throw new DOMException("Export cancelled", "AbortError"); };
        check();
        report(0.1);
        let blob = capture.blob;
        if (isPhoto) {
          const img = await decodeExportImage(capture.blob, signal);
          check();
          report(0.4);
          const size = exportDimensions(img.naturalWidth, img.naturalHeight, options.maxWidth);
          const canvas = document.createElement("canvas");
          canvas.width = size.width; canvas.height = size.height;
          try {
            const ctx = canvas.getContext("2d");
            if (!ctx) throw new Error("تعذر تجهيز الصورة");
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            if (options.watermark.trim()) stamp(canvas, options.watermark.trim());
            blob = await encodeCanvas(canvas, { format: options.format, quality: options.quality, signal });
          } finally { canvas.width = canvas.height = 1; }
        }
        report(0.85);
        check();
        const { extension, mime } = exportFile(blob.type, isPhoto);
        if (!blob.size) throw new Error("ملف فارغ");
        beginCommit();
        const result = await saveMedia({ blob, fileName: `${name}.${extension}`, mimeType: mime });
        if (!result.ok) throw new Error(result.error || "تعذر تصدير الملف");
        report(1);
      },
    };
  });
}
