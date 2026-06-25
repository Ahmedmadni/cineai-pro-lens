import type { Tilt } from "../../hooks/useDeviceTilt";

/** Horizon level indicator — line rotates with device roll; turns green when level. */
export function LevelIndicator({ tilt }: { tilt: Tilt }) {
  if (!tilt.supported) return null;
  const color = tilt.level ? "stroke-emerald-400" : "stroke-amber-400";
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      <svg width="220" height="40" viewBox="-110 -20 220 40" className="overflow-visible">
        {/* Static reference */}
        <line x1={-100} y1={0} x2={-30} y2={0} className="stroke-white/40" strokeWidth={1.5} />
        <line x1={30} y1={0} x2={100} y2={0} className="stroke-white/40" strokeWidth={1.5} />
        <circle cx={0} cy={0} r={3} className="fill-white/70" />
        {/* Rotating bar */}
        <g transform={`rotate(${-tilt.roll})`}>
          <line x1={-80} y1={0} x2={-15} y2={0} className={color} strokeWidth={2.5} strokeLinecap="round" />
          <line x1={15} y1={0} x2={80} y2={0} className={color} strokeWidth={2.5} strokeLinecap="round" />
        </g>
      </svg>
      {tilt.level && (
        <span className="absolute top-[60%] rounded-full bg-emerald-500/85 px-2 py-0.5 text-[10px] font-bold">
          مستوى مثالي
        </span>
      )}
    </div>
  );
}
