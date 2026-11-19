import { Image as ImageIcon, SwitchCamera, Square, Pause, Play } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import type { Capture, Mode } from "../../types";
import { getMode } from "../../constants/modes";
import { useHaptics } from "../../hooks/useHaptics";
import { springSnap } from "../../motion/presets";

const MotionButton = motion.create(Button);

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
          ? "relative z-20 flex flex-col items-center justify-between gap-5 px-[max(1rem,var(--safe-left))] py-4"
          : "relative z-20 mx-auto grid w-full max-w-[var(--camera-chrome-width)] grid-cols-[1fr_var(--camera-shutter-size)_1fr] items-center justify-items-center gap-4 px-[max(1.5rem,var(--safe-left),var(--safe-right))] pb-[calc(var(--safe-bottom)+1.5rem)] pt-5"
      }
    >
      <MotionButton variant="camera" size="icon"
        whileTap={{ scale: 0.92 }} transition={springSnap}
        onClick={() => { haptic("tap"); p.onOpenGallery(); }}
        aria-label="المعرض"
        className="h-14 w-14 overflow-hidden rounded-lg border border-camera-foreground/25 bg-camera-control p-0 [&_svg]:size-6"
      >
        {p.latest ? (
          p.latest.type === "photo"
            ? <img src={p.latest.url} alt="" className="h-full w-full object-cover" />
            : <video src={p.latest.url} muted className="h-full w-full object-cover" />
        ) : <ImageIcon className="text-camera-foreground/60" />}
      </MotionButton>

      <div className="relative flex items-center justify-center">
        {isVideo && p.recording && (
          <MotionButton variant="camera" size="icon"
            whileTap={{ scale: 0.9 }} transition={springSnap}
            onClick={() => { haptic("tap"); p.onPauseToggle(); }}
            aria-label={p.paused ? "استئناف" : "إيقاف مؤقت"}
            className={`absolute h-12 w-12 rounded-full bg-camera-control p-0 backdrop-blur [&_svg]:size-5 ${isLandscape ? "-top-14" : "left-[calc(100%+0.5rem)]"}`}
          >
            {p.paused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
          </MotionButton>
        )}
        <MotionButton variant="camera" size="icon"
          whileTap={{ scale: 0.9 }}
          animate={p.busy ? { scale: [1, 0.96, 1] } : { scale: 1 }}
          transition={p.busy ? { duration: 0.6, repeat: Infinity } : springSnap}
          onClick={onShutter}
          disabled={p.busy}
          aria-label={isVideo ? (p.recording ? "إيقاف التسجيل" : "بدء التسجيل") : "التقاط"}
          className="relative h-[var(--camera-shutter-size)] w-[var(--camera-shutter-size)] shrink-0 rounded-full border-4 border-camera-foreground p-0 disabled:opacity-50 [&_svg]:size-7"
        >
          {isVideo ? (
            p.recording
              ? <Square className="h-6 w-6 rounded-[4px] fill-destructive text-destructive" />
              : <div className="h-[68px] w-[68px] rounded-full bg-destructive" />
          ) : (
            <div className={`h-[68px] w-[68px] rounded-full ${p.busy ? "bg-primary" : "bg-camera-foreground"}`} />
          )}
        </MotionButton>
      </div>

      <MotionButton variant="camera" size="icon"
        whileTap={{ scale: 0.9, rotate: 180 }} transition={springSnap}
        onClick={() => { haptic("select"); p.onFlip(); }}
        aria-label="قلب الكاميرا"
        className="h-14 w-14 rounded-full bg-camera-control p-0 backdrop-blur [&_svg]:size-6"
      >
        <SwitchCamera />
      </MotionButton>
    </div>
  );
}
