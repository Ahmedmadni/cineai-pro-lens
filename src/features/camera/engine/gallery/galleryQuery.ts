import type { Capture } from "../../types";
import { emptyEntry, type GalleryEntries } from "./store";

export type GalleryFilter = "all" | "photo" | "video" | "favorite";
export type GallerySort = "newest" | "oldest";
export type GalleryDateRange = { from: string; to: string };
export type GalleryQuery = { filter: GalleryFilter; query: string; album?: string | null; tag?: string; dateFrom?: string; dateTo?: string; sort?: GallerySort };
const entryFor = (entries: GalleryEntries, id: string) => Object.hasOwn(entries, id) ? entries[id] : emptyEntry();

function validDayKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return year > 0 && month >= 1 && month <= 12 && day >= 1 && day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

export function galleryDateRangeError({ from, to }: GalleryDateRange): string | null {
  if ((from && !validDayKey(from)) || (to && !validDayKey(to))) return "اختر تاريخًا صالحًا";
  if (from && to && from > to) return "تاريخ البداية يجب أن يسبق تاريخ النهاية أو يساويه";
  return null;
}

export function galleryDatePreset(preset: "today" | "week", now = Date.now()): GalleryDateRange {
  const start = new Date(now);
  if (preset === "week") start.setDate(start.getDate() - 6);
  return { from: galleryDayKey(start.getTime()), to: galleryDayKey(now) };
}

export function filterGallery(captures: Capture[], entries: GalleryEntries, options: GalleryQuery): Capture[] {
  const query = options.query.trim().toLocaleLowerCase();
  const from = options.dateFrom ?? "", to = options.dateTo ?? "";
  if (galleryDateRangeError({ from, to })) return [];
  return captures.filter(capture => {
    if (from || to) {
      const day = galleryDayKey(capture.createdAt);
      if (!day || (from && day < from) || (to && day > to)) return false;
    }
    const entry = entryFor(entries, capture.id);
    if (options.filter === "favorite" && !entry.favorite) return false;
    if ((options.filter === "photo" || options.filter === "video") && capture.type !== options.filter) return false;
    if (options.album !== undefined && entry.album !== options.album) return false;
    if (options.tag !== undefined && !entry.tags.includes(options.tag)) return false;
    return !query || [capture.filter, capture.mode, entry.album ?? "", ...entry.tags]
      .some(text => text.toLocaleLowerCase().includes(query));
  }).sort((a, b) => {
    const aValid = Number.isFinite(new Date(a.createdAt).getTime());
    const bValid = Number.isFinite(new Date(b.createdAt).getTime());
    if (!aValid || !bValid) return Number(bValid) - Number(aValid);
    return options.sort === "oldest" ? a.createdAt - b.createdAt : b.createdAt - a.createdAt;
  });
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
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function galleryDayLabel(key: string, now = Date.now()): string {
  if (!key) return "تاريخ غير معروف";
  if (key === galleryDayKey(now)) return "اليوم";
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (key === galleryDayKey(yesterday.getTime())) return "أمس";
  return new Date(`${key}T12:00:00`).toLocaleDateString("ar", { day: "numeric", month: "long", year: "numeric" });
}
