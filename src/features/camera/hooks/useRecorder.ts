import { useCallback, useEffect, useRef, useState } from "react";
import type { Capture, Mode } from "../types";

type Args = {
  streamRef: React.RefObject<MediaStream | null>;
  bitrate: number;
  filterName: string;
  mode: Mode;
  speed?: number; // playback speed metadata
  onCapture: (c: Capture) => void;
};

export function useRecorder({ streamRef, bitrate, filterName, mode, speed = 1, onCapture }: Args) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const argsRef = useRef({ filterName, mode, speed, onCapture });
  argsRef.current = { filterName, mode, speed, onCapture };

  const start = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) return;
    const mimeOptions = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
    const mimeType = mimeOptions.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
    const rec = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: bitrate,
      audioBitsPerSecond: 192_000,
    });
    chunksRef.current = [];
    rec.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
    rec.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mimeType || "video/webm" });
      const { filterName, mode, onCapture } = argsRef.current;
      onCapture({
        id: crypto.randomUUID(), type: "video", url: URL.createObjectURL(blob),
        blob, filter: filterName, mode, createdAt: Date.now(),
      });
    };
    rec.start(1000);
    recorderRef.current = rec;
    setRecording(true); setPaused(false); setElapsed(0);
    timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);
  }, [streamRef, bitrate]);

  const stop = useCallback(() => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false); setPaused(false);
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  const pause = useCallback(() => {
    const r = recorderRef.current;
    if (!r || r.state !== "recording") return;
    r.pause(); setPaused(true);
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  const resume = useCallback(() => {
    const r = recorderRef.current;
    if (!r || r.state !== "paused") return;
    r.resume(); setPaused(false);
    timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);
  }, []);

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  return { recording, paused, elapsed, start, stop, pause, resume };
}
