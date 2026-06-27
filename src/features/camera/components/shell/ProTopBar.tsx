import { Link } from "@tanstack/react-router";
import { X, Sparkles, Settings as SettingsIcon, Image as ImageIcon, Timer, Zap, ZapOff, Grid3x3, Compass } from "lucide-react";
import type { ResolutionKey } from "../../types";
import { RESOLUTIONS, TIMER_OPTIONS } from "../../constants/specs";

type Props = {
  orientation: "portrait" | "landscape";
  autoMode: boolean; onToggleAuto: () => void;
  flash: boolean; onToggleFlash: () => void;
  grid: boolean; onToggleGrid: () => void;
  level: boolean; onToggleLevel: () => void;
  timerSec: number; onCycleTimer: () => void;
  recording: boolean; paused: boolean; elapsed: number;
  resolution: ResolutionKey; fps: number;
  onOpenSettings: () => void;
  onOpenPresets: () => void;
};

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

function Btn({ active, onClick, label, children }: { active?: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick} aria-label={label} aria-pressed={!!active}
      className={`grid h-9 min-w-9 place-items-center rounded-full px-2 text-[11px] font-bold backdrop-blur-xl transition active:scale-95 ${
        active ? "bg-primary text-primary-foreground" : "bg-white/10 text-white hover:bg-white/15"
      }`}
    >{children}</button>
  );
}

export function ProTopBar(p: Props) {
  const isLandscape = p.orientation === "landscape";

  return (
    <div
      className={`pointer-events-auto z-30 flex items-center gap-2 ${
        isLandscape ? "flex-col px-2 py-3" : "px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2"
      }`}
    >
      <div className={`flex items-center gap-2 ${isLandscape ? "flex-col" : ""}`}>
        <Link to="/" aria-label="إغلاق" className="grid h-9 w-9 place-items-center rounded-full bg-black/60 backdrop-blur-xl">
          <X className="h-5 w-5 text-white" />
        </Link>
        <button
          onClick={p.onToggleAuto}
          aria-pressed={p.autoMode}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-black backdrop-blur-xl transition active:scale-95 ${
            p.autoMode ? "bg-primary text-primary-foreground shadow-[0_0_20px_rgba(212,166,74,0.5)]" : "bg-white/10 text-white"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />AUTO
        </button>
      </div>

      {/* Center status */}
      <div className={`flex items-center gap-2 ${isLandscape ? "flex-col py-2" : "mx-auto"}`}>
        {p.recording ? (
          <div className="flex items-center gap-2 rounded-full bg-destructive/90 px-3 py-1.5 backdrop-blur">
            <span className={`h-2 w-2 rounded-full bg-white ${p.paused ? "" : "animate-pulse"}`} />
            <span dir="ltr" className="text-xs font-bold tabular-nums text-white">{fmt(p.elapsed)}</span>
          </div>
        ) : (
          <span className="rounded-full bg-black/55 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-xl">
            {RESOLUTIONS[p.resolution].label}·{p.fps}
          </span>
        )}
      </div>

      <div className={`flex items-center gap-1.5 ${isLandscape ? "flex-col" : "mr-auto"}`}>
        <Btn active={p.flash} onClick={p.onToggleFlash} label="فلاش">
          {p.flash ? <Zap className="h-4 w-4" /> : <ZapOff className="h-4 w-4" />}
        </Btn>
        <Btn active={p.timerSec > 0} onClick={p.onCycleTimer} label="مؤقت">
          <Timer className="h-4 w-4" />{p.timerSec > 0 && <span className="mr-0.5">{p.timerSec}</span>}
        </Btn>
        <Btn active={p.grid} onClick={p.onToggleGrid} label="شبكة"><Grid3x3 className="h-4 w-4" /></Btn>
        <Btn active={p.level} onClick={p.onToggleLevel} label="ميزان"><Compass className="h-4 w-4" /></Btn>
        <Btn onClick={p.onOpenPresets} label="إعدادات محفوظة"><ImageIcon className="h-4 w-4" /></Btn>
        <Btn onClick={p.onOpenSettings} label="إعدادات"><SettingsIcon className="h-4 w-4" /></Btn>
      </div>
    </div>
  );
}

export { TIMER_OPTIONS };
