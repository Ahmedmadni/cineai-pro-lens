import type { SceneAnalysis } from "../../hooks/useSceneAnalysis";

/** Horizontal exposure meter: needle moves from -EV (under) to +EV (over). */
export function ExposureMeter({ analysis }: { analysis: SceneAnalysis }) {
  const pct = ((analysis.bias + 1) / 2) * 100; // 0..100
  const color =
    analysis.verdict === "balanced" ? "bg-emerald-500"
    : analysis.verdict === "under" ? "bg-sky-400"
    : "bg-amber-500";
  const label =
    analysis.verdict === "balanced" ? "تعريض متوازن"
    : analysis.verdict === "under" ? "تعريض ناقص"
    : "تعريض زائد";

  return (
    <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 w-56 -translate-x-1/2 rounded-xl bg-black/60 p-2 backdrop-blur">
      <div className="mb-1 flex items-center justify-between text-[10px] text-white/80">
        <span dir="ltr">−2</span>
        <span className="font-bold">{label}</span>
        <span dir="ltr">+2</span>
      </div>
      <div className="relative h-2 rounded-full bg-white/15">
        <div className="absolute inset-y-0 left-1/2 w-px bg-white/40" />
        <div
          className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ${color} shadow`}
          style={{ left: `${pct}%` }}
        />
      </div>
      <p className="mt-1.5 text-center text-[10px] text-white/70">{analysis.guidance}</p>
    </div>
  );
}
