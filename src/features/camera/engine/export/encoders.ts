// Wave C2 — Format encoders.
// Canvas → Blob. Never silently return a different container.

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
  const ctx = canvas.getContext("2d");
  if (!ctx) { canvas.width = canvas.height = 1; throw new Error("Canvas unavailable"); }
  ctx.drawImage(source as CanvasImageSource, 0, 0, w, h);

  const mime = MIME[opts.format];
  try {
    const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, mime, opts.quality ?? 0.92));
    if (!blob || !blob.size || blob.type !== mime) throw new Error("صيغة الصورة المختارة غير مدعومة على هذا الجهاز");
    return blob;
  } finally { canvas.width = canvas.height = 1; }
}

export function formatFilename(template: string, ctx: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(ctx[k] ?? ""));
}
