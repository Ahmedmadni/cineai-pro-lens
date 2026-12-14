// Wave C3 — React binding for the gallery library store + storage estimate.
import { useCallback, useEffect, useState } from "react";
import { GalleryStore, emptyEntry, type GalleryEntry } from "./store";

export function useGalleryLibrary() {
  // Hydrate after mount so server and first client render agree.
  const [entries, setEntries] = useState<Record<string, GalleryEntry>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => GalleryStore.subscribe((s) => setEntries({ ...s })), []);

  const entry = useCallback((id: string) => Object.hasOwn(entries, id) ? entries[id] : emptyEntry(), [entries]);
  const mutate = useCallback((operation: () => void) => {
    try { operation(); setError(null); return true; }
    catch (error) { setError(error instanceof Error ? error.message : "تعذر حفظ تنظيم المعرض"); return false; }
  }, []);

  return {
    entries,
    entry,
    toggleFavorite: (id: string) => mutate(() => GalleryStore.toggleFavorite(id)),
    addTag: (id: string, tag: string) => mutate(() => GalleryStore.addTag(id, tag)),
    removeTag: (id: string, tag: string) => mutate(() => GalleryStore.removeTag(id, tag)),
    setAlbum: (id: string, album: string | null) => mutate(() => GalleryStore.set(id, { album })),
    setMany: (ids: readonly string[], patch: Partial<GalleryEntry>) => mutate(() => GalleryStore.setMany(ids, patch)),
    remove: (id: string) => mutate(() => GalleryStore.remove(id)),
    albums: [...new Set(Object.values(entries).flatMap(entry => entry.album ? [entry.album] : []))].sort(),
    error,
  };
}

export function useStorageEstimate() {
  const [info, setInfo] = useState<{ usage: number; quota: number } | null>(null);
  useEffect(() => {
    let alive = true;
    void navigator.storage?.estimate?.().then((e) => {
      if (alive) setInfo({ usage: e.usage ?? 0, quota: e.quota ?? 0 });
    }).catch(() => { /* estimate is optional, not a writable-space guarantee */ });
    return () => {
      alive = false;
    };
  }, []);
  return info;
}

