import { openDiskRecording } from "../engine/video/diskRecording";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAppLifecycle } from "@/features/platform/native";
import type { Capture, Mode } from "../types";
import type { RecordingSource } from "../engine/video/filteredStream";
import { RecordingSession, recorderFormats, recordingBudget } from "./recordingSession";

type Args = {
  streamRef: React.RefObject<MediaStream | null>;
  bitrate: number;
  filterName: string;
  mode: Mode;
  speed?: number;
  createSource?: (source: MediaStream, onEnded: () => void) => RecordingSource;
  onCapture: (c: Capture) => void;
};

export function useRecorder({ streamRef, bitrate, mode, onCapture, createSource }: Args) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const sourceRef = useRef<RecordingSource | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mounted = useRef(true);
  const starting = useRef(false);
  const generation = useRef(0);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [recordingMime, setRecordingMime] = useState("");
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const argsRef = useRef({ mode, onCapture, createSource });
  argsRef.current = { mode, onCapture, createSource };

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);
  const runTimer = useCallback(() => {
    clearTimer();
    timerRef.current = setInterval(() => setElapsed(s => s + 1), 1000);
  }, [clearTimer]);
  const reset = useCallback((rec: MediaRecorder) => {
    if (recorderRef.current !== rec) return;
    recorderRef.current = null;
    sourceRef.current?.dispose();
    sourceRef.current = null;
    clearTimer();
    if (mounted.current) { setRecording(false); setPaused(false); }
  }, [clearTimer]);

  const start = useCallback(async () => {
    // Keep the lock until the final dataavailable + stop events complete.
    if (recorderRef.current || starting.current) return;
    setRecordingError(null);
    const original = streamRef.current;
    if (!original || !original.getVideoTracks().some(track => track.readyState === "live")) {
      setRecordingError("الكاميرا غير جاهزة للتسجيل");
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      setRecordingError("تسجيل الفيديو غير متاح في محرك الجهاز الحالي");
      return;
    }
    starting.current = true;
    const request = ++generation.current;
    // Open before recording, so unsupported OPFS can safely fall back to RAM.
    const disk = await openDiskRecording().catch(() => null);
    starting.current = false;
    if (!mounted.current || request !== generation.current || streamRef.current !== original ||
        document.hidden || !original.getVideoTracks().some(t => t.readyState === "live")) {
      await disk?.discard();
      return;
    }
    let prepared: RecordingSource;
    try {
      prepared = argsRef.current.createSource?.(original, () => {
        const rec = recorderRef.current;
        if (rec && rec.state !== "inactive") {
          try { rec.stop(); clearTimer(); } catch { reset(rec); }
        }
      }) ?? { stream: original, filter: "بدون فلتر", dispose() {} };
    } catch (error) {
      void disk?.discard();
      setRecordingError(error instanceof Error ? error.message : "تعذر تجهيز الفيديو المعالج");
      return;
    }
    const stream = prepared.stream;
    const hasAudio = stream.getAudioTracks().some(track => track.readyState === "live");
    const formats = recorderFormats(hasAudio).filter(m => MediaRecorder.isTypeSupported(m));
    const budget = recordingBudget((navigator as Navigator & { deviceMemory?: number }).deviceMemory);
    const session = new RecordingSession({ mode: argsRef.current.mode, createdAt: Date.now(), filter: prepared.filter }, budget);
    // Some devices advertise a format but reject its encoder at construction.
    for (const mimeType of [...formats, ""]) {
      let rec: MediaRecorder | undefined;
      try {
        rec = new MediaRecorder(stream, {
          ...(mimeType ? { mimeType } : {}),
          videoBitsPerSecond: bitrate,
          ...(hasAudio ? { audioBitsPerSecond: 192_000 } : {}),
        });
        const active = rec;
        let limitReached = false;
        active.ondataavailable = e => {
          if ((disk ? disk.append(e.data) : session.append(e.data)) && !limitReached && recorderRef.current === active && active.state !== "inactive") {
            limitReached = true;
            setRecordingError(disk ? "التخزين أبطأ من التسجيل؛ يتم إنهاء المقطع لحمايته." : "تم بلوغ الحد الوقائي للتسجيل المؤقت؛ يتم إنهاء المقطع وحفظه داخل المعرض.");
            try { active.stop(); clearTimer(); }
            catch { reset(active); setRecordingError("تعذر إنهاء التسجيل عند الحد الوقائي"); }
          }
        };
        active.onerror = () => {
          session.discard();
          void disk?.discard();
          if (mounted.current && recorderRef.current === active) setRecordingError("توقف تسجيل الفيديو بسبب خطأ في الترميز");
          try { if (active.state !== "inactive") active.stop(); } catch { /* recorder already failed */ }
          reset(active);
        };
        active.onstop = async () => {
          clearTimer();
          sourceRef.current?.dispose();
          let blob: Blob | null;
          try { blob = disk ? await disk.finish(active.mimeType) : session.finish(active.mimeType); }
          catch { reset(active); if (mounted.current) setRecordingError("تعذر إنهاء كتابة الفيديو على التخزين المحلي"); return; }
          const isCurrent = recorderRef.current === active;
          reset(active);
          if (!mounted.current || !isCurrent) return;
          if (!blob) {
            setRecordingError(current => current ?? "لم ينتج التسجيل ملف فيديو صالحًا");
            return;
          }
          const url = URL.createObjectURL(blob);
          try {
            argsRef.current.onCapture({
              id: crypto.randomUUID(), type: "video", url, blob, ...(disk ? { localFile: disk.name } : {}),
              filter: session.metadata.filter, mode: session.metadata.mode, createdAt: session.metadata.createdAt,
            });
          } catch {
            URL.revokeObjectURL(url);
            setRecordingError("تعذر حفظ التسجيل");
          }
        };
        active.start(1000);
        recorderRef.current = active;
        sourceRef.current = prepared;
        setRecordingMime(active.mimeType || mimeType);
        setRecording(true); setPaused(false); setElapsed(0);
        runTimer();
        return;
      } catch {
        if (rec) { rec.ondataavailable = null; rec.onerror = null; rec.onstop = null; }
      }
    }
    session.discard();
    void disk?.discard();
    prepared.dispose();
    setRecordingError("تعذر بدء تسجيل الفيديو بالإعدادات الحالية");
  }, [streamRef, bitrate, reset, runTimer, clearTimer]);

  const stop = useCallback(() => {
    generation.current++;
    const rec = recorderRef.current;
    if (!rec || rec.state === "inactive") return;
    try { rec.stop(); clearTimer(); }
    catch { reset(rec); setRecordingError("تعذر إنهاء التسجيل"); }
  }, [clearTimer, reset]);
  // Finalize on native background even when the frame scheduler is suspended.
  useAppLifecycle(useCallback(state => { if (state === "background") stop(); }, [stop]));
  const pause = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec || rec.state !== "recording") return;
    try { rec.pause(); setPaused(true); clearTimer(); }
    catch { setRecordingError("تعذر إيقاف التسجيل مؤقتًا"); }
  }, [clearTimer]);
  const resume = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec || rec.state !== "paused") return;
    try { rec.resume(); setPaused(false); runTimer(); }
    catch { setRecordingError("تعذر استئناف التسجيل"); }
  }, [runTimer]);
  const dismissRecordingError = useCallback(() => setRecordingError(null), []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      generation.current++;
      clearTimer();
      const rec = recorderRef.current;
      recorderRef.current = null;
      sourceRef.current?.dispose();
      sourceRef.current = null;
      if (rec && rec.state !== "inactive") {
        try { rec.stop(); } catch { /* stream already ended */ }
      }
    };
  }, [clearTimer]);

  return { recording, paused, elapsed, start, stop, pause, resume, recordingError, dismissRecordingError, recordingMime };
}
