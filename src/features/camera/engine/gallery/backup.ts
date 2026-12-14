import { validateGalleryEntries, type GalleryEntries } from "./store";

export const MAX_GALLERY_BACKUP_BYTES = 2 * 1024 * 1024;
export type GalleryBackup = { entries: GalleryEntries; legacy: boolean; exportedAt: string | null };
const APP = "cineai-camera-pro";
const KIND = "gallery-organization";

function checkSize(text: string) {
  if (new TextEncoder().encode(text).byteLength > MAX_GALLERY_BACKUP_BYTES) throw new Error("حجم ملف التنظيم يتجاوز 2 ميجابايت");
}

export function serializeGalleryBackup(entries: GalleryEntries, now = Date.now()): string {
  const text = JSON.stringify({ app: APP, kind: KIND, version: 1, exportedAt: new Date(now).toISOString(), entries: validateGalleryEntries(entries) }, null, 2);
  checkSize(text);
  return text;
}

export function parseGalleryBackup(text: string): GalleryBackup {
  checkSize(text);
  let value: unknown;
  try { value = JSON.parse(text.replace(/^\uFEFF/, "")); }
  catch { throw new Error("تعذر قراءة ملف JSON. لم تتغير بيانات المعرض."); }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("ملف التنظيم غير صالح");
  const envelope = value as Record<string, unknown>;
  if (typeof envelope.app === "string") {
    if (envelope.app !== APP || envelope.kind !== KIND || envelope.version !== 1 ||
      typeof envelope.exportedAt !== "string" || !Number.isFinite(Date.parse(envelope.exportedAt))) {
      throw new Error("صيغة نسخة التنظيم أو إصدارها غير مدعوم");
    }
    return { entries: validateGalleryEntries(envelope.entries), legacy: false, exportedAt: envelope.exportedAt };
  }
  // Accept the existing smart-archive raw metadata export without guessing filenames/IDs.
  return { entries: validateGalleryEntries(value), legacy: true, exportedAt: null };
}

export async function readGalleryBackup(file: Pick<File, "size" | "text">): Promise<GalleryBackup> {
  if (!Number.isSafeInteger(file.size) || file.size <= 0 || file.size > MAX_GALLERY_BACKUP_BYTES) throw new Error("اختر ملف تنظيم غير فارغ لا يتجاوز 2 ميجابايت");
  return parseGalleryBackup(await file.text());
}
