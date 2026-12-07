// Milestone 4 — Cinematic recording HUD.
// A dedicated filmmaker HUD: REC, timecode, duration, FPS, codec, bitrate,
// remaining time, battery, storage, thermal, audio, LUT, color profile,
// stabilization mode. Minimal + adaptive; never occludes composition.
import { Circle, HardDrive, BatteryMedium, Thermometer, Pause, Layers, Video, Sparkles, Waves } from "lucide-react";
import { motion } from "framer-motion";
import type { AudioMeterFrame } from "../../engine/video/audio/AudioEngine";
import type { ColorProfile, StabilizationMode } from "../../engine/video/types";

type Props = {
  elapsed: number;              // seconds
  paused: boolean;
  fps: number;
  bitrate: number;
  codec: string;
  resolution: string;
  meter: AudioMeterFrame;
  storageGB: number | null;
  batteryPct: number | null;
  charging: boolean;
  thermal: "nominal" | "fair" | "serious" | "critical";
  thermalSource?: "system" | "estimate";
  lutName: string | null;
  colorProfile: ColorProfile;
  stabilization: StabilizationMode;
  micLabel?: string;
  micKind?: "internal" | "external" | "bluetooth" | "unknown";
};

const thermalColor = {
  nominal: "text-emerald-400", fair: "text-yellow-400",
  serious: "text-orange-400", critical: "text-red-500",
} as const;

function fmtTC(sec: number) {
  const s = Math.floor(sec);
  const hh = Math.floor(s / 3600).toString().padStart(2, "0");
  const mm = Math.floor((s % 3600) / 60).toString().padStart(2, "0");
  const ss = (s % 60).toString().padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export function CinematicHUD(p: Props) {
  const remainingMin = p.storageGB != null && p.bitrate > 0
    ? Math.max(0, Math.round((p.storageGB * 8e9) / p.bitrate / 60))
    : null;

  return (
    <div className="pointer-events-auto flex flex-col items-stretch gap-1.5 rounded-2xl glass-chip px-3 py-2 shadow-xl min-w-[260px]">
      {/* REC + Timecode */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {p.paused ? (
            <Pause className="h-3.5 w-3.5 text-yellow-400" />
          ) : (
            <motion.span
              animate={{ opacity: [1, 0.35, 1] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
              className="inline-block"
            >
              <Circle className="h-3 w-3 fill-red-500 text-red-500" />
            </motion.span>
          )}
          <span className="text-[10px] font-bold text-red-400">REC</span>
        </div>
        <span className="font-mono text-sm font-bold tabular-nums text-white">{fmtTC(p.elapsed)}</span>
      </div>

      {/* Format row */}
      <div className="flex items-center justify-between text-[10px] text-white/80">
        <span className="flex items-center gap-1"><Video className="h-3 w-3" />{p.resolution} · {p.fps > 0 ? `${p.fps.toFixed(1)} FPS (المصدر)` : "FPS —"}</span>
        <span className="uppercase tracking-wider text-white/60">{p.codec}</span>
        <span>{p.bitrate > 0 ? `${(p.bitrate / 1e6).toFixed(1)} Mbps (هدف)` : "—"}</span>
      </div>

      {/* Look row */}
      <div className="flex items-center justify-between text-[10px] text-white/70">
        <span className="flex items-center gap-1 truncate max-w-[110px]">
          <Layers className="h-3 w-3 text-primary" />
          {p.lutName ?? "بدون LUT"}
        </span>
        <span className="rounded-full bg-white/10 px-1.5 py-0.5 uppercase">{p.colorProfile}</span>
        <span className="flex items-center gap-1"><Sparkles className="h-3 w-3" />إعداد: {stabLabel(p.stabilization)}</span>
      </div>

      {/* Audio meter: raw input, not a measurement of the post-DSP recording. */}
      <span className="text-[9px] text-white/50">مستوى دخل الميكروفون الخام</span>
      <Meter meter={p.meter} />

      {/* System row */}
      <div className="flex items-center justify-between text-[10px] text-white/70">
        {p.storageGB != null ? (
          <span className="flex items-center gap-1"><HardDrive className="h-3 w-3" />{p.storageGB.toFixed(1)}GB (حصة التطبيق){remainingMin != null && ` · ~${remainingMin}د`}</span>
        ) : <span />}
        {p.batteryPct != null && (
          <span className={`flex items-center gap-1 ${p.batteryPct <= 15 ? "text-red-400" : ""}`}>
            <BatteryMedium className="h-3 w-3" />{p.batteryPct}%{p.charging ? "⚡" : ""}
          </span>
        )}
        <span className={`flex items-center gap-1 ${thermalColor[p.thermal]}`}>
          <Thermometer className="h-3 w-3" />{p.thermalSource === "system" ? "النظام:" : "تقدير:"} {thermalLabel(p.thermal)}
        </span>
      </div>

      {/* Mic row */}
      {p.micLabel && (
        <div className="flex items-center gap-1 text-[9px] text-white/50 truncate">
          <Waves className="h-3 w-3" />
          <span className="truncate">{p.micLabel}</span>
          <span className="ml-auto uppercase">{p.micKind ?? "internal"}</span>
        </div>
      )}
    </div>
  );
}

function Meter({ meter }: { meter: AudioMeterFrame }) {
  const bars = 24;
  const lit = Math.round(meter.rms * bars);
  const holdIdx = Math.round(meter.peakHold * bars);
  return (
    <div className="flex h-3 items-center gap-[2px]">
      {Array.from({ length: bars }).map((_, i) => {
        const on = i < lit;
        const isHold = i === holdIdx - 1;
        const color = i > bars * 0.85 ? "bg-red-500" : i > bars * 0.65 ? "bg-yellow-400" : "bg-emerald-400";
        return (
          <span key={i} className={`h-full w-[3px] rounded-sm ${on ? color : isHold ? "bg-white/70" : "bg-white/15"} ${meter.clip && i > bars * 0.9 ? "animate-pulse" : ""}`} />
        );
      })}
    </div>
  );
}

function stabLabel(m: StabilizationMode): string {
  return ({ off: "بدون", standard: "قياسي", enhanced: "معزز", walking: "مشي", running: "جري", tripod: "ترايبود", cinematic: "سينمائي" } as const)[m];
}
function thermalLabel(t: Props["thermal"]) {
  return t === "nominal" ? "طبيعي" : t === "fair" ? "دافئ" : t === "serious" ? "حار" : "حرج";
}
