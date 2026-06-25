import { Image as ImageIcon, SwitchCamera, Square, Pause, Play } from "lucide-react";
import type { Capture, Mode } from "../../types";
import { getMode } from "../../constants/modes";

type Props = {
  mode: Mode;
  recording: boolean;
  paused: boolean;
  busy: boolean;
  latest?: Capture;
  onShutter: () => void;
  onFlip: () => void;
  onOpenGallery: () => void;
  onPauseToggle: () => void;
};

export function BottomBar(p: Props) {
  const md = getMode(p.mode);
  const isVideo = md.kind === "video";

  return (
    <div className="z-20 flex items-center justify-between bg-black px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3">
      <button
        onClick={p.onOpenGallery}
        aria-label="المعرض"
        className="grid h-12 w-12 place-items-center overflow-hidden rounded-xl border border-white/30 bg-black"
      >
        {p.latest ? (
          p.latest.type === "photo" ? (
            <img src={p.latest.url} alt="" className="h-full w-full object-cover" />
          ) : (
            <video src={p.latest.url} className="h-full w-full object-cover" muted />
          )
        ) : (
          <ImageIcon className="h-5 w-5 text-white/40" />
        )}
      </button>

      <div className="flex items-center gap-3">
        {isVideo && p.recording && (
          <button
            onClick={p.onPauseToggle}
            aria-label={p.paused ? "استئناف" : "إيقاف مؤقت"}
            className="grid h-10 w-10 place-items-center rounded-full bg-white/15 backdrop-blur"
          >
            {p.paused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
          </button>
        )}
        <button
          onClick={p.onShutter}
          disabled={p.busy}
          aria-label="التقاط"
          className="grid h-20 w-20 place-items-center rounded-full border-4 border-white transition active:scale-95 disabled:opacity-50"
        >
          {isVideo ? (
            p.recording ? (
              <Square className="h-7 w-7 rounded-sm fill-destructive text-destructive" />
            ) : (
              <div className="h-14 w-14 rounded-full bg-destructive" />
            )
          ) : (
            <div className={`h-16 w-16 rounded-full ${p.busy ? "bg-primary animate-pulse" : "bg-white"}`} />
          )}
        </button>
      </div>

      <button onClick={p.onFlip} aria-label="قلب الكاميرا" className="grid h-12 w-12 place-items-center rounded-full border border-white/30 bg-black/50 backdrop-blur">
        <SwitchCamera className="h-5 w-5" />
      </button>
    </div>
  );
}
