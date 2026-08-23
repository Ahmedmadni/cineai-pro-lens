// Wave C3 — React binding for the gallery library store + storage estimate.
import { useCallback, useEffect, useState } from "react";
import { GalleryStore, emptyEntry, type GalleryEntry } from "./store";

export function useGalleryLibrary() {
  const [entries, setEntries] = useState<Record<string, GalleryEntry>>(() => GalleryStore.all());

  useEffect(() => GalleryStore.subscribe((s) => setEntries({ ...s })), []);

  const entry = useCallback((id: string) => entries[id] ?? emptyEntry(), [entries]);

  return {
    entries,
    entry,
    toggleFavorite: (id: string) => GalleryStore.toggleFavorite(id),
    addTag: (id: string, tag: string) => GalleryStore.addTag(id, tag),
    removeTag: (id: string, tag: string) => GalleryStore.removeTag(id, tag),
    setAlbum: (id: string, album: string | null) => GalleryStore.set(id, { album }),
    remove: (id: string) => GalleryStore.remove(id),
    albums: GalleryStore.albums(),
  };
}

export function useStorageEstimate() {
  const [info, setInfo] = useState<{ usage: number; quota: number } | null>(null);
  useEffect(() => {
    let alive = true;
    void navigator.storage?.estimate?.().then((e) => {
      if (alive) setInfo({ usage: e.usage ?? 0, quota: e.quota ?? 0 });
    });
    return () => {
      alive = false;
    };
  }, []);
  return info;
}
