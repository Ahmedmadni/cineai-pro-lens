// Wave C2 — Format encoders.
// Canvas → Blob for still images. HEIF/AVIF are attempted via canvas.toBlob
// and fall back to WebP when unsupported.

export type ImageFormat = "jpeg" | "png" | "webp" | "heif" | "avif";
export type VideoFormat = "mp4" | "webm" | "mov";

export type EncodeOptions = {
  format: ImageFormat;
  quality?: number;      // 0..1
  maxWidth?: number;
};

const MIME: Record<ImageFormat, string> = {
  jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  heif: "image/heif", avif: "image/avif",
};

export async function encodeCanvas(source: HTMLCanvasElement | ImageBitmap, opts: EncodeOptions): Promise<Blob> {
  const canvas = document.createElement("canvas");
  let w = "width" in source ? source.width : 0;
  let h = "height" in source ? source.height : 0;
  if (opts.maxWidth && w > opts.maxWidth) {
    const s = opts.maxWidth / w; w = opts.maxWidth; h = Math.round(h * s);
  }
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(source as CanvasImageSource, 0, 0, w, h);

  let mime = MIME[opts.format];
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, mime, opts.quality ?? 0.92));
  if (blob && blob.type === mime) return blob;
  // Fallback to WebP → JPEG
  if (opts.format === "heif" || opts.format === "avif") {
    const alt = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", opts.quality ?? 0.92));
    if (alt) return alt;
  }
  const jpg = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", opts.quality ?? 0.92));
  if (!jpg) throw new Error("encode failed");
  return jpg;
}

export function formatFilename(template: string, ctx: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(ctx[k] ?? ""));
}
