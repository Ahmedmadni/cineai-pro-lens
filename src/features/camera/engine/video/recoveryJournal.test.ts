import { describe, expect, it } from "vitest";
import { matchesRecoveryFile, validRecoveryEntry, type RecoveryEntry } from "./recoveryJournal";
const id = "12345678-1234-1234-1234-123456789abc";
const entry: RecoveryEntry = { id, localFile: "cineai-recording-"+id+".capture", mime:"video/webm;codecs=vp8", bytes:3, filter:"none", mode:"video", createdAt:1 };
describe("recording recovery", () => {
  it("accepts only owned filenames, valid capture IDs and known video types", () => {
    expect(validRecoveryEntry(entry)).toBe(true);
    expect(validRecoveryEntry({...entry,localFile:"../video.webm"})).toBe(false);
    expect(validRecoveryEntry({...entry,id:"-".repeat(36)})).toBe(false);
    expect(validRecoveryEntry({...entry,mime:"video/unknown"})).toBe(false);
  });
  it("rejects invalid byte counts and modes", () => {
    expect(validRecoveryEntry({...entry,bytes:0})).toBe(false);
    expect(validRecoveryEntry({...entry,bytes:1.5})).toBe(false);
    expect(validRecoveryEntry({...entry,mode:"unknown"})).toBe(false);
  });
  it("matches complete size and normalized container MIME", () => {
    expect(matchesRecoveryFile(entry,new Blob(["abc"],{type:"video/webm"}))).toBe(true);
    expect(matchesRecoveryFile(entry,new Blob(["ab"],{type:"video/webm"}))).toBe(false);
    expect(matchesRecoveryFile(entry,new Blob(["abc"],{type:"video/mp4"}))).toBe(false);
  });
});
