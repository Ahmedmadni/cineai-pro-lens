import { clearRecovery, listRecovery, matchesRecoveryFile } from "../video/recoveryJournal";
import { readRecordingFile, removeRecordingFile } from "../video/diskRecording";
import type { Capture } from "../../types";

export type StoredCapture = Omit<Capture, "url" | "blob"> & { blob?: Blob; mime?: string; bytes?: number };
const DATABASE = "cineai-captures";
const STORE = "captures";

export function toStoredCapture(capture: Capture): StoredCapture {
  const { url: _url, ...record } = capture;
  if (record.localFile) {
    const { blob, ...metadata } = record;
    return { ...metadata, mime: blob.type, bytes: blob.size };
  }
  return record;
}
export function mergeCaptures(current: Capture[], restored: Capture[], removed: ReadonlySet<string>): Capture[] {
  const byId = new Map<string, Capture>();
  for (const capture of [...restored, ...current]) {
    if (!removed.has(capture.id)) byId.set(capture.id, capture);
  }
  return [...byId.values()].sort((a, b) => b.createdAt - a.createdAt);
}

let opening: Promise<IDBDatabase> | undefined;
function openDatabase(): Promise<IDBDatabase> {
  if (opening) return opening;
  opening = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("LOCAL_STORAGE_UNAVAILABLE")); return; }
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onerror = () => reject(request.error ?? new Error("DATABASE_OPEN_FAILED"));
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); opening = undefined; };
      resolve(db);
    };
  }).catch(error => { opening = undefined; throw error; });
  return opening;
}

async function transact<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = run(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error ?? request.error ?? new Error("DATABASE_TRANSACTION_FAILED"));
    tx.onabort = () => reject(tx.error ?? new Error("DATABASE_TRANSACTION_ABORTED"));
  });
}

export const captureRepository = {
  async list(): Promise<Array<Omit<Capture, "url">>> {
    const records = await transact<StoredCapture[]>("readonly", store => store.getAll());
    const result: Array<Omit<Capture, "url">> = [];
    for (const entry of listRecovery()) {
      const existing = records.find(record => record.id === entry.id || record.localFile === entry.localFile);
      if (existing) {
        if (existing.localFile === entry.localFile && (existing.bytes === undefined || existing.bytes === entry.bytes)) clearRecovery(entry.id);
        continue;
      }
      try {
        const blob = await readRecordingFile(entry.localFile, entry.mime);
        if (!matchesRecoveryFile(entry, blob)) continue;
        const record: StoredCapture = { ...entry, type: "video" };
        await transact("readwrite", store => store.add(record));
        records.push(record);
        clearRecovery(entry.id);
      } catch { /* preserve uncertain files and journals for later inspection */ }
    }
    for (const record of records) {
      const blob = record.localFile ? await readRecordingFile(record.localFile, record.mime || "video/webm").catch(() => undefined) : record.blob;
      if (blob?.size && (record.bytes === undefined || record.bytes === blob.size)) result.push({ ...record, blob });
    }
    return result;
  },
  async save(capture: Capture) {
    const result = await transact("readwrite", store => store.put(toStoredCapture(capture)));
    clearRecovery(capture.id);
    return result;
  },
  async remove(id: string) {
    const record = await transact<StoredCapture | undefined>("readonly", store => store.get(id));
    await transact("readwrite", store => store.delete(id));
    clearRecovery(id);
    if (record?.localFile) await removeRecordingFile(record.localFile).catch(() => {});
  },
};
