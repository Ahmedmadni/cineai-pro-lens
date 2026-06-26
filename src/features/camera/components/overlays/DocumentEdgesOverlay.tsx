import { useCallback, useEffect, useRef, useState } from "react";
import type { Quad } from "../../hooks/useDocumentEdges";

type Props = {
  auto: Quad | null;
  confidence: number;
  defaultQuad: Quad;
  onSnapAuto?: () => void;
};

type CornerKey = "tl" | "tr" | "br" | "bl";

const SMOOTHING = 0.25; // lerp factor for auto updates and drag easing
const LOCK_CONFIDENCE = 0.7; // auto-lock once stable detection reaches this

function lerpQuad(a: Quad, b: Quad, t: number): Quad {
  const L = (p: { x: number; y: number }, q: { x: number; y: number }) => ({
    x: p.x + (q.x - p.x) * t,
    y: p.y + (q.y - p.y) * t,
  });
  return { tl: L(a.tl, b.tl), tr: L(a.tr, b.tr), br: L(a.br, b.br), bl: L(a.bl, b.bl) };
}

/**
 * Interactive document quad with 4 draggable corners.
 * - Smoothly eases toward auto-detected edges (no jitter).
 * - Auto-locks the frame when confidence stays high, so the user can shoot
 *   without the quad drifting; lock can be toggled off to resume tracking.
 * - Manual drags are eased through rAF for buttery movement.
 */
export function DocumentEdgesOverlay({ auto, confidence, defaultQuad, onSnapAuto }: Props) {
  const [quad, setQuad] = useState<Quad>(defaultQuad);
  const [manual, setManual] = useState(false);
  const [locked, setLocked] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<CornerKey | null>(null);
  const dragTargetRef = useRef<{ x: number; y: number } | null>(null);
  const rafRef = useRef<number | null>(null);
  const stableMsRef = useRef(0);
  const lastTickRef = useRef<number>(performance.now());

  // Smoothly ease toward auto detection; also drive auto-lock after sustained stability.
  useEffect(() => {
    const now = performance.now();
    const dt = now - lastTickRef.current;
    lastTickRef.current = now;
    if (locked || manual) { stableMsRef.current = 0; return; }
    if (!auto) { stableMsRef.current = 0; return; }
    setQuad((q) => lerpQuad(q, auto, SMOOTHING));
    if (confidence >= LOCK_CONFIDENCE) {
      stableMsRef.current += dt;
      if (stableMsRef.current > 900) setLocked(true);
    } else {
      stableMsRef.current = 0;
    }
  }, [auto, confidence, locked, manual]);

  // rAF easing loop for drag — moves the active corner toward the pointer target.
  useEffect(() => {
    const step = () => {
      const k = dragRef.current;
      const target = dragTargetRef.current;
      if (k && target) {
        setQuad((q) => ({
          ...q,
          [k]: {
            x: q[k].x + (target.x - q[k].x) * 0.45,
            y: q[k].y + (target.y - q[k].y) * 0.45,
          },
        }));
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, []);

  const onPointerDown = (k: CornerKey) => (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    dragRef.current = k;
    setManual(true);
    setLocked(true); // user takes over → lock to prevent auto drift
  };
  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragTargetRef.current = {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  }, []);
  const onPointerUp = () => { dragRef.current = null; dragTargetRef.current = null; };

  const points = `${quad.tl.x},${quad.tl.y} ${quad.tr.x},${quad.tr.y} ${quad.br.x},${quad.br.y} ${quad.bl.x},${quad.bl.y}`;

  const resetToAuto = () => {
    if (auto) setQuad(auto);
    else setQuad(defaultQuad);
    setManual(false);
    setLocked(false);
    stableMsRef.current = 0;
    onSnapAuto?.();
  };

  const toggleLock = () => setLocked((l) => !l);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 z-20"
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
        <polygon
          points={points}
          fill={locked ? "rgba(212,166,74,0.14)" : "rgba(16,185,129,0.12)"}
          stroke={locked ? "rgb(212 166 74)" : "rgb(52 211 153)"}
          strokeWidth={0.006}
          vectorEffect="non-scaling-stroke"
          style={{ transition: "fill 200ms, stroke 200ms" }}
        />
      </svg>
      {(["tl", "tr", "br", "bl"] as CornerKey[]).map((k) => (
        <div
          key={k}
          onPointerDown={onPointerDown(k)}
          className={`absolute h-9 w-9 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full border-2 backdrop-blur active:cursor-grabbing ${
            locked ? "border-amber-300 bg-amber-400/25" : "border-emerald-300 bg-emerald-400/30"
          }`}
          style={{
            left: `${quad[k].x * 100}%`,
            top: `${quad[k].y * 100}%`,
            transition: "border-color 200ms, background-color 200ms",
          }}
          aria-label={`زاوية ${k}`}
        >
          <span className={`absolute inset-0 m-auto h-1.5 w-1.5 rounded-full ${locked ? "bg-amber-200" : "bg-emerald-300"}`} />
        </div>
      ))}
      <div className="pointer-events-auto absolute left-3 top-3 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-bold backdrop-blur">
          ثقة الكشف {(confidence * 100).toFixed(0)}%
        </span>
        <button
          onClick={toggleLock}
          className={`rounded-full px-3 py-1 text-[10px] font-bold backdrop-blur ${
            locked ? "bg-amber-500/90 text-black" : "bg-white/15 text-white"
          }`}
        >
          {locked ? "🔒 مثبت" : "🔓 تتبع"}
        </button>
        <button
          onClick={resetToAuto}
          className="rounded-full bg-emerald-500/90 px-3 py-1 text-[10px] font-bold text-black backdrop-blur"
        >
          محاذاة تلقائية
        </button>
        {manual && !locked && (
          <span className="rounded-full bg-amber-500/85 px-2 py-1 text-[10px] font-bold text-black">يدوي</span>
        )}
      </div>
    </div>
  );
}
