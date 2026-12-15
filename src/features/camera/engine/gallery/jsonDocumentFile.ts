import { isNative } from "@/features/platform/native/capabilities";

export type JsonDocumentDelivery = "share-request" | "download-request";
type Options = { text: string; fileName: string; title: string; dialogTitle: string; folder: "cineai-backups" | "cineai-metadata" };

export async function exportJsonDocument({ text, fileName, title, dialogTitle, folder }: Options): Promise<JsonDocumentDelivery> {
  if (fileName.length > 180 || !/^[a-z0-9][a-z0-9._-]*\.json$/i.test(fileName) || !["cineai-backups", "cineai-metadata"].includes(folder)) throw new Error("اسم ملف JSON غير صالح");
  if (isNative()) {
    // Retain the staged file for recipients; cache eviction belongs to the OS.
    const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
    const { Share } = await import("@capacitor/share");
    const result = await Filesystem.writeFile({ path: `${folder}/${crypto.randomUUID()}/${fileName}`,
      data: text, directory: Directory.Cache, encoding: Encoding.UTF8, recursive: true });
    await Share.share({ title, files: [result.uri], dialogTitle });
    return "share-request";
  }
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  try {
    const link = document.createElement("a"); link.href = url; link.download = fileName; link.click();
  } finally { setTimeout(() => URL.revokeObjectURL(url), 4000); }
  return "download-request";
}
