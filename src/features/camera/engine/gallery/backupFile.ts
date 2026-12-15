import { exportJsonDocument } from "./jsonDocumentFile";

export async function exportGalleryBackupFile(text: string): Promise<"share-request" | "download-request"> {
  return exportJsonDocument({ text, fileName: `cineai-gallery-organization-${Date.now()}.json`, folder: "cineai-backups",
    title: "تنظيم معرض CineAI", dialogTitle: "احفظ نسخة تنظيم المعرض" });
}
