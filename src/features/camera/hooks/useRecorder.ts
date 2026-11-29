import { useCallback, useEffect, useRef, useState } from "react";
import type { Capture, Mode } from "../types";
import { RecordingSession, recorderFormats } from "./recordingSession";

type Args = {
  streamRef: React.RefObject<MediaStream | null>;
  bitrate: number;
  filterName: string;
  mode: Mode;
  speed?: number;
  onCapture: (c: Capture) => void;
};

export function useRecorder({ streamRef, bitrate, mode, onCapture }: Args) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mounted = useRef(true);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const argsRef = useRef({ mode, onCapture });
  argsRef.current = { mode, onCapture };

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
    clearTimer();
    if (mounted.current) { setRecording(false); setPaused(false); }
  }, [clearTimer]);

  const start = useCallback(() => {
    // Keep the lock until the final dataavailable + stop events complete.
    if (recorderRef.current) return;
    setRecordingError(null);
    const stream = streamRef.current;
    if (!stream || !stream.getVideoTracks().some(track => track.readyState === "live")) {
      setRecordingError("الكاميرا غير جاهزة للتسجيل");
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      setRecordingError("تسجيل الفيديو غير متاح في محرك الجهاز الحالي");
      return;
    }
    const hasAudio = stream.getAudioTracks().some(track => track.readyState === "live");
    const formats = recorderFormats(hasAudio).filter(m => MediaRecorder.isTypeSupported(m));
    const session = new RecordingSession({ mode: argsRef.current.mode, createdAt: Date.now() });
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
        active.ondataavailable = e => session.append(e.data);
        active.onerror = () => {
          session.discard();
          if (mounted.current) setRecordingError("توقف تسجيل الفيديو بسبب خطأ في الترميز");
          try { if (active.state !== "inactive") active.stop(); } catch { /* recorder already failed */ }
          reset(active);
        };
        active.onstop = () => {
          const blob = session.finish(active.mimeType);
          reset(active);
          if (!mounted.current) return;
          if (!blob) {
            setRecordingError(current => current ?? "لم ينتج التسجيل ملف فيديو صالحًا");
            return;
          }
          const url = URL.createObjectURL(blob);
          try {
            argsRef.current.onCapture({
              id: crypto.randomUUID(), type: "video", url, blob,
              // This path records the source stream, not the filtered preview.
              filter: "بدون فلتر", mode: session.metadata.mode, createdAt: session.metadata.createdAt,
            });
          } catch {
            URL.revokeObjectURL(url);
            setRecordingError("تعذر حفظ التسجيل");
          }
        };
        active.start(1000);
        recorderRef.current = active;
        setRecording(true); setPaused(false); setElapsed(0);
        runTimer();
        return;
      } catch {
        if (rec) { rec.ondataavailable = null; rec.onerror = null; rec.onstop = null; }
      }
    }
    session.discard();
    setRecordingError("تعذر بدء تسجيل الفيديو بالإعدادات الحالية");
  }, [streamRef, bitrate, reset, runTimer]);

  const stop = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec || rec.state === "inactive") return;
    try { rec.stop(); clearTimer(); }
    catch { reset(rec); setRecordingError("تعذر إنهاء التسجيل"); }
  }, [clearTimer, reset]);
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
      clearTimer();
      const rec = recorderRef.current;
      recorderRef.current = null;
      if (rec && rec.state !== "inactive") {
        try { rec.stop(); } catch { /* stream already ended */ }
      }
    };
  }, [clearTimer]);

  return { recording, paused, elapsed, start, stop, pause, resume, recordingError, dismissRecordingError };
}
