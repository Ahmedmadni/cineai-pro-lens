import { useCallback, useEffect, useRef, useState } from "react";
import type { Quad } from "../../hooks/useDocumentEdges";

type Props = {
  auto: Quad | null;
  confidence: number;
  defaultQuad: Quad;
  onSnapAuto?: () => void;
};

type CornerKey = "tl" | "tr" | "br" | "bl";

/**
 * Interactive document quad with 4 draggable corners.
 * Auto-snaps to detected edges when confidence is high; the user can override
 * by dragging. Renders an SVG polygon overlay sized to its container.
 */
export function DocumentEdgesOverlay({ auto, confidence, defaultQuad, onSnapAuto }: Props) {
  const [quad, setQuad] = useState<Quad>(defaultQuad);
  const [manual, setManual] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<CornerKey | null>(null);

  // Auto-snap when high confidence and the user hasn't taken manual control.
  useEffect(() => {
    if (auto && !manual) setQuad(auto);
  }, [auto, manual]);

  const onPointerDown = (k: CornerKey) => (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    dragRef.current = k;
    setManual(true);
  };
  const onPointerMove = useCallback((e: React.PointerEvent) => {
    const k = dragRef.current;
    if (!k) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    setQuad((q) => ({ ...q, [k]: { x, y } }));
  }, []);
  const onPointerUp = () => { dragRef.current = null; };

  const points = `${quad.tl.x},${quad.tl.y} ${quad.tr.x},${quad.tr.y} ${quad.br.x},${quad.br.y} ${quad.bl.x},${quad.bl.y}`;

  const resetToAuto = () => {
    if (auto) setQuad(auto);
    else setQuad(defaultQuad);
    setManual(false);
    onSnapAuto?.();
  };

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
          fill="rgba(16,185,129,0.12)"
          stroke="rgb(52 211 153)"
          strokeWidth={0.005}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {(["tl", "tr", "br", "bl"] as CornerKey[]).map((k) => (
        <div
          key={k}
          onPointerDown={onPointerDown(k)}
          className="absolute h-9 w-9 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full border-2 border-emerald-300 bg-emerald-400/30 backdrop-blur active:cursor-grabbing"
          style={{ left: `${quad[k].x * 100}%`, top: `${quad[k].y * 100}%` }}
          aria-label={`زاوية ${k}`}
        >
          <span className="absolute inset-0 m-auto h-1.5 w-1.5 rounded-full bg-emerald-300" />
        </div>
      ))}
      <div className="pointer-events-auto absolute left-3 top-3 flex items-center gap-2">
        <span className="rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-bold backdrop-blur">
          ثقة الكشف {(confidence * 100).toFixed(0)}%
        </span>
        <button
          onClick={resetToAuto}
          className="rounded-full bg-emerald-500/90 px-3 py-1 text-[10px] font-bold text-black backdrop-blur"
        >
          محاذاة تلقائية
        </button>
        {manual && (
          <span className="rounded-full bg-amber-500/85 px-2 py-1 text-[10px] font-bold text-black">يدوي</span>
        )}
      </div>
    </div>
  );
}
