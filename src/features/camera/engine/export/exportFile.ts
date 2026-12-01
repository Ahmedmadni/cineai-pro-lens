import { videoFormat } from "../video/videoFormat";
const images: Record<string,string> = { "image/jpeg":"jpg", "image/png":"png", "image/webp":"webp", "image/avif":"avif", "image/heif":"heif" };
export function exportFile(type: string, photo: boolean) {
  const mime = type.split(";")[0].trim().toLowerCase();
  if (photo) {
    if (!Object.hasOwn(images, mime)) throw new Error("صيغة الصورة غير معروفة");
    return { extension: images[mime], mime };
  }
  const result = videoFormat(mime);
  if (result.extension === "bin") throw new Error("صيغة الفيديو غير معروفة؛ لا يمكن تصديره كفيديو");
  return result;
}
export function safeExportName(name: string) {
  return name.replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, "_").trim().replace(/^\.+|\.+$/g,"").slice(0,100) || "cineai";
}
