// Wave C2 — Format encoders.
// Canvas → Blob. Never silently return a different container.

export type ImageFormat = "jpeg" | "png" | "webp" | "heif" | "avif";
export type VideoFormat = "mp4" | "webm" | "mov";

export type EncodeOptions = {
  format: ImageFormat;
  quality?: number;      // 0..1
  maxWidth?: number;
  signal?: AbortSignal;
};

const MIME: Record<ImageFormat, string> = {
  jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  heif: "image/heif", avif: "image/avif",
};

export function exportDimensions(width: number, height: number, maxWidth = 0) {
  if (!Number.isSafeInteger(width) || width <= 0 || !Number.isSafeInteger(height) || height <= 0 ||
      !Number.isSafeInteger(maxWidth) || maxWidth < 0) throw new Error("أبعاد الصورة غير صالحة");
  const w = maxWidth > 0 ? Math.min(width, maxWidth) : width;
  return { width: w, height: Math.max(1, Math.round(height * (w / width))) };
}

export async function encodeCanvas(source: HTMLCanvasElement | ImageBitmap, opts: EncodeOptions): Promise<Blob> {
  if (opts.signal?.aborted) throw new DOMException("Export cancelled", "AbortError");
  const { width, height } = exportDimensions(source.width, source.height, opts.maxWidth);
  if (!Object.prototype.hasOwnProperty.call(MIME, opts.format)) throw new Error("صيغة الصورة غير مدعومة");
  const mime = MIME[opts.format];
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.drawImage(source as CanvasImageSource, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve, reject) => {
      let settled = false;
      const finish = (blob: Blob | null, error?: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        opts.signal?.removeEventListener("abort", abort);
        if (error) reject(error); else resolve(blob);
      };
      const abort = () => finish(null, new DOMException("Export cancelled", "AbortError"));
      const timeout = setTimeout(() => finish(null, new Error("انتهت مهلة تجهيز الصورة. أعد المحاولة")), 30_000);
      opts.signal?.addEventListener("abort", abort, { once: true });
      if (opts.signal?.aborted) { abort(); return; }
      try { canvas.toBlob(blob => finish(blob), mime, opts.quality ?? 0.92); }
      catch (error) { finish(null, error instanceof Error ? error : new Error(String(error))); }
    });
    if (!blob || !blob.size || blob.type !== mime) throw new Error("صيغة الصورة المختارة غير مدعومة على هذا الجهاز");
    return blob;
  } finally { canvas.width = canvas.height = 1; }
}

export function formatFilename(template: string, ctx: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(ctx[k] ?? ""));
}

