import type { Capture } from "../../types";
import { emptyEntry, type GalleryEntries } from "./store";

export type GalleryFilter = "all" | "photo" | "video" | "favorite";
export type GalleryQuery = { filter: GalleryFilter; query: string; album?: string | null; tag?: string };
const entryFor = (entries: GalleryEntries, id: string) => Object.hasOwn(entries, id) ? entries[id] : emptyEntry();

export function filterGallery(captures: Capture[], entries: GalleryEntries, options: GalleryQuery): Capture[] {
  const query = options.query.trim().toLocaleLowerCase();
  return captures.filter(capture => {
    const entry = entryFor(entries, capture.id);
    if (options.filter === "favorite" && !entry.favorite) return false;
    if ((options.filter === "photo" || options.filter === "video") && capture.type !== options.filter) return false;
    if (options.album !== undefined && entry.album !== options.album) return false;
    if (options.tag !== undefined && !entry.tags.includes(options.tag)) return false;
    return !query || [capture.filter, capture.mode, entry.album ?? "", ...entry.tags]
      .some(text => text.toLocaleLowerCase().includes(query));
  }).sort((a, b) => b.createdAt - a.createdAt);
}

export function galleryAlbums(captures: Capture[], entries: GalleryEntries): string[] {
  return [...new Set(captures.flatMap(capture => {
    const album = entryFor(entries, capture.id).album;
    return album ? [album] : [];
  }))].sort((a, b) => a.localeCompare(b, "ar"));
}

export function galleryDayKey(timestamp: number): string {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function galleryDayLabel(key: string, now = Date.now()): string {
  if (!key) return "تاريخ غير معروف";
  if (key === galleryDayKey(now)) return "اليوم";
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (key === galleryDayKey(yesterday.getTime())) return "أمس";
  return new Date(`${key}T12:00:00`).toLocaleDateString("ar", { day: "numeric", month: "long", year: "numeric" });
}
