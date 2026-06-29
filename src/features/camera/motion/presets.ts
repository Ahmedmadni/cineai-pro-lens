/**
 * Shared motion language for CineAI Camera Pro.
 * One source of truth for springs, durations, and easings.
 * Built on framer-motion. Tuned to match iOS / premium native camera apps.
 */
import type { Transition, Variants } from "framer-motion";

/** Snappy spring — capture button, chips, tool dock. */
export const springSnap: Transition = { type: "spring", stiffness: 520, damping: 32, mass: 0.7 };

/** Smooth spring — panel transforms, sheets. */
export const springPanel: Transition = { type: "spring", stiffness: 320, damping: 34, mass: 0.9 };

/** Soft spring — focus ring, overlays. */
export const springSoft: Transition = { type: "spring", stiffness: 220, damping: 22, mass: 0.6 };

/** Linear timings (Apple curves). */
export const easeSwift = [0.32, 0.72, 0, 1] as const;
export const easeStandard = [0.4, 0, 0.2, 1] as const;

export const fadeFast: Transition = { duration: 0.18, ease: easeStandard };

/** Bottom sheet variants. */
export const bottomSheet: Variants = {
  hidden: { y: "100%", opacity: 0.6 },
  visible: { y: 0, opacity: 1, transition: springPanel },
  exit: { y: "100%", opacity: 0, transition: { duration: 0.22, ease: easeSwift } },
};

/** Side drawer (landscape). */
export const sideDrawer: Variants = {
  hidden: { x: "100%", opacity: 0.6 },
  visible: { x: 0, opacity: 1, transition: springPanel },
  exit: { x: "100%", opacity: 0, transition: { duration: 0.22, ease: easeSwift } },
};

/** Scrim. */
export const scrim: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: fadeFast },
  exit: { opacity: 0, transition: fadeFast },
};

/** Chip press. */
export const chipTap = { scale: 0.92 };
export const chipHover = { scale: 1.04 };

/** Focus ring (tap-to-focus). */
export const focusRing: Variants = {
  initial: { scale: 1.6, opacity: 0 },
  in:      { scale: 1.0, opacity: 1, transition: { ...springSoft, duration: 0.25 } },
  pulse:   { scale: [1, 0.92, 1], opacity: [1, 1, 0.85], transition: { duration: 0.55, times: [0, 0.5, 1] } },
  out:     { scale: 0.85, opacity: 0, transition: { duration: 0.3, ease: easeSwift } },
};
