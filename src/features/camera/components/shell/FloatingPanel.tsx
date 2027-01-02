import { useEffect } from "react";
import { X } from "lucide-react";
import { AnimatePresence, motion, useMotionValue, useTransform } from "framer-motion";
import { bottomSheet, scrim, sideDrawer, springPanel } from "../../motion/presets";
import { useHaptics } from "../../hooks/useHaptics";

type Props = {
  title: string;
  icon?: React.ReactNode;
  orientation: "portrait" | "landscape";
  onClose: () => void;
  children: React.ReactNode;
};

/**
 * Premium glass floating panel with gesture-driven dismissal.
 * - Portrait: bottom sheet, drag down to dismiss with velocity threshold.
 * - Landscape: right-edge drawer, drag right to dismiss.
 * - Spring-based motion (framer-motion) tuned to match iOS sheets.
 */
export function FloatingPanel({ title, icon, orientation, onClose, children }: Props) {
  const isLandscape = orientation === "landscape";
  const haptic = useHaptics();

  // Drag axis differs by orientation.
  const y = useMotionValue(0);
  const x = useMotionValue(0);
  const scrimOpacity = useTransform(
    isLandscape ? x : y,
    [0, 320],
    [1, 0.2],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleClose = () => { haptic("tap"); onClose(); };

  return (
    <AnimatePresence>
      <motion.div
        key="panel-root"
        className="fixed inset-0 z-50"
        initial="hidden" animate="visible" exit="exit"
        dir="rtl"
      >
        {/* Scrim */}
        <motion.div
          className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          style={{ opacity: scrimOpacity }}
          variants={scrim}
          onClick={handleClose}
        />

        {/* Sheet */}
        <motion.div
          className={
            isLandscape
              ? "glass-panel absolute inset-y-0 right-0 w-[min(440px,82vw)] rounded-l-3xl"
              : "glass-panel absolute inset-x-0 bottom-0 max-h-[82vh] rounded-t-3xl"
          }
          style={isLandscape ? { x } : { y }}
          variants={isLandscape ? sideDrawer : bottomSheet}
          drag={isLandscape ? "x" : "y"}
          dragConstraints={isLandscape ? { left: 0, right: 0 } : { top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.35, left: 0, right: 0.35 }}
          dragMomentum={false}
          onDragEnd={(_, info) => {
            const axis = isLandscape ? info.offset.x : info.offset.y;
            const v = isLandscape ? info.velocity.x : info.velocity.y;
            if (axis > 140 || v > 700) handleClose();
          }}
          transition={springPanel}
        >
          {/* Drag handle / accent */}
          {!isLandscape ? (
            <div className="flex justify-center pt-2.5 pb-1" aria-hidden>
              <span className="h-1.5 w-12 rounded-full bg-white/30" />
            </div>
          ) : (
            <div className="absolute right-2 top-1/2 -translate-y-1/2" aria-hidden>
              <span className="block h-12 w-1.5 rounded-full bg-white/25" />
            </div>
          )}

          <div className="flex items-center justify-between px-5 pt-3 pb-2">
            <div className="flex items-center gap-2.5 text-white">
              {icon && (
                <span className="grid h-8 w-8 place-items-center rounded-2xl bg-primary/15 text-primary ring-1 ring-primary/30">
                  {icon}
                </span>
              )}
              <h2 className="text-base font-bold tracking-tight">{title}</h2>
            </div>
            <button
              onClick={handleClose}
              aria-label="إغلاق"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/15 active:scale-90"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-[calc(82vh-72px)] overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2 text-white">
            {children}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export function PanelSection({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="mb-5">
      {title && <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-white/55">{title}</h3>}
      {children}
    </section>
  );
}

export function PanelChip({
  active, onClick, children,
}: { active?: boolean; onClick: () => void; children: React.ReactNode }) {
  const haptic = useHaptics();
  return (
    <motion.button
      onClick={() => { haptic("select"); onClick(); }}
      whileTap={{ scale: 0.92 }}
      transition={{ type: "spring", stiffness: 520, damping: 30 }}
      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
        active
          ? "border-primary bg-primary text-primary-foreground shadow-[0_0_18px_rgba(212,166,74,0.4)]"
          : "border-white/12 bg-white/[0.06] text-white/85 hover:bg-white/10"
      }`}
    >
      {children}
    </motion.button>
  );
}

export function PanelRow({
  label, value, onChange, min, max, step, format,
}: {
  label: string; value: number; onChange: (v: number) => void;
  min: number; max: number; step: number; format?: (v: number) => string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-3">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="text-white/80">{label}</span>
        <span dir="ltr" className="font-bold tabular-nums text-primary">{format ? format(value) : value}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary"
      />
    </div>
  );
}

export function PanelToggle({
  label, value, onChange, icon,
}: { label: string; value: boolean; onChange: (v: boolean) => void; icon?: React.ReactNode }) {
  const haptic = useHaptics();
  return (
    <motion.button
      onClick={() => { haptic("tap"); onChange(!value); }}
      whileTap={{ scale: 0.985 }}
      className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-3"
    >
      <span className="flex items-center gap-2 text-sm text-white/90">
        {icon && <span className="text-primary">{icon}</span>}
        {label}
      </span>
      <span className={`relative h-6 w-11 rounded-full transition-colors ${value ? "bg-primary" : "bg-white/20"}`}>
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
          className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow"
          style={{ right: value ? 2 : 22 }}
        />
      </span>
    </motion.button>
  );
}
