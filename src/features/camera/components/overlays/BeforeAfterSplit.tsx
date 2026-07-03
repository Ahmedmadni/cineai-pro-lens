// Wave C1 — Draggable before/after split handle.
// The actual visual split is done in the shader (u_split uniform); this
// component just owns the draggable divider UI + position state.
import { motion } from "framer-motion";

type Props = {
  fraction: number;
  onFraction: (v: number) => void;
  onClose: () => void;
};

export function BeforeAfterSplit({ fraction, onFraction, onClose }: Props) {
  return (
    <div className="pointer-events-none absolute inset-0 z-15">
      {/* Labels */}
      <div className="absolute left-3 top-24 rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-bold text-white/85 backdrop-blur">
        قبل
      </div>
      <div className="absolute right-3 top-24 rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold text-primary-foreground">
        بعد
      </div>

      {/* Drag handle */}
      <motion.div
        className="pointer-events-auto absolute inset-y-0 flex items-center justify-center"
        style={{ left: `calc(${fraction * 100}% - 22px)`, width: 44 }}
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0}
        dragMomentum={false}
        onDrag={(_, info) => {
          const w = window.innerWidth || 1;
          const next = Math.min(0.95, Math.max(0.05, fraction + info.delta.x / w));
          onFraction(next);
        }}
      >
        <div className="flex h-16 w-11 flex-col items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_0_18px_rgba(212,166,74,0.55)]">
          <span className="text-lg leading-none">◀</span>
          <span className="text-lg leading-none">▶</span>
        </div>
      </motion.div>

      {/* Close pill */}
      <button
        onClick={onClose}
        className="pointer-events-auto absolute bottom-32 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-4 py-1.5 text-[11px] font-bold text-white backdrop-blur"
      >
        إغلاق المقارنة
      </button>
    </div>
  );
}
