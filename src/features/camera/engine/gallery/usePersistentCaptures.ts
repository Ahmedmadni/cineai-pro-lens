import { useCallback, useEffect, useRef, useState } from "react";
import { removeRecordingFile } from "../video/diskRecording";
import type { Capture } from "../../types";
import { captureRepository, mergeCaptures } from "./captureRepository";
import { restoreGalleryCaptures } from "./restoreCaptures";

export function usePersistentCaptures() {
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const [failedSaveCount, setFailedSaveCount] = useState(0);
  const [retryingSaves, setRetryingSaves] = useState(false);
  const [restoreFailed, setRestoreFailed] = useState(false);
  const [restoringCaptures, setRestoringCaptures] = useState(true);
  const restoreOwner = useRef<symbol | null>(null);
  const failedSaves = useRef(new Map<string, Capture>());
  const retryOwner = useRef<symbol | null>(null);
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
  const updateFailedCount = useCallback(() => {
    if (!mounted.current) return;
    const current = new Map(items.current.map(capture => [capture.id, capture]));
    setFailedSaveCount([...failedSaves.current].filter(([id, capture]) => current.get(id) === capture && !removed.current.has(id)).length);
  }, []);
  const writeCapture = useCallback(async (capture: Capture) => {
    try {
      await captureRepository.save(capture);
      if (mounted.current && items.current.find(item => item.id === capture.id) === capture) {
        failedSaves.current.delete(capture.id); updateFailedCount();
      }
    } catch {
      if (mounted.current && items.current.find(item => item.id === capture.id) === capture) {
        failedSaves.current.set(capture.id, capture); updateFailedCount();
      }
    }
  }, [updateFailedCount]);

  const retryRestoreCaptures = useCallback(async () => {
    if (!mounted.current || restoreOwner.current) return;
    const owner = Symbol(); restoreOwner.current = owner; setRestoringCaptures(true);
    try {
      const records = await captureRepository.list();
      if (!mounted.current || restoreOwner.current !== owner) return;
      items.current = restoreGalleryCaptures(items.current, records, removed.current);
      setCaptures(items.current);
      setRestoreFailed(false);
    } catch {
      if (mounted.current && restoreOwner.current === owner) setRestoreFailed(true);
    } finally {
      if (mounted.current && restoreOwner.current === owner) { restoreOwner.current = null; setRestoringCaptures(false); }
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void retryRestoreCaptures();
    return () => {
      mounted.current = false;
      restoreOwner.current = null;
      retryOwner.current = null;
      failedSaves.current.clear();
      for (const capture of items.current) URL.revokeObjectURL(capture.url);
      items.current = [];
    };
  }, [retryRestoreCaptures]);

  const addCapture = useCallback((capture: Capture) => {
    if (!mounted.current) { URL.revokeObjectURL(capture.url); return; }
    items.current = mergeCaptures([capture, ...items.current.filter(c => c.id !== capture.id)], [], removed.current);
    setCaptures(items.current);
    failedSaves.current.delete(capture.id); updateFailedCount();
    // Original autosaves still finish if the screen unmounts while queued.
    void enqueue(() => writeCapture(capture));
  }, [enqueue, updateFailedCount, writeCapture]);

  const retryFailedSaves = useCallback(async () => {
    if (!mounted.current || retryOwner.current) return;
    const targets = items.current.filter(capture => failedSaves.current.get(capture.id) === capture && !removed.current.has(capture.id));
    if (!targets.length) return;
    const owner = Symbol(); retryOwner.current = owner; setRetryingSaves(true);
    try {
      for (const capture of targets) {
        if (!mounted.current || retryOwner.current !== owner) break;
        await enqueue(async () => {
          // A queued retry must not resurrect deleted media or replace a newer Blob.
          if (mounted.current && !removed.current.has(capture.id) && failedSaves.current.get(capture.id) === capture && items.current.find(item => item.id === capture.id) === capture) await writeCapture(capture);
        });
      }
    } finally {
      if (mounted.current && retryOwner.current === owner) { retryOwner.current = null; setRetryingSaves(false); }
    }
  }, [enqueue, writeCapture]);

  const removeCapture = useCallback(async (id: string) => {
    removed.current.add(id);
    updateFailedCount();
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
      failedSaves.current.delete(id); updateFailedCount();
      setCaptures(items.current);
      return true;
    } catch {
      removed.current.delete(id);
      updateFailedCount();
      if (mounted.current) setGalleryError("تعذر حذف الملف المحلي. أعد المحاولة.");
      return false;
    }
  }, [enqueue, updateFailedCount]);

  const dismissGalleryError = useCallback(() => setGalleryError(null), []);
  return { captures, addCapture, removeCapture, galleryError, dismissGalleryError, failedSaveCount, retryingSaves, retryFailedSaves, restoreFailed, restoringCaptures, retryRestoreCaptures };
}

