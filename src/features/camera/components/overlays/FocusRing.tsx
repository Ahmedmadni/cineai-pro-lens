import { AnimatePresence, motion } from "framer-motion";
import { focusRing } from "../../motion/presets";

type Props = { pulse: { x: number; y: number; t: number } | null };

/**
 * Premium tap-to-focus indicator.
 * Golden square with breathing pulse + success fade.
 */
export function FocusRing({ pulse }: Props) {
  return (
    <AnimatePresence>
      {pulse && (
        <motion.div
          key={pulse.t}
          className="pointer-events-none absolute z-10"
          style={{ left: pulse.x, top: pulse.y, translateX: "-50%", translateY: "-50%" }}
          initial="initial" animate={["in", "pulse"]} exit="out"
          variants={focusRing}
        >
          <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden>
            <defs>
              <linearGradient id="fr-stroke" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="oklch(0.88 0.16 78)" />
                <stop offset="100%" stopColor="oklch(0.7 0.13 78)" />
              </linearGradient>
            </defs>
            <rect x="6" y="6" width="72" height="72" rx="10" ry="10"
              fill="none" stroke="url(#fr-stroke)" strokeWidth="2" />
            {/* corner ticks */}
            {[[6, 6], [78, 6], [6, 78], [78, 78]].map(([x, y], i) => (
              <line key={i}
                x1={x} y1={y}
                x2={x === 6 ? 18 : 66} y2={y}
                stroke="url(#fr-stroke)" strokeWidth="2" strokeLinecap="round"
              />
            ))}
            {/* center dot */}
            <circle cx="42" cy="42" r="2" fill="oklch(0.88 0.16 78)" />
          </svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
