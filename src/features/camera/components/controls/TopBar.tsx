import { Link } from "@tanstack/react-router";
import {
  X, Zap, ZapOff, Grid3x3, Timer, Settings, Layers, Activity, Sun,
  Compass, Scan, Gauge, Eye,
} from "lucide-react";
import { RESOLUTIONS } from "../../constants/specs";
import type { ResolutionKey } from "../../types";
import { AutoButton } from "./AutoButton";

type Props = {
  flash: boolean; onToggleFlash: () => void;
  grid: boolean; onToggleGrid: () => void;
  timerSec: number; onCycleTimer: () => void;
  hdr: boolean; onToggleHdr: () => void;
  showHistogram: boolean; onToggleHistogram: () => void;
  showLevel: boolean; onToggleLevel: () => void;
  showComposition: boolean; onToggleComposition: () => void;
  showReadiness: boolean; onToggleReadiness: () => void;
  showExposurePanel: boolean; onToggleExposurePanel: () => void;
  autoMode: boolean; onToggleAuto: () => void;
  resolution: ResolutionKey;
  fps: number;
  onOpenSettings: () => void;
  onOpenPresets: () => void;
};

export function TopBar(p: Props) {
  const Btn = ({
    active, onClick, label, children,
  }: { active?: boolean; onClick: () => void; label: string; children: React.ReactNode }) => (
    <button
      onClick={onClick}
      aria-label={label}
      aria-pressed={!!active}
      className={`grid h-9 min-w-9 place-items-center rounded-full px-2 text-xs font-bold backdrop-blur ${
        active ? "bg-primary text-primary-foreground" : "bg-black/60 text-white"
      }`}
    >{children}</button>
  );

  return (
    <div className="pointer-events-auto z-30 flex items-center justify-between gap-2 px-3 pt-[env(safe-area-inset-top)]">
      <div className="flex items-center gap-1.5 py-2">
        <Link to="/" aria-label="إغلاق" className="grid h-9 w-9 place-items-center rounded-full bg-black/60 backdrop-blur">
          <X className="h-5 w-5" />
        </Link>
        <AutoButton active={p.autoMode} onToggle={p.onToggleAuto} />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-1.5 py-2">
        <Btn active={p.flash} onClick={p.onToggleFlash} label="فلاش">
          {p.flash ? <Zap className="h-4 w-4" /> : <ZapOff className="h-4 w-4" />}
        </Btn>
        <Btn active={p.grid} onClick={p.onToggleGrid} label="شبكة"><Grid3x3 className="h-4 w-4" /></Btn>
        <Btn active={p.showLevel} onClick={p.onToggleLevel} label="ميزان أفقي"><Compass className="h-4 w-4" /></Btn>
        <Btn active={p.showComposition} onClick={p.onToggleComposition} label="إرشاد تأطير"><Scan className="h-4 w-4" /></Btn>
        <Btn active={p.timerSec > 0} onClick={p.onCycleTimer} label="مؤقت">
          <Timer className="h-4 w-4" />{p.timerSec > 0 && <span className="mr-1">{p.timerSec}</span>}
        </Btn>
        <Btn active={p.hdr} onClick={p.onToggleHdr} label="HDR"><Sun className="h-4 w-4" /></Btn>
        <Btn active={p.showHistogram} onClick={p.onToggleHistogram} label="هيستوغرام"><Activity className="h-4 w-4" /></Btn>
        <Btn active={p.showReadiness} onClick={p.onToggleReadiness} label="جاهزية اللقطة"><Gauge className="h-4 w-4" /></Btn>
        <Btn active={p.showExposurePanel} onClick={p.onToggleExposurePanel} label="بيانات التعريض"><Eye className="h-4 w-4" /></Btn>
        <span className="rounded-full bg-black/60 px-2.5 py-1.5 text-[11px] font-bold backdrop-blur">{RESOLUTIONS[p.resolution].label}·{p.fps}</span>
        <Btn onClick={p.onOpenPresets} label="إعدادات محفوظة"><Layers className="h-4 w-4" /></Btn>
        <Btn onClick={p.onOpenSettings} label="إعدادات"><Settings className="h-4 w-4" /></Btn>
      </div>
    </div>
  );
}
