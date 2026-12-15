import { isNative } from "@/features/platform/native/capabilities";
import { readBlobAsBase64, writeBlobInChunks } from "@/features/platform/native/mediaChunks";
import type { Capture } from "../../types";
import { originalMediaInput } from "./originalMedia";

export type OriginalShareResult = { status: "requested" | "cancelled" | "unsupported" | "failed"; error?: "EMPTY_MEDIA" | "STAGING_FAILED" | "SHARE_FAILED" };
export type OriginalShareProgress = { phase: "preparing" | "handoff"; completedBytes: number; totalBytes: number };
const cancelled = (error: unknown, native: boolean) => !!error && typeof error === "object" &&
  ((error as { name?: unknown }).name === "AbortError" || (native && (error as { message?: unknown }).message === "Share canceled"));
const checkAbort = (signal?: AbortSignal) => { if (signal?.aborted) throw new DOMException("Aborted", "AbortError"); };

export async function shareOriginalCapture(capture: Capture, signal?: AbortSignal, onProgress?: (progress: OriginalShareProgress) => void): Promise<OriginalShareResult> {
  if (signal?.aborted) return { status: "cancelled" };
  let input;
  try { input = originalMediaInput(capture); } catch { return { status: "failed", error: "EMPTY_MEDIA" }; }
  let completedBytes = 0;
  // UI observers must not interrupt delivery or its partial-file cleanup.
  const report = (phase: OriginalShareProgress["phase"]) => {
    try { onProgress?.({ phase, completedBytes, totalBytes: input.blob.size }); } catch { /* observer only */ }
  };
  if (!isNative()) {
    try {
      if (typeof File === "undefined" || typeof navigator === "undefined" || typeof navigator.share !== "function" || typeof navigator.canShare !== "function") return { status: "unsupported" };
      const file = new File([input.blob], input.fileName, { type: input.mimeType });
      if (!navigator.canShare({ files: [file] })) return { status: "unsupported" };
      report("handoff");
      checkAbort(signal);
      // Invoke before the first await so the click's transient activation remains valid.
      await navigator.share({ files: [file], title: "الملف الأصلي · CineAI" });
      return { status: "requested" };
    } catch (error) { return cancelled(error, false) ? { status: "cancelled" } : { status: "failed", error: "SHARE_FAILED" }; }
  }

  let shareStarted = false, attemptedWrite = false;
  try {
    report("preparing"); checkAbort(signal);
    const path = `cineai-share/${crypto.randomUUID()}/${input.fileName}`;
    const { Share } = await import("@capacitor/share");
    const support = await Share.canShare(); checkAbort(signal);
    if (!support.value) return { status: "unsupported" };
    const { Filesystem, Directory } = await import("@capacitor/filesystem");
    let uri = "";
    try {
      await writeBlobInChunks(input.blob, async (chunk, first) => {
        checkAbort(signal); const data = await readBlobAsBase64(chunk); checkAbort(signal);
        const options = { path, data, directory: Directory.Cache };
        attemptedWrite = true;
        if (first) uri = (await Filesystem.writeFile({ ...options, recursive: true })).uri;
        else await Filesystem.appendFile(options);
        completedBytes += chunk.size; report("preparing");
      });
      checkAbort(signal);
      if (!uri) throw new Error("MISSING_STAGED_URI");
      shareStarted = true;
      report("handoff");
      await Share.share({ title: "الملف الأصلي · CineAI", dialogTitle: "مشاركة الملف الأصلي", files: [uri] });
      return { status: "requested" };
    } catch (error) {
      // A recipient may still be reading once sharing starts. Retain that cache file.
      if (!shareStarted && attemptedWrite) await Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(() => {});
      throw error;
    }
  } catch (error) {
    if (signal?.aborted && !shareStarted) return { status: "cancelled" };
    if (shareStarted && cancelled(error, true)) return { status: "cancelled" };
    return { status: "failed", error: shareStarted ? "SHARE_FAILED" : "STAGING_FAILED" };
  }
}
