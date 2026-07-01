import { AnimatePresence, motion } from "framer-motion";
import { Lightbulb, AlertTriangle, X } from "lucide-react";
import type { Suggestion } from "../../hooks/useSceneAssistant";
import { springSoft } from "../../motion/presets";

type Props = {
  suggestion: Suggestion | null;
  onDismiss: () => void;
  onAction?: (s: Suggestion) => void;
};

/**
 * Floating, non-blocking scene assistant toast.
 * Renders top-center in portrait, top-left in landscape via parent positioning.
 */
export function SceneAssistantToast({ suggestion, onDismiss, onAction }: Props) {
  return (
    <AnimatePresence>
      {suggestion && (
        <motion.div
          key={suggestion.id}
          initial={{ y: -20, opacity: 0, scale: 0.95 }}
          animate={{ y: 0, opacity: 1, scale: 1, transition: springSoft }}
          exit={{ y: -12, opacity: 0, transition: { duration: 0.18 } }}
          className="pointer-events-auto mx-auto flex max-w-[min(92vw,26rem)] items-center gap-2 rounded-full glass-chip px-3 py-1.5 shadow-lg"
        >
          {suggestion.severity === "warn" ? (
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
          ) : (
            <Lightbulb className="h-3.5 w-3.5 text-primary" />
          )}
          <span className="flex-1 truncate text-[11px] font-semibold text-white">{suggestion.text}</span>
          {suggestion.action && onAction && (
            <button
              onClick={() => onAction(suggestion)}
              className="rounded-full bg-primary/90 px-2 py-0.5 text-[10px] font-bold text-primary-foreground"
            >
              تطبيق
            </button>
          )}
          <button
            onClick={onDismiss}
            aria-label="إغلاق التنبيه"
            className="rounded-full p-0.5 text-white/70 hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
