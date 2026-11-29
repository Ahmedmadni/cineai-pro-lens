import type { Mode } from "../../types";
import { isRecordingFile } from "./diskRecording";

const PREFIX = "cineai:recording-recovery:";
export type RecoveryEntry = {
  id: string; localFile: string; mime: string; bytes: number;
  filter: string; mode: Mode; createdAt: number;
};

export function validRecoveryEntry(value: unknown): value is RecoveryEntry {
  if (!value || typeof value !== "object") return false;
  const e = value as RecoveryEntry;
  return typeof e.id === "string" && /^[a-f0-9-]{36}$/.test(e.id) &&
    typeof e.localFile === "string" && isRecordingFile(e.localFile) &&
    typeof e.mime === "string" && e.mime.startsWith("video/") &&
    Number.isSafeInteger(e.bytes) && e.bytes > 0 &&
    typeof e.filter === "string" && typeof e.mode === "string" &&
    Number.isFinite(e.createdAt);
}
export function matchesRecoveryFile(entry: RecoveryEntry, blob: Blob) {
  return blob.size === entry.bytes && blob.type === entry.mime.toLowerCase();
}
export function writeRecovery(entry: RecoveryEntry) {
  try { if (validRecoveryEntry(entry)) localStorage.setItem(PREFIX + entry.id, JSON.stringify(entry)); }
  catch { /* recording can still finish if journaling is unavailable */ }
}
export function clearRecovery(id: string) {
  try { localStorage.removeItem(PREFIX + id); } catch { /* storage unavailable */ }
}
export function listRecovery(): RecoveryEntry[] {
  try {
    const result: RecoveryEntry[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      try {
        const entry: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
        if (validRecoveryEntry(entry) && key === PREFIX + entry.id) result.push(entry);
      } catch { /* ignore malformed journal entries */ }
    }
    return result;
  } catch { return []; }
}
