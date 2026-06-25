import { Aperture, Camera, Gauge, Sparkles, Sun, Thermometer, Timer as TimerIcon, ZoomIn } from "lucide-react";
import type { Settings } from "../../hooks/useSettingsStore";
import { RESOLUTIONS, formatShutter } from "../../constants/specs";

type Props = {
  settings: Settings;
  zoom: number;
  exposure: number;
  recording?: boolean;
};

const Chip = ({
  icon, label, value, accent,
}: { icon: React.ReactNode; label: string; value: string; accent?: "primary" | "muted" | "danger" }) => (
  <div
    className={`flex items-center gap-1.5 rounded-full px-2 py-1 backdrop-blur ${
      accent === "primary" ? "bg-primary/85 text-primary-foreground"
        : accent === "danger" ? "bg-destructive/85 text-white"
        : "bg-black/55 text-white/90"
    }`}
  >
    <span className="text-white/80">{icon}</span>
    <span className="text-[9px] uppercase tracking-wider opacity-75">{label}</span>
    <span dir="ltr" className="text-[11px] font-bold tabular-nums">{value}</span>
  </div>
);

/** Compact heads-up exposure panel — always-on read-out of every pro value. */
export function ExposurePanel({ settings, zoom, exposure, recording }: Props) {
  const iso = settings.iso === null ? "AUTO" : String(settings.iso);
  const shutter = settings.shutter === null ? "AUTO" : formatShutter(settings.shutter);
  const wb = settings.wb === null ? "AUTO" : `${settings.wb}K`;
  const focus = settings.focusManual === null ? "AF" : settings.focusManual.toFixed(2);
  const ev = exposure === 0 ? "0.0" : exposure > 0 ? `+${exposure.toFixed(1)}` : exposure.toFixed(1);
  const res = RESOLUTIONS[settings.resolution].label;

  return (
    <div
      className="pointer-events-none absolute inset-x-2 top-[calc(env(safe-area-inset-top)+3.5rem)] z-20 flex flex-wrap items-center justify-center gap-1.5"
      dir="ltr"
    >
      <Chip icon={<Gauge className="h-3 w-3" />} label="ISO" value={iso} accent={settings.iso !== null ? "primary" : undefined} />
      <Chip icon={<TimerIcon className="h-3 w-3" />} label="S" value={shutter} accent={settings.shutter !== null ? "primary" : undefined} />
      <Chip icon={<Thermometer className="h-3 w-3" />} label="WB" value={wb} accent={settings.wb !== null ? "primary" : undefined} />
      <Chip icon={<Aperture className="h-3 w-3" />} label="F" value="ƒ1.8" />
      <Chip icon={<Sun className="h-3 w-3" />} label="EV" value={ev} />
      <Chip icon={<ZoomIn className="h-3 w-3" />} label="ZM" value={`${zoom.toFixed(1)}x`} />
      <Chip icon={<Camera className="h-3 w-3" />} label="FOCUS" value={focus} />
      <Chip icon={<Sparkles className="h-3 w-3" />} label="RES" value={`${res}·${settings.fps}`} />
      {settings.hdr && <Chip icon={<Sun className="h-3 w-3" />} label="HDR" value="ON" accent="primary" />}
      {settings.stabilization && <Chip icon={<Gauge className="h-3 w-3" />} label="OIS" value="ON" accent="primary" />}
      {settings.raw && <Chip icon={<Camera className="h-3 w-3" />} label="RAW" value="ON" accent="primary" />}
      {recording && <Chip icon={<TimerIcon className="h-3 w-3" />} label="REC" value="LIVE" accent="danger" />}
    </div>
  );
}
