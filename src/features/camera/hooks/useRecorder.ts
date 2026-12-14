import { prepareRecordingAudio, normalizeAudioMode, type RecordingAudioMode } from "../engine/video/audio/recordingAudio";
import { ActiveRecordingClock, sourceMetrics, type SourceMetrics } from "../engine/video/recordingMetrics";
import { writeRecovery, holdRecovery, releaseRecovery } from "../engine/video/recoveryJournal";
import { captureRepository } from "../engine/gallery/captureRepository";
import { openDiskRecording, WRITE_BACKLOG_ERROR, WRITE_TIMEOUT_ERROR, FINALIZE_TIMEOUT_ERROR } from "../engine/video/diskRecording";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAppLifecycle, type AppLifecycleState } from "@/features/platform/native";
import type { Capture, Mode } from "../types";
import type { RecordingSource } from "../engine/video/filteredStream";
import { RecordingSession, recorderFormats, recordingBudget } from "./recordingSession";

type Args = {
  streamRef: React.RefObject<MediaStream | null>;
  bitrate: number;
  audioMode?: RecordingAudioMode;
  filterName: string;
  mode: Mode;
  speed?: number;
  createSource?: (source: MediaStream, onEnded: () => void) => RecordingSource;
  onCapture: (c: Capture) => void;
};

function storageErrorMessage(error: unknown, fallback: string) {
  const code = error instanceof Error ? error.message : "";
  if (code === WRITE_BACKLOG_ERROR) return "تجاوز تراكم بيانات الفيديو الحد الآمن؛ لم يتم حفظ تسجيل ناقص.";
  if (code === WRITE_TIMEOUT_ERROR) return "توقفت استجابة التخزين أثناء الكتابة؛ لم يتم اعتماد التسجيل.";
  if (code === FINALIZE_TIMEOUT_ERROR) return "انتهت مهلة إنهاء حفظ الفيديو؛ تحقق من إمكانية استعادته لاحقًا.";
  return fallback;
}

