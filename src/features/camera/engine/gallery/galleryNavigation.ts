import type { Capture } from "../../types";

export const GALLERY_THUMBNAIL_WINDOW = 21;

/** Keep the caller's order; the viewer never sorts or wraps at either end. */
export function galleryNavigation(captures: readonly Capture[], currentId: string) {
  const index = captures.findIndex(capture => capture.id === currentId);
  const total = captures.length;
  if (index < 0) return { index, total, previous: null, next: null, start: 0, thumbnails: [] as Capture[] };
  const start = Math.max(0, Math.min(index - Math.floor(GALLERY_THUMBNAIL_WINDOW / 2), total - GALLERY_THUMBNAIL_WINDOW));
  return { index, total, start, previous: captures[index - 1] ?? null, next: captures[index + 1] ?? null,
    thumbnails: captures.slice(start, start + GALLERY_THUMBNAIL_WINDOW) };
}
