import { Image as ImageIcon, SwitchCamera, Square, Pause, Play } from "lucide-react";
import type { Capture, Mode } from "../../types";
import { getMode } from "../../constants/modes";

type Props = {
  mode: Mode;
  orientation: "portrait" | "landscape";
  recording: boolean; paused: boolean; busy: boolean;
  latest?: Capture;
  onShutter: () => void;
  onFlip: () => void;
  onOpenGallery: () => void;
  onPauseToggle: () => void;
};

export function CaptureRow(p: Props) {
  const md = getMode(p.mode);
  const isVideo = md.kind === "video";
  const isLandscape = p.orientation === "landscape";

  const haptic = () => { try { navigator.vibrate?.(12); } catch { /* noop */ } };
  const onShutter = () => { haptic(); p.onShutter(); };

  return (
    <div
      className={
        isLandscape
          ? "z-20 flex flex-col items-center justify-between gap-4 px-3 py-4"
          : "z-20 flex items-center justify-between bg-black px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2"
      }
    >
      <button
        onClick={p.onOpenGallery}
        aria-label="المعرض"
        className="grid h-12 w-12 overflow-hidden place-items-center rounded-2xl border border-white/25 bg-black active:scale-95"
      >
        {p.latest ? (
          p.latest.type === "photo"
            ? <img src={p.latest.url} alt="" className="h-full w-full object-cover" />
            : <video src={p.latest.url} muted className="h-full w-full object-cover" />
        ) : <ImageIcon className="h-5 w-5 text-white/40" />}
      </button>

      <div className={`flex items-center gap-3 ${isLandscape ? "flex-col" : ""}`}>
        {isVideo && p.recording && (
          <button
            onClick={p.onPauseToggle}
            aria-label={p.paused ? "استئناف" : "إيقاف مؤقت"}
            className="grid h-11 w-11 place-items-center rounded-full bg-white/15 backdrop-blur"
          >
            {p.paused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
          </button>
        )}
        <button
          onClick={onShutter}
          disabled={p.busy}
          aria-label="التقاط"
          className="grid h-[84px] w-[84px] place-items-center rounded-full border-[3px] border-white/95 transition active:scale-90 disabled:opacity-50"
        >
          {isVideo ? (
            p.recording
              ? <Square className="h-7 w-7 rounded-sm fill-destructive text-destructive" />
              : <div className="h-[64px] w-[64px] rounded-full bg-destructive transition-transform" />
          ) : (
            <div className={`h-[68px] w-[68px] rounded-full transition-transform ${p.busy ? "bg-primary animate-pulse" : "bg-white"}`} />
          )}
        </button>
      </div>

      <button
        onClick={p.onFlip}
        aria-label="قلب الكاميرا"
        className="grid h-12 w-12 place-items-center rounded-full border border-white/25 bg-white/10 backdrop-blur active:scale-95"
      >
        <SwitchCamera className="h-5 w-5 text-white" />
      </button>
    </div>
  );
}
