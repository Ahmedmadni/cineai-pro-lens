import type { Capture } from "../../types";

export type CaptureStorageSize = { count: number; bytes: number; unknown: number };
export type GalleryStorageSize = { photos: CaptureStorageSize; videos: CaptureStorageSize; total: CaptureStorageSize };
export type GalleryStorageEstimate = { status: "ready"; usage: number | null; quota: number | null; percent: number | null } | { status: "unsupported" | "failed" };

/** Sum original Blob lengths; do not read/decode media or claim disk allocation. */
export function galleryStorageSize(captures: readonly Capture[]): GalleryStorageSize {
  const result: GalleryStorageSize = {
    photos: { count: 0, bytes: 0, unknown: 0 }, videos: { count: 0, bytes: 0, unknown: 0 }, total: { count: 0, bytes: 0, unknown: 0 },
  };
  for (const capture of captures) {
    const group = capture.type === "photo" ? result.photos : result.videos;
    group.count++; result.total.count++;
    if (capture.blob instanceof Blob) { group.bytes += capture.blob.size; result.total.bytes += capture.blob.size; }
    else { group.unknown++; result.total.unknown++; }
  }
  return result;
}

export function formatStorageBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) return "غير معروف";
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let value = bytes, unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
  return `${new Intl.NumberFormat("en", { maximumFractionDigits: unit ? 1 : 0 }).format(value)} ${units[unit]}`;
}

/** Missing estimates stay unknown; quota is for the origin, not the device. */
export async function readGalleryStorageEstimate(): Promise<GalleryStorageEstimate> {
  try {
    if (typeof navigator === "undefined" || typeof navigator.storage?.estimate !== "function") return { status: "unsupported" };
    const estimate = await navigator.storage.estimate();
    const valid = (value: unknown): number | null => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
    const usage = valid(estimate.usage), quota = valid(estimate.quota);
    const percent = usage !== null && quota !== null && quota > 0 && usage <= quota ? usage / quota * 100 : null;
    return { status: "ready", usage, quota, percent };
  } catch { return { status: "failed" }; }
}