export function useRecorder({ streamRef, bitrate, mode, onCapture, createSource, audioMode = "raw" }: Args) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const sourceRef = useRef<RecordingSource | null>(null);
  const discardRef = useRef<(() => void) | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mounted = useRef(true);
  const starting = useRef(false);
  const generation = useRef(0);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [recordingMime, setRecordingMime] = useState("");
  const [metrics, setMetrics] = useState<SourceMetrics | null>(null);
  const clock = useRef(new ActiveRecordingClock());
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const argsRef = useRef({ mode, onCapture, createSource, audioMode });
  argsRef.current = { mode, onCapture, createSource, audioMode };

  const clearTimer = useCallback(() => {
    clock.current.pause(performance.now());
    if (timerRef.current !== null) clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);
  const runTimer = useCallback(() => {
    clearTimer();
    clock.current.start(performance.now());
    timerRef.current = setInterval(() => setElapsed(clock.current.seconds(performance.now())), 250);
  }, [clearTimer]);
  const reset = useCallback((rec: MediaRecorder) => {
    if (recorderRef.current !== rec) return;
    recorderRef.current = null;
    discardRef.current = null;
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
    const requestedAudio = normalizeAudioMode(argsRef.current.audioMode);
    // Open before recording, so unsupported OPFS can safely fall back to RAM.
    let owner: MediaRecorder | null = null;
    const disk = await openDiskRecording(error => {
      if (!owner || recorderRef.current !== owner) return;
      if (mounted.current) setRecordingError(storageErrorMessage(error, "تعذرت كتابة الفيديو على التخزين المحلي"));
      try { if (owner.state !== "inactive") owner.stop(); clearTimer(); }
      catch { discardRef.current?.(); reset(owner); }
    }).catch(() => null);
    if (!mounted.current || request !== generation.current || streamRef.current !== original ||
        document.hidden || !original.getVideoTracks().some(t => t.readyState === "live")) {
      starting.current = false;
      await disk?.discard();
      return;
    }
    let prepared: RecordingSource;
    let audio: Awaited<ReturnType<typeof prepareRecordingAudio>> | undefined;
    try {
      prepared = argsRef.current.createSource?.(original, () => {
        const rec = owner;
        if (rec && recorderRef.current === rec && rec.state !== "inactive") {
          try { rec.stop(); clearTimer(); } catch { discardRef.current?.(); reset(rec); }
        }
      }) ?? { stream: original, filter: "بدون فلتر", dispose() {} };
    } catch (error) {
      starting.current = false;
      void disk?.discard();
      if (mounted.current) setRecordingError(error instanceof Error ? error.message : "تعذر تجهيز الفيديو المعالج");
      return;
    }
    try {
      audio = await prepareRecordingAudio(prepared.stream, requestedAudio);
    } catch (error) {
      prepared.dispose(); starting.current = false; void disk?.discard();
      if (mounted.current) setRecordingError(error instanceof Error ? error.message : "تعذر تجهيز الصوت");
      return;
    }
    starting.current = false;
    if (!mounted.current || request !== generation.current || document.hidden || streamRef.current !== original || !original.getVideoTracks().some(t => t.readyState === "live") || prepared.isActive?.() === false) {
      audio.dispose(); prepared.dispose(); void disk?.discard();
      if (mounted.current && request === generation.current && !document.hidden) setRecordingError("توقف مصدر الفيديو أثناء تجهيز التسجيل");
      return;
    }
    const stream = audio.stream;
    const watchedTracks = [...new Set([...original.getTracks(), ...stream.getTracks()])].filter(track => track.readyState === "live");
    const hasAudio = watchedTracks.some(track => track.kind === "audio");
    const stopOnTrackLoss = () => {
      const rec = owner;
      if (!rec || recorderRef.current !== rec || rec.state === "inactive") return;
      if (mounted.current) setRecordingError("انقطع مصدر الصوت أو الصورة؛ جارٍ إنهاء التسجيل لحفظ الجزء المكتمل");
      try { rec.stop(); clearTimer(); } catch { discardRef.current?.(); reset(rec); }
    };
    const audioContext = "context" in audio ? audio.context : undefined;
    const onAudioState = () => { if (audioContext?.state !== "running") stopOnTrackLoss(); };
    const originalDispose = prepared.dispose.bind(prepared);
    let disposed = false;
    prepared.dispose = () => {
      if (disposed) return;
      disposed = true;
      watchedTracks.forEach(track => track.removeEventListener("ended", stopOnTrackLoss));
      audioContext?.removeEventListener("statechange", onAudioState);
      audio?.dispose();
      originalDispose();
    };
    const formats = recorderFormats(hasAudio).filter(m => MediaRecorder.isTypeSupported(m));
    const budget = recordingBudget((navigator as Navigator & { deviceMemory?: number }).deviceMemory);
    const session = new RecordingSession({ mode: argsRef.current.mode, createdAt: Date.now(), filter: prepared.filter + (audio.mode === "raw" ? "" : ` · Audio ${audio.mode}`) }, budget);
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
        let failed = false;
        const discard = () => { failed = true; session.discard(); void disk?.discard(); };
        active.ondataavailable = e => {
          if (failed) return;
          if ((disk ? disk.append(e.data) : session.append(e.data)) && !limitReached && recorderRef.current === active && active.state !== "inactive") {
            limitReached = true;
            setRecordingError(disk ? "التخزين أبطأ من التسجيل؛ يتم إنهاء المقطع لحمايته." : "تم بلوغ الحد الوقائي للتسجيل المؤقت؛ يتم إنهاء المقطع وحفظه داخل المعرض.");
            try { active.stop(); clearTimer(); }
            catch { discard(); reset(active); setRecordingError("تعذر إنهاء التسجيل عند الحد الوقائي"); }
          }
        };
        active.onerror = () => {
          discard();
          if (mounted.current && recorderRef.current === active) setRecordingError("توقف تسجيل الفيديو بسبب خطأ في الترميز");
          try { if (active.state !== "inactive") active.stop(); } catch { /* recorder already failed */ }
          reset(active);
        };
        active.onstop = async () => {
          if (failed) return;
          // Only the owner may affect the live UI or dispose its source.
          if (recorderRef.current === active) clearTimer();
          prepared.dispose();
          const id = crypto.randomUUID();
          let journaled = false;
          let blob: Blob | null;
          if (disk) holdRecovery(id);
          try {
            blob = disk ? await disk.finish(active.mimeType, (bytes, mime) => {
              journaled = writeRecovery({ id, localFile: disk.name, bytes, mime, ...session.metadata });
            }) : session.finish(active.mimeType);
          }
          catch (error) {
            releaseRecovery(id);
            const current = recorderRef.current === active;
            reset(active);
            if (mounted.current && current) setRecordingError(storageErrorMessage(error, "تعذر إنهاء كتابة الفيديو على التخزين المحلي"));
            return;
          }
          const current = recorderRef.current === active;
          if (!blob) {
            releaseRecovery(id);
            reset(active);
            if (mounted.current && current) setRecordingError(previous => previous ?? "لم ينتج التسجيل ملف فيديو صالحًا");
            return;
          }
          const capture: Capture = {
            id, type: "video", url: "", blob, ...(disk ? { localFile: disk.name } : {}),
            filter: session.metadata.filter, mode: session.metadata.mode, createdAt: session.metadata.createdAt,
          };
          // Persist before notifying React; normal route teardown must not orphan a finished recording.
          let persisted = true;
          try { await captureRepository.save(capture); }
          catch { persisted = false; }
          finally { releaseRecovery(id); }
          const show = mounted.current && recorderRef.current === active;
          reset(active);
          if (!show) return;
          const url = URL.createObjectURL(blob);
          try {
            argsRef.current.onCapture({ ...capture, url });
            if (!persisted) setRecordingError(journaled ? "تم حفظ ملف الفيديو وسجل استعادته؛ تعذر تحديث المعرض. صدّر المقطع احتياطيًا." : "تعذر تسجيل بيانات الفيديو محليًا؛ صدّر المقطع قبل مغادرة التطبيق.");
          } catch {
            URL.revokeObjectURL(url);
            setRecordingError("تعذر عرض التسجيل");
          }
        };
        const observed = sourceMetrics(stream.getVideoTracks()[0]?.getSettings() ?? {}, active.videoBitsPerSecond, hasAudio);
        active.start(1000);
        clock.current = new ActiveRecordingClock();
        setMetrics(observed);
        recorderRef.current = active;
        owner = active;
        discardRef.current = discard;
        sourceRef.current = prepared;
        watchedTracks.forEach(track => track.addEventListener("ended", stopOnTrackLoss));
        audioContext?.addEventListener("statechange", onAudioState);
        setRecordingMime(active.mimeType || mimeType);
        setRecording(true); setPaused(false); setElapsed(0);
        runTimer();
        if (watchedTracks.some(track => track.readyState !== "live") || (audioContext && audioContext.state !== "running")) stopOnTrackLoss();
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
    catch { discardRef.current?.(); reset(rec); setRecordingError("تعذر إنهاء التسجيل"); }
  }, [clearTimer, reset]);
  // Finalize on native background even when the frame scheduler is suspended.
  useAppLifecycle(useCallback((state: AppLifecycleState) => { if (state === "background") stop(); }, [stop]));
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
      const discard = discardRef.current;
      recorderRef.current = null;
      discardRef.current = null;
      if (rec && rec.state !== "inactive") {
        try { rec.stop(); } catch { discard?.(); }
      }
      sourceRef.current?.dispose();
      sourceRef.current = null;
    };
  }, [clearTimer]);

  return { recording, paused, elapsed, start, stop, pause, resume, recordingError, dismissRecordingError, recordingMime, metrics };
}

