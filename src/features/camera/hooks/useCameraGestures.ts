// Wave C1 — Unified gesture engine for the viewfinder surface.
// Wraps @use-gesture/react with semantic callbacks and haptic feedback.
//
//  single tap        → focus at point
//  double tap        → reset AE/AF
//  long press 500ms  → AE/AF lock toggle
//  pinch             → smooth zoom (clamped to caps)
//  swipe left        → gallery
//  swipe right       → last capture preview
//  swipe up          → manual controls
//  swipe down        → quick settings
//  two-finger swipe  → exposure lock toggle
//  double pinch      → cycle lens / facing
import { useCallback, useRef } from "react";
import { useGesture } from "@use-gesture/react";
import { useHaptics } from "./useHaptics";

export type CameraGestureCallbacks = {
  onFocus?: (x: number, y: number) => void;
  onResetFocus?: () => void;
  onLockToggle?: () => void;
  onZoom?: (zoom: number) => void;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
  onExposureLock?: () => void;
  onCycleLens?: () => void;
};

type Opts = {
  zoomRange?: { min: number; max: number };
  currentZoom: number;
  enabled?: boolean;
};

const SWIPE_DIST = 60;
const SWIPE_VEL = 0.5;
const DOUBLE_PINCH_WINDOW = 500;

export function useCameraGestures(cb: CameraGestureCallbacks, opts: Opts) {
  const haptic = useHaptics();
  const { zoomRange, currentZoom, enabled = true } = opts;
  const zoomBaseRef = useRef(currentZoom);
  const lastPinchEndRef = useRef(0);

  const doZoom = useCallback((z: number) => {
    if (!zoomRange || !cb.onZoom) return;
    const clamped = Math.min(zoomRange.max, Math.max(zoomRange.min, z));
    cb.onZoom(clamped);
  }, [zoomRange, cb]);

  const bind = useGesture(
    {
      onPointerDown: () => { /* consumed by viewfinder */ },

      onDrag: ({ swipe: [sx, sy], touches, tap }) => {
        if (tap) return;
        if (touches === 2 && sy !== 0) {
          haptic("lock");
          cb.onExposureLock?.();
          return;
        }
        if (sx === -1) { haptic("select"); cb.onSwipeLeft?.(); }
        else if (sx === 1) { haptic("select"); cb.onSwipeRight?.(); }
        else if (sy === -1) { haptic("select"); cb.onSwipeUp?.(); }
        else if (sy === 1) { haptic("select"); cb.onSwipeDown?.(); }
      },

      onPinchStart: () => { zoomBaseRef.current = currentZoom; },
      onPinch: ({ offset: [scale] }) => {
        doZoom(zoomBaseRef.current * scale);
      },
      onPinchEnd: () => {
        const now = performance.now();
        if (now - lastPinchEndRef.current < DOUBLE_PINCH_WINDOW) {
          haptic("select");
          cb.onCycleLens?.();
          lastPinchEndRef.current = 0;
        } else {
          lastPinchEndRef.current = now;
        }
      },
    },
    {
      enabled,
      drag: {
        filterTaps: true,
        swipe: { distance: SWIPE_DIST, velocity: SWIPE_VEL },
        threshold: 8,
      },
      pinch: {
        scaleBounds: { min: 0.2, max: 8 },
        rubberband: true,
      },
    },
  );

  // Native tap / long-press / double-tap on the surface — cleaner via native
  // events than the gesture drag pipeline (which is tuned for swipes).
  const attachTapHandlers = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    let tapCount = 0;
    let tapTimer: number | null = null;
    let longTimer: number | null = null;
    let downAt = 0;
    let downX = 0, downY = 0;

    const clearLong = () => { if (longTimer) { window.clearTimeout(longTimer); longTimer = null; } };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      downAt = performance.now();
      downX = e.clientX; downY = e.clientY;
      clearLong();
      longTimer = window.setTimeout(() => {
        haptic("lock");
        cb.onLockToggle?.();
        longTimer = null;
        tapCount = 0;
      }, 500);
    };
    const onMove = (e: PointerEvent) => {
      if (Math.abs(e.clientX - downX) > 10 || Math.abs(e.clientY - downY) > 10) clearLong();
    };
    const onUp = (e: PointerEvent) => {
      clearLong();
      const dt = performance.now() - downAt;
      if (dt > 480) return; // long-press already fired
      tapCount++;
      if (tapCount === 1) {
        const rect = el.getBoundingClientRect();
        const x = e.clientX - rect.left, y = e.clientY - rect.top;
        tapTimer = window.setTimeout(() => {
          haptic("tap");
          cb.onFocus?.(x, y);
          tapCount = 0;
          tapTimer = null;
        }, 220);
      } else if (tapCount === 2) {
        if (tapTimer) window.clearTimeout(tapTimer);
        tapTimer = null;
        tapCount = 0;
        haptic("unlock");
        cb.onResetFocus?.();
      }
    };
    const onCancel = () => { clearLong(); tapCount = 0; };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onCancel);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onCancel);
      clearLong();
      if (tapTimer) window.clearTimeout(tapTimer);
    };
  }, [cb, haptic]);

  return { bind, attachTapHandlers };
}
