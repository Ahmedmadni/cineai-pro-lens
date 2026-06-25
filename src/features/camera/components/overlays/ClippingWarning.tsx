import { AlertTriangle } from "lucide-react";
import type { SceneAnalysis } from "../../hooks/useSceneAnalysis";

/** Compact chip showing highlight/shadow clipping percentages when above threshold. */
export function ClippingWarning({ analysis }: { analysis: SceneAnalysis }) {
  const hi = analysis.highlightsClipped;
  const lo = analysis.shadowsClipped;
  if (hi < 0.03 && lo < 0.08) return null;
  return (
    <div className="pointer-events-none absolute bottom-20 left-3 z-10 flex flex-col gap-1">
      {hi >= 0.03 && (
        <div className="flex items-center gap-1.5 rounded-full bg-amber-500/85 px-2 py-1 text-[10px] font-bold text-black backdrop-blur">
          <AlertTriangle className="h-3 w-3" /> سطوع محروق {(hi * 100).toFixed(0)}%
        </div>
      )}
      {lo >= 0.08 && (
        <div className="flex items-center gap-1.5 rounded-full bg-sky-500/85 px-2 py-1 text-[10px] font-bold text-white backdrop-blur">
          <AlertTriangle className="h-3 w-3" /> ظلال مفقودة {(lo * 100).toFixed(0)}%
        </div>
      )}
    </div>
  );
}
