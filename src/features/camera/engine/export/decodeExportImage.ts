const DECODE_TIMEOUT_MS = 15_000;

// Local decoding must settle so one damaged image cannot block the export queue.
export function decodeExportImage(blob: Blob, signal: AbortSignal): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new DOMException("Export cancelled", "AbortError")); return; }
    if (!blob.size) { reject(new Error("ملف الصورة فارغ")); return; }
    const image = new Image();
    let url: string | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      image.onload = image.onerror = null;
      signal.removeEventListener("abort", abort);
      if (error) image.removeAttribute("src");
      if (url) URL.revokeObjectURL(url);
      if (error) reject(error);
      else resolve(image);
    };
    const abort = () => finish(new DOMException("Export cancelled", "AbortError"));
    image.onload = () => {
      if (image.naturalWidth > 0 && image.naturalHeight > 0) finish();
      else finish(new Error("أبعاد الصورة غير صالحة"));
    };
    image.onerror = () => finish(new Error("تعذر قراءة الصورة. قد يكون الملف تالفًا أو غير مدعوم"));
    signal.addEventListener("abort", abort, { once: true });
    timeout = setTimeout(() => finish(new Error("انتهت مهلة قراءة الصورة. أعد المحاولة")), DECODE_TIMEOUT_MS);
    try {
      url = URL.createObjectURL(blob);
      image.src = url;
    } catch (error) {
      finish(error instanceof Error ? error : new Error(String(error)));
    }
  });
}
