import type { Capture } from "../../types";
import { mergeCaptures } from "./captureRepository";

type ObjectUrls = { create: (blob: Blob) => string; revoke: (url: string) => void };
/** Merge a late read without replacing live captures or leaking partial URLs. */
export function restoreGalleryCaptures(current: Capture[], records: readonly Omit<Capture, "url">[], removed: ReadonlySet<string>, urls: ObjectUrls = {
  create: blob => URL.createObjectURL(blob), revoke: url => URL.revokeObjectURL(url),
}): Capture[] {
  const seen = new Set(current.map(capture => capture.id));
  const restored: Capture[] = [];
  try {
    for (const record of records) {
      if (seen.has(record.id) || removed.has(record.id) || !(record.blob instanceof Blob) || !record.blob.size) continue;
      const url = urls.create(record.blob);
      restored.push({ ...record, url }); seen.add(record.id);
    }
    // Live pending deletions stay until removeCapture confirms success; its
    // tombstones only exclude records from the late database snapshot here.
    return mergeCaptures(current, restored, new Set());
  } catch (error) {
    for (const capture of restored) { try { urls.revoke(capture.url); } catch { /* finish releasing other URLs */ } }
    throw error;
  }
}
