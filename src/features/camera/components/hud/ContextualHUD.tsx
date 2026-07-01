import { motion, AnimatePresence } from "framer-motion";
import type { Mode, ResolutionKey } from "../../types";
import type { SceneAnalysis } from "../../hooks/useSceneAnalysis";
import type { DetectedFace } from "../../hooks/useFaceDetection";
import type { Tilt } from "../../hooks/useDeviceTilt";
import { springSoft } from "../../motion/presets";

type Props = {
  mode: Mode;
  // photo/pro
  iso: number | null;
  shutter: number | null;
  exposure: number;
  // video
  resolution: ResolutionKey;
  fps: number;
  bitrate: number;
  // portrait
  faces: DetectedFace[];
  // night
  meanLuma: number;
  // shared
  analysis: SceneAnalysis;
  tilt: Tilt;
  recording: boolean;
};

const chipCls =
  "flex items-center gap-1 rounded-full glass-chip px-2 py-0.5 text-[10px] font-bold text-white/90 tabular-nums";

function Chip({ label, value, tone = "default" }: { label: string; value: React.ReactNode; tone?: "default" | "warn" | "ok" }) {
  const dot =
    tone === "warn" ? "bg-amber-400" : tone === "ok" ? "bg-emerald-400" : "bg-primary";
  return (
    <div className={chipCls}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      <span className="text-white/60">{label}</span>
      <span>{value}</span>
    </div>
  );
}

/**
 * Mode-aware HUD — renders only the chips that matter for the active mode.
 * Placed above the tool dock; animates in/out on mode change.
 */
export function ContextualHUD(p: Props) {
  const chips: React.ReactNode[] = [];

  switch (p.mode) {
    case "photo":
    case "burst":
    case "hdr":
      chips.push(<Chip key="iso" label="ISO" value={p.iso ?? "AUTO"} />);
      chips.push(<Chip key="sh" label="S" value={p.shutter ? `1/${Math.round(1000 / p.shutter)}` : "AUTO"} />);
      chips.push(<Chip key="ev" label="EV" value={(p.exposure >= 0 ? "+" : "") + p.exposure.toFixed(1)} />);
      chips.push(
        <Chip
          key="foc" label="FOCUS"
          value={p.analysis.verdict === "balanced" ? "OK" : "…"}
          tone={p.analysis.verdict === "balanced" ? "ok" : "default"}
        />,
      );
      break;

    case "video":
    case "slowmo":
    case "timelapse":
    case "hyperlapse":
      chips.push(<Chip key="res" label="" value={p.resolution.toUpperCase()} />);
      chips.push(<Chip key="fps" label="" value={`${p.fps}fps`} />);
      chips.push(<Chip key="br" label="" value={`${Math.round(p.bitrate / 1e6)}Mbps`} />);
      break;

    case "portrait":
    case "beauty": {
      const f = p.faces[0];
      chips.push(
        <Chip key="face" label="FACE" value={p.faces.length ? p.faces.length : "بحث"} tone={p.faces.length ? "ok" : "default"} />,
      );
      chips.push(
        <Chip
          key="eye" label="EYE"
          value={f?.eyes?.length ? "قفل" : "—"}
          tone={f?.eyes?.length ? "ok" : "default"}
        />,
      );
      if (f) {
        const dist = f.w > 0.28 ? "قريب" : f.w > 0.14 ? "متوسط" : "بعيد";
        chips.push(<Chip key="dist" label="D" value={dist} />);
      }
      chips.push(
        <Chip
          key="skin" label="SKIN"
          value={p.analysis.verdict === "balanced" ? "OK" : p.analysis.verdict === "under" ? "مظلم" : "ساطع"}
          tone={p.analysis.verdict === "balanced" ? "ok" : "warn"}
        />,
      );
      break;
    }

    case "doc":
      chips.push(<Chip key="edge" label="EDGE" value="بحث" />);
      chips.push(<Chip key="persp" label="PERSP" value={p.tilt.level ? "OK" : "—"} tone={p.tilt.level ? "ok" : "warn"} />);
      chips.push(<Chip key="auto" label="AUTO" value="جاهز" />);
      break;

    case "night":
    case "longexposure":
      chips.push(
        <Chip
          key="exp" label="EXP"
          value={`${Math.max(1, Math.round((255 - p.meanLuma) / 30))}s`}
        />,
      );
      chips.push(
        <Chip key="stab" label="STAB" value={p.tilt.level ? "ثابت" : "اهتزاز"} tone={p.tilt.level ? "ok" : "warn"} />,
      );
      chips.push(<Chip key="nr" label="NR" value="نشط" tone="ok" />);
      break;

    case "pro":
      chips.push(<Chip key="iso" label="ISO" value={p.iso ?? "AUTO"} />);
      chips.push(<Chip key="sh" label="S" value={p.shutter ? `1/${Math.round(1000 / p.shutter)}` : "AUTO"} />);
      chips.push(<Chip key="ev" label="EV" value={(p.exposure >= 0 ? "+" : "") + p.exposure.toFixed(1)} />);
      chips.push(
        <Chip
          key="dr" label="DR"
          value={p.analysis.dynamicRange === "high" ? "واسع" : p.analysis.dynamicRange === "low" ? "ضيّق" : "طبيعي"}
        />,
      );
      break;

    default:
      // Minimal chip only
      chips.push(<Chip key="mode" label="" value={p.mode.toUpperCase()} />);
  }

  return (
    <div className="pointer-events-none flex justify-center px-3">
      <AnimatePresence mode="popLayout">
        <motion.div
          key={p.mode}
          initial={{ y: -8, opacity: 0 }}
          animate={{ y: 0, opacity: 1, transition: springSoft }}
          exit={{ y: -8, opacity: 0, transition: { duration: 0.15 } }}
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5"
        >
          {chips}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
