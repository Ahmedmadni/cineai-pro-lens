import { exportJsonDocument } from "./jsonDocumentFile";

export async function copyCaptureMetadata(text: string): Promise<void> {
  if (typeof navigator === "undefined" || typeof navigator.clipboard?.writeText !== "function") throw new Error("النسخ غير متاح هنا. استخدم تصدير JSON.");
  try { await navigator.clipboard.writeText(text); }
  catch { throw new Error("تعذر نسخ JSON. تحقق من إذن الحافظة أو استخدم التصدير."); }
}

export function exportCaptureMetadataFile(text: string, captureId: string) {
  const id = captureId.replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "capture";
  return exportJsonDocument({ text, fileName: `cineai-meta-${id}-${Date.now()}.json`, folder: "cineai-metadata",
    title: "بيانات لقطة CineAI", dialogTitle: "احفظ بيانات اللقطة" });
}
