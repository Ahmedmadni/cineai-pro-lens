import { useCallback, useEffect, useRef, useState } from "react";
import { readGalleryStorageEstimate, type GalleryStorageEstimate } from "./galleryStorage";

export function useGalleryStorage() {
  const [estimate, setEstimate] = useState<GalleryStorageEstimate | null>(null);
  const [loading, setLoading] = useState(true);
  const owner = useRef<symbol | null>(null);
  const refresh = useCallback(async () => {
    if (owner.current) return;
    const token = Symbol(); owner.current = token; setLoading(true);
    const result = await readGalleryStorageEstimate();
    if (owner.current === token) { setEstimate(result); setLoading(false); owner.current = null; }
  }, []);
  useEffect(() => {
    void refresh();
    return () => { owner.current = null; };
  }, [refresh]);
  return { estimate, loading, refresh };
}
