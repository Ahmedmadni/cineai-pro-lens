import { expect, it } from "vitest";
import { validRecoveryEntry, matchesRecoveryFile } from "./recoveryJournal";
const entry = { id: "12345678-1234-1234-1234-123456789012", localFile: "cineai-recording-12345678-1234-1234-1234-123456789012.capture", mime: "video/mp4", bytes: 4, filter: "none", mode: "video" as const, createdAt: 1 };
it("accepts only valid file-backed recording metadata", () => {
  expect(validRecoveryEntry(entry)).toBe(true);
  expect(validRecoveryEntry({ ...entry, localFile: "../private" })).toBe(false);
  expect(validRecoveryEntry({ ...entry, bytes: 0 })).toBe(false);
  expect(validRecoveryEntry({ ...entry, mime: "image/jpeg" })).toBe(false);
});
it("rejects incomplete or mismatched files", () => {
  expect(matchesRecoveryFile(entry, new Blob(["1234"], { type: "video/mp4" }))).toBe(true);
  expect(matchesRecoveryFile(entry, new Blob(["12"], { type: "video/mp4" }))).toBe(false);
  expect(matchesRecoveryFile(entry, new Blob(["1234"], { type: "video/webm" }))).toBe(false);
});
