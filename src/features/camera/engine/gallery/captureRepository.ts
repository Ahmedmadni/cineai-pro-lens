import type { Capture } from "../../types";

export type StoredCapture = Omit<Capture, "url">;
const DATABASE = "cineai-captures";
const STORE = "captures";

export function toStoredCapture(capture: Capture): StoredCapture {
  const { url: _url, ...record } = capture;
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
  list: () => transact<StoredCapture[]>("readonly", store => store.getAll()),
  save: (capture: Capture) => transact("readwrite", store => store.put(toStoredCapture(capture))),
  remove: (id: string) => transact("readwrite", store => store.delete(id)),
};
