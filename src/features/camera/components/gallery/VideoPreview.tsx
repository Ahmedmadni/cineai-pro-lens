import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatPreviewTime, isPreviewRate, PREVIEW_RATES, seekPreviewTime } from "../../engine/gallery/previewPlayback";

type Props = { src: string; interactive?: boolean };

export function VideoPreview({ src, interactive = true }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const rateId = useId();
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [controlError, setControlError] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState<number | null>(null);
  const [rate, setRate] = useState(1);
  const [loop, setLoop] = useState(false);
  const canControl = interactive && loaded && !failed;
  const canSeek = canControl && duration !== null;

  const readClock = (video: HTMLVideoElement) => {
    setTime(Number.isFinite(video.currentTime) ? video.currentTime : 0);
    setDuration(Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null);
  };
  const seek = (delta: number) => {
    const video = videoRef.current;
    if (!video || !canSeek) return;
    const target = seekPreviewTime(video.currentTime, video.duration, delta);
    if (target === null) return;
    try { video.currentTime = target; setControlError(false); readClock(video); }
    catch { setControlError(true); }
  };
  useEffect(() => { if (!interactive) videoRef.current?.pause(); }, [interactive]);
  useEffect(() => {
    const video = videoRef.current;
    const onVisibility = () => { if (document.hidden) video?.pause(); };
    document.addEventListener("visibilitychange", onVisibility); onVisibility();
    return () => { document.removeEventListener("visibilitychange", onVisibility); video?.pause(); };
  }, []);

  return <div className="flex h-full min-h-0 w-full flex-col overflow-hidden text-camera-foreground">
    <div className="relative min-h-0 flex-1">
      <video ref={videoRef} src={src} controls={interactive && !failed} autoPlay playsInline preload="metadata" tabIndex={interactive ? 0 : -1}
        className="h-full w-full object-contain" aria-label="معاينة الفيديو"
        onLoadedMetadata={event => { setLoaded(true); setFailed(false); readClock(event.currentTarget); setRate(event.currentTarget.playbackRate); setLoop(event.currentTarget.loop); }}
        onDurationChange={event => readClock(event.currentTarget)} onTimeUpdate={event => readClock(event.currentTarget)} onSeeked={event => readClock(event.currentTarget)} onEnded={event => readClock(event.currentTarget)}
        onRateChange={event => { const actual = event.currentTarget.playbackRate; if (Number.isFinite(actual) && actual > 0) setRate(actual); }}
        onPlay={event => { if (!interactive || document.hidden) event.currentTarget.pause(); }}
        onError={() => { setFailed(true); setLoaded(false); setDuration(null); }} />
      {failed && <p role="alert" className="pointer-events-none absolute inset-0 grid place-items-center text-xs text-camera-foreground/70">تعذر تشغيل هذا الفيديو.</p>}
    </div>
    <div role="group" aria-label="مراجعة الفيديو" className="flex shrink-0 flex-wrap items-center justify-center gap-2 py-1 text-xs">
      <p aria-label="زمن معاينة الفيديو" className="min-w-24 text-center tabular-nums text-camera-foreground/70" dir="ltr">{formatPreviewTime(time)} / {formatPreviewTime(duration)}</p>
      <Button type="button" variant="camera" disabled={!canSeek} onClick={() => seek(-5)} aria-label="الرجوع خمس ثوانٍ" className="h-9 rounded-xl bg-camera-control px-2">−5 ث</Button>
      <Button type="button" variant="camera" disabled={!canSeek} onClick={() => seek(5)} aria-label="التقدم خمس ثوانٍ" className="h-9 rounded-xl bg-camera-control px-2">+5 ث</Button>
      <label htmlFor={rateId} className="flex min-w-0 items-center gap-1 text-camera-foreground/70">السرعة
        <select id={rateId} aria-label="سرعة المعاينة" value={rate} disabled={!canControl} onChange={event => {
          const video = videoRef.current, requested = Number(event.target.value);
          if (!video || !canControl || !isPreviewRate(requested)) return;
          try { video.playbackRate = requested; setRate(video.playbackRate); setControlError(false); }
          catch { setControlError(true); }
        }} className="h-9 rounded-xl bg-camera-background px-2 text-camera-foreground ring-1 ring-camera-control disabled:opacity-40" dir="ltr">
          {!isPreviewRate(rate) && <option value={rate}>{rate}×</option>}
          {PREVIEW_RATES.map(value => <option key={value} value={value}>{value}×</option>)}
        </select>
      </label>
      <label className="flex items-center gap-1 rounded-xl bg-camera-control px-2 py-2">
        <input type="checkbox" aria-label="تكرار معاينة الفيديو" checked={loop} disabled={!canSeek} onChange={event => {
          const video = videoRef.current;
          if (!video || !canSeek) return;
          try { video.loop = event.target.checked; setLoop(video.loop); setControlError(false); } catch { setControlError(true); }
        }} /> تكرار
      </label>
    </div>
    {controlError && <p role="alert" className="shrink-0 py-1 text-center text-xs text-camera-foreground/70">تعذر تطبيق إعداد التشغيل. حاول مرة أخرى.</p>}
  </div>;
}
