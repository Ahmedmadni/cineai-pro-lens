// Wave C2 — React binding over LutStore.
import { useCallback, useEffect, useState } from "react";
import { getLutStore } from "./LutStore";
import type { Lut } from "./types";
import { MAX_LUT_FILE_BYTES } from "./parseCube";

export function useLuts() {
  const store = getLutStore();
  const [luts, setLuts] = useState<Lut[]>(() => store.list());

  const refresh = useCallback(() => setLuts(store.list()), [store]);

  const importFile = useCallback(async (file: File, category?: string) => {
    if (file.size > MAX_LUT_FILE_BYTES) throw new Error("حجم ملف LUT أكبر من الحد المدعوم");
    const text = await file.text();
    const ext = file.name.toLowerCase().endsWith(".3dl") ? "3dl" : "cube";
    const lut = store.import(text, file.name.replace(/\.(cube|3dl)$/i, ""), ext, category);
    refresh();
    return lut;
  }, [store, refresh]);

  const remove = useCallback((id: string) => { store.remove(id); refresh(); }, [store, refresh]);

  useEffect(() => {
    const unsubscribe = store.subscribe(refresh);
    refresh();
    return unsubscribe;
  }, [store, refresh]);

  return { luts, importFile, remove, refresh, get: (id: string | null) => store.get(id) };
}
