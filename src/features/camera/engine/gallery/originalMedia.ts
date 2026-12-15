import { saveMedia } from "@/features/platform/native/bridge";
import type { SaveMediaInput, SaveMediaResult } from "@/features/platform/native/types";
import type { Capture } from "../../types";
import { videoFormat } from "../video/videoFormat";

export type OriginalCaptureSaver = (capture: Capture) => SaveMediaResult | Promise<SaveMediaResult>;
const images: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "image/gif": "gif", "image/bmp": "bmp", "image/heic": "heic", "image/heif": "heif", "image/tiff": "tif" };

export function originalMediaFormat(type: string) {
  const raw = type.split(";")[0].trim().toLowerCase(), mime = raw === "image/jpg" ? "image/jpeg" : raw;
  if (Object.hasOwn(images, mime)) return { extension: images[mime], mime };
  return videoFormat(mime);
}

export function originalMediaInput(capture: Capture): SaveMediaInput {
  if (!(capture.blob instanceof Blob) || !capture.blob.size) throw new Error("EMPTY_MEDIA");
  const format = originalMediaFormat(capture.blob.type);
  const id = capture.id.replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "capture";
  const kind = capture.type === "video" ? "video" : "photo";
  return { blob: capture.blob, fileName: `cineai-${kind}-${id}-${Date.now()}.${format.extension}`, mimeType: format.mime };
}

/** Save the same Blob once. Never add another publication after an uncertain failure. */
export async function saveOriginalCapture(capture: Capture, writer: (input: SaveMediaInput) => Promise<SaveMediaResult> = saveMedia): Promise<SaveMediaResult> {
  try {
    const result = await writer(originalMediaInput(capture));
    return result.ok && ["mediastore", "filesystem", "download"].includes(result.via) ? result : { ...result, ok: false };
  } catch (error) {
    return { ok: false, via: "none", error: error instanceof Error && error.message === "EMPTY_MEDIA" ? "EMPTY_MEDIA" : "SAVE_FAILED" };
  }
}
