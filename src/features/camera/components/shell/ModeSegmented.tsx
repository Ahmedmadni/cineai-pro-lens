import { useEffect, useRef } from "react";
import { MoreHorizontal } from "lucide-react";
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
          ? "z-20 flex flex-col items-center gap-1.5 py-2"
          : "z-20 mx-auto flex max-w-full items-center gap-1.5 overflow-x-auto px-3 py-2 [&::-webkit-scrollbar]:hidden"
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
            className={`relative whitespace-nowrap rounded-full px-4 py-1.5 text-[12px] font-black uppercase tracking-wider ${
              on ? "text-primary-foreground" : "text-white/65 hover:text-white"
            }`}
          >
            {on && (
              <motion.span
                layoutId="mode-pill"
                className="absolute inset-0 rounded-full bg-primary shadow-[0_2px_18px_rgba(212,166,74,0.5)]"
                transition={{ type: "spring", stiffness: 480, damping: 32 }}
              />
            )}
            <span className="relative">{LABEL[m]}</span>
          </motion.button>
        );
      })}
      <motion.button
        whileTap={{ scale: 0.93 }} transition={springSnap}
        data-mode={isPrimary ? "" : mode}
        onClick={() => { haptic("tap"); onOpenAll(); }}
        className={`flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-bold ${
          !isPrimary ? "bg-primary text-primary-foreground" : "glass-chip text-white/80"
        }`}
      >
        <MoreHorizontal className="h-4 w-4" />
        {!isPrimary ? (MODES.find((x) => x.id === mode)?.label ?? "المزيد") : "المزيد"}
      </motion.button>
    </div>
  );
}

