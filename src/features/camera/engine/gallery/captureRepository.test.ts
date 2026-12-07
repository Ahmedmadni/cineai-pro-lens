import { describe, expect, it, vi } from "vitest";
import { mergeCaptures, toStoredCapture, reconcileRecovery, type StoredCapture } from "./captureRepository";
import type { RecoveryEntry } from "../video/recoveryJournal";
import type { Capture } from "../../types";

const capture = (id: string, createdAt: number, url = "blob:" + id): Capture =>
  ({ id, createdAt, url, blob: new Blob([id]), type: "photo", filter: "none", mode: "photo" });

describe("local gallery records", () => {
  it("stores media and metadata but not ephemeral object URLs", () => {
    const c = capture("one", 100);
    const stored = toStoredCapture(c);
    expect(stored).not.toHaveProperty("url");
    expect(stored.blob).toBe(c.blob);
    expect(stored.createdAt).toBe(100);
  });
  it("retains new captures made during restore and avoids duplicate ids", () => {
    const newer = capture("one", 200, "blob:current");
    const result = mergeCaptures([newer], [capture("one", 100), capture("two", 50)], new Set());
    expect(result.map(c => c.id)).toEqual(["one", "two"]);
    expect(result[0]).toBe(newer);
  });
  it("does not resurrect a capture deleted while restore was pending", () => {
    expect(mergeCaptures([], [capture("one", 100)], new Set(["one"]))).toEqual([]);
  });
});

const recovery = (suffix = "abc"): RecoveryEntry => ({
  id: "12345678-1234-1234-1234-123456789" + suffix,
  localFile: "cineai-recording-12345678-1234-1234-1234-123456789" + suffix + ".capture",
  mime: "video/webm", bytes: 3, filter: "none", mode: "video", createdAt: 1,
});
const storedRecovery = (entry: RecoveryEntry): StoredCapture => ({ ...entry, type: "video" });
function recoveryIO() {
  return {
    read: vi.fn(async (_name: string, _mime: string) => new Blob(["abc"], { type: "video/webm" })),
    insert: vi.fn(async (_record: StoredCapture) => {}),
    clear: vi.fn((_id: string) => {}),
  };
}
describe("recovery reconciliation", () => {
  it("clears an existing matching journal only after reading a complete file", async () => {
    const entry = recovery();
    const records = [storedRecovery(entry)];
    const io = recoveryIO();
    io.read.mockResolvedValueOnce(new Blob(["ab"], { type: entry.mime }));
    await reconcileRecovery(records, [entry], io);
    expect(io.clear).not.toHaveBeenCalled();
    await reconcileRecovery(records, [entry], io);
    expect(io.clear).toHaveBeenCalledExactlyOnceWith(entry.id);
    expect(io.insert).not.toHaveBeenCalled();
  });
  it("retains collisions and unverifiable metadata without overwriting", async () => {
    const entry = recovery();
    const same = storedRecovery(entry);
    for (const records of [
      [{ ...same, id: recovery("def").id }],
      [{ ...same, localFile: recovery("def").localFile }],
      [{ ...same, bytes: undefined }],
      [{ ...same, mime: "video/mp4" }],
      [{ ...same, type: "photo" as const }],
      [same, { ...same, id: recovery("def").id }],
    ]) {
      const io = recoveryIO();
      await reconcileRecovery(records, [entry], io);
      expect(io.read).not.toHaveBeenCalled();
      expect(io.insert).not.toHaveBeenCalled();
      expect(io.clear).not.toHaveBeenCalled();
    }
  });
  it("keeps a failed insertion journal and restores it on retry without duplicating", async () => {
    const entry = recovery();
    const records: StoredCapture[] = [];
    const io = recoveryIO();
    io.insert.mockRejectedValueOnce(new Error("transaction failed"));
    await reconcileRecovery(records, [entry], io);
    expect(records).toHaveLength(0);
    expect(io.clear).not.toHaveBeenCalled();
    await reconcileRecovery(records, [entry, entry], io);
    expect(records).toEqual([storedRecovery(entry)]);
    expect(io.insert).toHaveBeenCalledTimes(2);
    expect(io.clear).toHaveBeenCalledWith(entry.id);
  });
  it("continues after an unreadable file without losing its journal", async () => {
    const first = recovery();
    const second = recovery("def");
    const records: StoredCapture[] = [];
    const io = recoveryIO();
    io.read.mockRejectedValueOnce(new Error("storage timeout"));
    await reconcileRecovery(records, [first, second], io);
    expect(records).toEqual([storedRecovery(second)]);
    expect(io.clear).toHaveBeenCalledExactlyOnceWith(second.id);
  });
});
