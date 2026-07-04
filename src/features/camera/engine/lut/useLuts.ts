// Wave C2 — React binding over LutStore.
import { useCallback, useEffect, useState } from "react";
import { getLutStore } from "./LutStore";
import type { Lut } from "./types";

export function useLuts() {
  const store = getLutStore();
  const [luts, setLuts] = useState<Lut[]>(() => store.list());

  const refresh = useCallback(() => setLuts(store.list()), [store]);

  const importFile = useCallback(async (file: File, category?: string) => {
    const text = await file.text();
    const ext = file.name.toLowerCase().endsWith(".3dl") ? "3dl" : "cube";
    const lut = store.import(text, file.name.replace(/\.(cube|3dl)$/i, ""), ext, category);
    refresh();
    return lut;
  }, [store, refresh]);

  const remove = useCallback((id: string) => { store.remove(id); refresh(); }, [store, refresh]);

  useEffect(refresh, [refresh]);

  return { luts, importFile, remove, refresh, get: (id: string | null) => store.get(id) };
}
