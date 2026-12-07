import { Circle, HardDrive, BatteryMedium, Thermometer, Pause } from "lucide-react";
import { motion } from "framer-motion";

type Props = {
  elapsed: number;         // seconds
  paused: boolean;
  fps: number;
  bitrate: number;
  resolution: string;
  audioLevel: number;      // 0..1
  storageGB: number | null;
  batteryPct: number | null;
  charging: boolean;
  thermal: "nominal" | "fair" | "serious" | "critical";
  thermalSource?: "system" | "estimate";
};

function fmtTime(seconds: number) {
  const s = Math.floor(seconds);
  const hh = Math.floor(s / 3600).toString().padStart(2, "0");
  const mm = Math.floor((s % 3600) / 60).toString().padStart(2, "0");
  const ss = (s % 60).toString().padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

const thermalColor = {
  nominal: "text-emerald-400",
  fair: "text-yellow-400",
  serious: "text-orange-400",
  critical: "text-red-500",
} as const;

/** Rich recording HUD — timer, live rates, storage/battery/thermal, audio waveform. */
export function RecordingHUD(p: Props) {
  // Rough seconds remaining at current bitrate
  const secondsLeft = p.storageGB != null
    ? Math.max(0, Math.round((p.storageGB * 8e9) / p.bitrate))
    : null;
  const remainingMin = secondsLeft != null ? Math.floor(secondsLeft / 60) : null;

  return (
    <div className="pointer-events-auto flex flex-col items-center gap-1.5 rounded-2xl glass-chip px-3 py-2 shadow-xl">
      {/* Timer row */}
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
        <span className="text-sm font-bold tabular-nums text-white">{fmtTime(p.elapsed)}</span>
        <span className="text-[10px] text-white/60">{p.resolution.toUpperCase()} · {p.fps}p · {Math.round(p.bitrate / 1e6)}M</span>
      </div>

      {/* Live audio waveform */}
      <Waveform level={p.audioLevel} />

      {/* Storage / battery / thermal */}
      <div className="flex items-center gap-3 text-[10px] text-white/80">
        {p.storageGB != null && (
          <span className="flex items-center gap-1">
            <HardDrive className="h-3 w-3" />
            {p.storageGB.toFixed(1)}GB (حصة التطبيق)
            {remainingMin != null && <span className="text-white/50"> · ~{remainingMin}د</span>}
          </span>
        )}
        {p.batteryPct != null && (
          <span className={`flex items-center gap-1 ${p.batteryPct <= 15 ? "text-red-400" : ""}`}>
            <BatteryMedium className="h-3 w-3" />
            {p.batteryPct}%{p.charging ? "⚡" : ""}
          </span>
        )}
        <span className={`flex items-center gap-1 ${thermalColor[p.thermal]}`}>
          <Thermometer className="h-3 w-3" /> {p.thermalSource === "system" ? "النظام:" : "تقدير:"}
          {p.thermal === "nominal" ? "طبيعي" : p.thermal === "fair" ? "دافئ" : p.thermal === "serious" ? "حار" : "حرج"}
        </span>
      </div>
    </div>
  );
}

function Waveform({ level }: { level: number }) {
  const bars = 22;
  return (
    <div className="flex h-3 items-center gap-[2px]">
      {Array.from({ length: bars }).map((_, i) => {
        // Bell-shaped baseline + jitter driven by level
        const center = 1 - Math.abs((i - bars / 2) / (bars / 2));
        const h = Math.max(2, Math.min(12, center * (2 + level * 22) + (Math.random() * level * 4)));
        const hot = level > 0.75 && i > bars * 0.7;
        return (
          <span
            key={i}
            style={{ height: `${h}px` }}
            className={`w-[2px] rounded-sm ${hot ? "bg-red-400" : level > 0.4 ? "bg-emerald-400" : "bg-white/60"}`}
          />
        );
      })}
    </div>
  );
}
