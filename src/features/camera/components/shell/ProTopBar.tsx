import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Puzzle, Sparkles, Settings as SettingsIcon, Image as ImageIcon, Timer, Zap, ZapOff, Grid3x3, Compass } from "lucide-react";
import type { ResolutionKey } from "../../types";
import { TIMER_OPTIONS } from "../../constants/specs";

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

/** Samsung-style top quick toggle: plain circular icon, amber when active. */
function Btn({ active, onClick, label, children }: { active?: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <Button variant="camera" size="icon"
      onClick={onClick} aria-label={label} title={label} aria-pressed={!!active}
      className={`h-12 w-12 shrink-0 rounded-full p-0 transition active:scale-95 [&_svg]:size-5 ${
        active ? "bg-primary/15 text-primary hover:text-primary" : "text-camera-foreground/90"
      }`}
    >{children}</Button>
  );
}

export function ProTopBar(p: Props) {
  const isLandscape = p.orientation === "landscape";

  return (
    <div
      aria-label="إعدادات التصوير السريعة"
      className={`pointer-events-auto z-30 ${
        isLandscape ? "grid grid-cols-2 place-items-center gap-2 px-[max(0.75rem,var(--safe-right))] py-[max(0.75rem,var(--safe-top))]" : "mx-auto grid w-full max-w-[var(--camera-chrome-width)] grid-cols-4 place-items-center gap-x-2 gap-y-2 px-[max(1rem,var(--safe-left),var(--safe-right))] pt-[calc(var(--safe-top)+0.75rem)] pb-3"
      }`}
    >
      {/* Leading: settings gear (Samsung puts it top-corner) */}
      <div className="contents">
        <Btn onClick={p.onOpenSettings} label="إعدادات"><SettingsIcon className="h-5 w-5" /></Btn>
        <Button asChild variant="camera" size="icon" className="h-12 w-12 rounded-full p-0 [&_svg]:size-5">
          <Link to="/plugins" aria-label="الإضافات" title="الإضافات"><Puzzle /></Link>
        </Button>
      </div>

      {/* Center status */}
      <div className="flex h-12 items-center justify-center">
        {p.recording ? (
          <div className="flex items-center gap-1.5 rounded-full bg-destructive/90 px-2 py-2">
            <span className={`h-2 w-2 rounded-full bg-destructive-foreground ${p.paused ? "" : "motion-safe:animate-pulse"}`} />
            <span dir="ltr" className="text-xs font-bold tabular-nums text-destructive-foreground">{fmt(p.elapsed)}</span>
          </div>
        ) : (
          <Button variant="camera"
            onClick={p.onToggleAuto}
            aria-label="الوضع التلقائي" title="الوضع التلقائي"
            aria-pressed={p.autoMode}
            className={`h-12 gap-1 rounded-full px-2 text-[11px] font-bold transition active:scale-95 ${
              p.autoMode ? "text-primary hover:text-primary" : "text-camera-foreground/80"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />AUTO
          </Button>
        )}
      </div>

      {/* Trailing quick toggles */}
      <div className="contents">
        <Btn active={p.flash} onClick={p.onToggleFlash} label="فلاش">
          {p.flash ? <Zap className="h-5 w-5" /> : <ZapOff className="h-5 w-5" />}
        </Btn>
        <Btn onClick={p.onOpenPresets} label="إعدادات محفوظة"><ImageIcon className="h-5 w-5" /></Btn>
        <Btn active={p.timerSec > 0} onClick={p.onCycleTimer} label="مؤقت">
          <span className="flex items-center gap-0.5">
            <Timer className="h-5 w-5" />
            {p.timerSec > 0 && <span className="text-[10px] font-bold">{p.timerSec}</span>}
          </span>
        </Btn>
        <Btn active={p.grid} onClick={p.onToggleGrid} label="شبكة"><Grid3x3 className="h-5 w-5" /></Btn>
        <Btn active={p.level} onClick={p.onToggleLevel} label="ميزان"><Compass className="h-5 w-5" /></Btn>
      </div>
    </div>
  );
}

export { TIMER_OPTIONS };
