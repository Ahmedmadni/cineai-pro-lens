import { useCallback, useEffect, useRef, useState } from "react";
import { removeRecordingFile } from "../video/diskRecording";
import type { Capture } from "../../types";
import { captureRepository, mergeCaptures } from "./captureRepository";

export function usePersistentCaptures() {
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const items = useRef<Capture[]>([]);
  const removed = useRef(new Set<string>());
  const mounted = useRef(false);
  // Serialize writes and deletes, including bursts and delete-before-save completes.
  const pending = useRef<Promise<unknown>>(Promise.resolve());
  const enqueue = useCallback((operation: () => Promise<unknown>) => {
    const next = pending.current.catch(() => {}).then(operation);
    pending.current = next;
    return next;
  }, []);

  useEffect(() => {
    mounted.current = true;
    let active = true;
    void captureRepository.list().then(records => {
      if (!active) return;
      const restored = records.filter(record =>
        record.blob instanceof Blob && record.blob.size > 0 &&
        !removed.current.has(record.id) && !items.current.some(c => c.id === record.id),
      ).map(record => ({ ...record, url: URL.createObjectURL(record.blob) }));
      items.current = mergeCaptures(items.current, restored, removed.current);
      setCaptures(items.current);
    }).catch(() => {
      if (active) setGalleryError("تعذر استعادة المعرض المحلي. الملفات المصدّرة إلى الجهاز لا تتأثر.");
    });
    return () => {
      active = false;
      mounted.current = false;
      for (const capture of items.current) URL.revokeObjectURL(capture.url);
      items.current = [];
    };
  }, []);

  const addCapture = useCallback((capture: Capture) => {
    if (!mounted.current) { URL.revokeObjectURL(capture.url); return; }
    items.current = mergeCaptures([capture, ...items.current.filter(c => c.id !== capture.id)], [], removed.current);
    setCaptures(items.current);
    void enqueue(() => captureRepository.save(capture)).catch(() => {
      if (mounted.current) setGalleryError("تعذر حفظ لقطة محليًا. صدّرها قبل إغلاق التطبيق.");
    });
  }, [enqueue]);

  const removeCapture = useCallback(async (id: string) => {
    removed.current.add(id);
    try {
      const localFile = items.current.find(c => c.id === id)?.localFile;
      await enqueue(async () => {
        await captureRepository.remove(id);
        // Also handle a file whose metadata write failed before removal.
        if (localFile) await removeRecordingFile(localFile).catch(() => {});
      });
      if (!mounted.current) return false;
      const capture = items.current.find(c => c.id === id);
      if (capture) URL.revokeObjectURL(capture.url);
      items.current = items.current.filter(c => c.id !== id);
      setCaptures(items.current);
      return true;
    } catch {
      removed.current.delete(id);
      if (mounted.current) setGalleryError("تعذر حذف الملف المحلي. أعد المحاولة.");
      return false;
    }
  }, [enqueue]);

  const dismissGalleryError = useCallback(() => setGalleryError(null), []);
  return { captures, addCapture, removeCapture, galleryError, dismissGalleryError };
}
