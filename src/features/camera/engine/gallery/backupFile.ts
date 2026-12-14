import { isNative } from "@/features/platform/native/capabilities";

export async function exportGalleryBackupFile(text: string): Promise<"share-request" | "download-request"> {
  const fileName = `cineai-gallery-organization-${Date.now()}.json`;
  if (isNative()) {
    // JSON is a document, not a MediaStore image/video. Keep the cache file available
    // for the recipient after the sheet closes; the OS owns eventual cache eviction.
    const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
    const { Share } = await import("@capacitor/share");
    const result = await Filesystem.writeFile({ path: `cineai-backups/${crypto.randomUUID()}/${fileName}`,
      data: text, directory: Directory.Cache, encoding: Encoding.UTF8, recursive: true });
    await Share.share({ title: "تنظيم معرض CineAI", files: [result.uri], dialogTitle: "احفظ نسخة تنظيم المعرض" });
    return "share-request";
  }
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  try {
    const link = document.createElement("a");
    link.href = url; link.download = fileName; link.click();
  } finally { setTimeout(() => URL.revokeObjectURL(url), 4000); }
  return "download-request";
}
