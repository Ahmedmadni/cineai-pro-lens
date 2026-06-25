import { useMemo } from "react";
import type { SceneAnalysis } from "../../hooks/useSceneAnalysis";
import type { Tilt } from "../../hooks/useDeviceTilt";
import type { Settings } from "../../hooks/useSettingsStore";

type Props = {
  analysis: SceneAnalysis;
  tilt: Tilt;
  settings: Settings;
};

export function CaptureReadiness({ analysis, tilt, settings }: Props) {
  const { score, tips } = useMemo(() => computeReadiness(analysis, tilt, settings), [analysis, tilt, settings]);
  const color =
    score >= 80 ? "text-emerald-400 border-emerald-400/60"
    : score >= 55 ? "text-amber-400 border-amber-400/60"
    : "text-red-400 border-red-400/60";

  return (
    <div className="pointer-events-none absolute right-3 top-3 z-10 flex items-start gap-2">
      <div className={`grid h-14 w-14 place-items-center rounded-full border-2 bg-black/55 backdrop-blur ${color}`}>
        <span className="text-base font-black leading-none tabular-nums" dir="ltr">{score}</span>
        <span className="text-[9px] opacity-80">جاهزية</span>
      </div>
      {tips[0] && (
        <div className="max-w-[160px] rounded-lg bg-black/55 px-2 py-1.5 text-[10px] leading-snug text-white/90 backdrop-blur">
          {tips[0]}
        </div>
      )}
    </div>
  );
}

function computeReadiness(a: SceneAnalysis, t: Tilt, s: Settings) {
  const tips: string[] = [];
  let score = 0;

  // Exposure (40)
  if (a.verdict === "balanced") score += 40;
  else { score += Math.max(0, 40 - Math.round(Math.abs(a.bias) * 40)); tips.push(a.guidance); }

  // Level (20)
  if (!t.supported || t.level) score += 20;
  else { score += Math.max(0, 20 - Math.min(20, Math.round(Math.abs(t.roll)))); tips.push("ثبّت الجهاز أفقياً"); }

  // Clipping (20)
  const clip = a.highlightsClipped * 0.6 + a.shadowsClipped * 0.4;
  score += Math.max(0, 20 - Math.round(clip * 200));
  if (a.highlightsClipped > 0.05) tips.push("ضوء قوي — قلّل التعريض");

  // Stabilization / settings (20)
  if (s.stabilization) score += 12;
  else tips.push("فعّل التثبيت لجودة أفضل");
  if (s.focusManual === null) score += 8;

  if (!tips.length) tips.push("إضاءة وتأطير ممتاز — جاهز للتصوير");
  return { score: Math.max(0, Math.min(100, Math.round(score))), tips };
}
