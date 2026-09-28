import { Image as ImageIcon, SwitchCamera, Square, Pause, Play } from "lucide-react";
import { motion } from "framer-motion";
import type { Capture, Mode } from "../../types";
import { getMode } from "../../constants/modes";
import { useHaptics } from "../../hooks/useHaptics";
import { springSnap } from "../../motion/presets";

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

/**
 * Samsung-style capture row: rounded-square gallery thumbnail, big white-ring
 * shutter, plain circular flip button — all on the black bottom area.
 */
export function CaptureRow(p: Props) {
  const md = getMode(p.mode);
  const isVideo = md.kind === "video";
  const isLandscape = p.orientation === "landscape";
  const haptic = useHaptics();

  const onShutter = () => {
    haptic(isVideo ? (p.recording ? "recStop" : "recStart") : "capture");
    p.onShutter();
  };

  return (
    <div
      className={
        isLandscape
          ? "z-20 flex flex-col items-center justify-between gap-4 px-3 py-4"
          : "z-20 flex items-center justify-between px-8 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1"
      }
    >
      <motion.button
        whileTap={{ scale: 0.92 }} transition={springSnap}
        onClick={() => { haptic("tap"); p.onOpenGallery(); }}
        aria-label="المعرض"
        className="grid h-11 w-11 place-items-center overflow-hidden rounded-xl border border-white/25 bg-white/5"
      >
        {p.latest ? (
          p.latest.type === "photo"
            ? <img src={p.latest.url} alt="" className="h-full w-full object-cover" />
            : <video src={p.latest.url} muted className="h-full w-full object-cover" />
        ) : <ImageIcon className="h-5 w-5 text-white/50" />}
      </motion.button>

      <div className={`flex items-center gap-3 ${isLandscape ? "flex-col" : ""}`}>
        {isVideo && p.recording && (
          <motion.button
            whileTap={{ scale: 0.9 }} transition={springSnap}
            onClick={() => { haptic("tap"); p.onPauseToggle(); }}
            aria-label={p.paused ? "استئناف" : "إيقاف مؤقت"}
            className="grid h-11 w-11 place-items-center rounded-full bg-white/15 backdrop-blur"
          >
            {p.paused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
          </motion.button>
        )}
        <motion.button
          whileTap={{ scale: 0.9 }}
          animate={p.busy ? { scale: [1, 0.96, 1] } : { scale: 1 }}
          transition={p.busy ? { duration: 0.6, repeat: Infinity } : springSnap}
          onClick={onShutter}
          disabled={p.busy}
          aria-label="التقاط"
          className="relative grid h-[76px] w-[76px] place-items-center rounded-full border-4 border-white disabled:opacity-50"
        >
          {isVideo ? (
            p.recording
              ? <Square className="h-6 w-6 rounded-[4px] fill-destructive text-destructive" />
              : <div className="h-[58px] w-[58px] rounded-full bg-destructive" />
          ) : (
            <div className={`h-[58px] w-[58px] rounded-full ${p.busy ? "bg-amber-300" : "bg-white"}`} />
          )}
        </motion.button>
      </div>

      <motion.button
        whileTap={{ scale: 0.9, rotate: 180 }} transition={springSnap}
        onClick={() => { haptic("select"); p.onFlip(); }}
        aria-label="قلب الكاميرا"
        className="grid h-11 w-11 place-items-center rounded-full bg-white/15 backdrop-blur"
      >
        <SwitchCamera className="h-5 w-5 text-white" />
      </motion.button>
    </div>
  );
}
