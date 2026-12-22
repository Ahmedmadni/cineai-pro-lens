import { Film, Sun, Focus, Video, Sparkles, SlidersHorizontal, Layers, Wand2 } from "lucide-react";
import { motion } from "framer-motion";
import { useHaptics } from "../../hooks/useHaptics";
import { springSnap } from "../../motion/presets";

export type ToolKey = "filters" | "lut" | "light" | "focus" | "video" | "ai" | "pro" | "studio";

const TOOLS: { id: ToolKey; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "filters", label: "فلاتر",   Icon: Film },
  { id: "lut",     label: "LUT",     Icon: Layers },
  { id: "light",   label: "إضاءة",   Icon: Sun },
  { id: "focus",   label: "تركيز",   Icon: Focus },
  { id: "video",   label: "فيديو",   Icon: Video },
  { id: "ai",      label: "AI",      Icon: Sparkles },
  { id: "studio",  label: "استوديو", Icon: Wand2 },
  { id: "pro",     label: "احترافي", Icon: SlidersHorizontal },
];

type Props = {
  orientation: "portrait" | "landscape";
  active: ToolKey | null;
  onOpen: (k: ToolKey) => void;
};

export function ToolDock({ orientation, active, onOpen }: Props) {
  const isLandscape = orientation === "landscape";
  const haptic = useHaptics();
  return (
    <div
      className={
        isLandscape
          ? "z-20 flex flex-col items-center gap-2 px-2 py-3"
          : "z-20 flex items-center justify-start gap-1 overflow-x-auto px-3 pt-3 pb-1.5 sm:justify-around [&::-webkit-scrollbar]:hidden"
      }
      style={isLandscape ? undefined : { scrollbarWidth: "none" }}
    >
      {TOOLS.map(({ id, label, Icon }) => {
        const on = active === id;
        return (
          <motion.button
            key={id}
            whileTap={{ scale: 0.9 }} transition={springSnap}
            onClick={() => { haptic("select"); onOpen(id); }}
            aria-pressed={on}
            className="group flex min-w-[56px] flex-col items-center gap-1 rounded-2xl px-3 py-2"
          >
            <span className={`grid h-10 w-10 place-items-center rounded-2xl transition-colors ${
              on
                ? "bg-primary text-primary-foreground shadow-[0_0_22px_rgba(212,166,74,0.45)]"
                : "glass-chip text-white"
            }`}>
              <Icon className="h-5 w-5" />
            </span>
            <span className={`text-[10px] font-bold transition-colors ${on ? "text-primary" : "text-white/70"}`}>{label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

