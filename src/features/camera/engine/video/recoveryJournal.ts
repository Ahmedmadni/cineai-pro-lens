import type { Mode } from "../../types";
import { isRecordingFile } from "./diskRecording";
import { videoFormat } from "./videoFormat";

const PREFIX = "cineai:recording-recovery:";
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const MODES = new Set<string>(["photo","video","pro","portrait","night","panorama","macro","slowmo","timelapse","hyperlapse","longexposure","hdr","burst","dual","beauty","doc","qr","multishot"]);
const active = new Set<string>();
export type RecoveryEntry = {
  id: string; localFile: string; mime: string; bytes: number;
  filter: string; mode: Mode; createdAt: number;
};
export function validRecoveryEntry(value: unknown): value is RecoveryEntry {
  if (!value || typeof value !== "object") return false;
  const e = value as RecoveryEntry;
  return typeof e.id === "string" && UUID.test(e.id) &&
    typeof e.localFile === "string" && isRecordingFile(e.localFile) &&
    typeof e.mime === "string" && videoFormat(e.mime).extension !== "bin" &&
    Number.isSafeInteger(e.bytes) && e.bytes > 0 &&
    typeof e.filter === "string" && typeof e.mode === "string" && MODES.has(e.mode) &&
    Number.isFinite(e.createdAt) && e.createdAt >= 0;
}
export function matchesRecoveryFile(entry: RecoveryEntry, blob: Blob) {
  return validRecoveryEntry(entry) && blob.size === entry.bytes &&
    videoFormat(blob.type).mime === videoFormat(entry.mime).mime;
}
export function holdRecovery(id: string) { active.add(id); }
export function releaseRecovery(id: string) { active.delete(id); }
export function writeRecovery(entry: RecoveryEntry): boolean {
  try {
    if (!validRecoveryEntry(entry)) return false;
    localStorage.setItem(PREFIX + entry.id, JSON.stringify(entry));
    return true;
  } catch { return false; }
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
        if (validRecoveryEntry(entry) && key === PREFIX + entry.id && !active.has(entry.id)) result.push(entry);
      } catch { /* preserve malformed entry, do not delete any file */ }
    }
    return result;
  } catch { return []; }
}
