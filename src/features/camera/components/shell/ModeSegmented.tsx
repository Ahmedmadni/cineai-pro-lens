import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { Mode } from "../../types";
import { MODES } from "../../constants/modes";
import { useHaptics } from "../../hooks/useHaptics";
import { springSnap } from "../../motion/presets";

const PRIMARY: Mode[] = ["photo", "video", "portrait", "night", "pro"];
const LABEL: Partial<Record<Mode, string>> = {
  photo: "صورة", video: "فيديو", portrait: "بورتريه", night: "ليلي", pro: "احترافي",
};

type Props = {
  mode: Mode;
  orientation: "portrait" | "landscape";
  disabled?: boolean;
  onChange: (m: Mode) => void;
  onOpenAll: () => void;
};

/**
 * Samsung One UI style mode carousel: plain text labels, the active mode is
 * amber with a small dot underneath; neighbours fade. No pill backgrounds.
 */
export function ModeSegmented({ mode, orientation, disabled, onChange, onOpenAll }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const isLandscape = orientation === "landscape";
  const haptic = useHaptics();

  useEffect(() => {
    const el = ref.current?.querySelector<HTMLButtonElement>(`[data-mode="${mode}"]`);
    el?.scrollIntoView({ behavior: "smooth", inline: "center", block: "center" });
  }, [mode]);

  const isPrimary = (PRIMARY as Mode[]).includes(mode);

  const handlePick = (m: Mode) => { if (m !== mode) haptic("select"); onChange(m); };

  return (
    <div
      ref={ref}
      className={
        isLandscape
          ? "z-20 mx-auto flex w-64 items-center gap-4 overflow-x-auto px-3 py-2 [&::-webkit-scrollbar]:hidden"
          : "z-20 mx-auto flex max-w-full items-center justify-center gap-5 overflow-x-auto px-6 py-1.5 [&::-webkit-scrollbar]:hidden"
      }
      style={{ scrollbarWidth: "none" }}
      dir="rtl"
    >
      {PRIMARY.map((m) => {
        const on = mode === m;
        return (
          <motion.button
            key={m}
            data-mode={m}
            disabled={disabled}
            onClick={() => handlePick(m)}
            whileTap={{ scale: 0.93 }}
            transition={springSnap}
            className={`relative flex flex-col items-center whitespace-nowrap pb-1 text-[13px] font-bold tracking-wide transition-colors ${
              on ? "text-amber-300" : "text-white/55 hover:text-white/85"
            }`}
          >
            {LABEL[m]}
            {on && (
              <motion.span
                layoutId="mode-dot"
                className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-amber-300"
                transition={{ type: "spring", stiffness: 480, damping: 32 }}
              />
            )}
          </motion.button>
        );
      })}
      <motion.button
        whileTap={{ scale: 0.93 }} transition={springSnap}
        data-mode={isPrimary ? "" : mode}
        onClick={() => { haptic("tap"); onOpenAll(); }}
        className={`whitespace-nowrap pb-1 text-[13px] font-bold transition-colors ${
          !isPrimary ? "text-amber-300" : "text-white/55 hover:text-white/85"
        }`}
      >
        {!isPrimary ? (MODES.find((x) => x.id === mode)?.label ?? "المزيد") : "المزيد"}
      </motion.button>
    </div>
  );
}
