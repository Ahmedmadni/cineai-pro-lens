// Milestone 4 — Video Studio panel.
// Wires the recording presets, stabilization catalogue, audio profile and
// color profile into a single floating panel. Shares chrome primitives
// with the other panels.
import { Clapperboard } from "lucide-react";
import { FloatingPanel, PanelChip, PanelSection } from "../shell/FloatingPanel";
import { RECORDING_PRESET_LIST } from "../../engine/video/presets";
import { STABILIZATION_MODES } from "../../engine/video/stabilization";
import { useVideoPipeline } from "../../engine/video/useVideoPipeline";
import type { StabilizationMode, ColorProfile, AudioProfileId } from "../../engine/video/types";

const COLOR_PROFILES: { id: ColorProfile; label: string }[] = [
  { id: "standard", label: "قياسي" },
  { id: "flat", label: "Flat" },
  { id: "cinema", label: "سينمائي" },
  { id: "log", label: "Log" },
  { id: "hdr", label: "HDR" },
  { id: "rec709", label: "Rec.709" },
];

const AUDIO_PROFILES: { id: AudioProfileId; label: string }[] = [
  { id: "voice", label: "صوت بشري" },
  { id: "music", label: "موسيقى" },
  { id: "ambient", label: "محيطي" },
  { id: "cinema", label: "سينمائي" },
  { id: "off", label: "بدون" },
];

type Props = {
  orientation: "portrait" | "landscape";
  onClose: () => void;
  onPresetApplied?: (fps: number, bitrate: number) => void;
  onNativeVideo?: () => void;
};

export function VideoStudioPanel({ orientation, onClose, onPresetApplied, onNativeVideo }: Props) {
  const { state, applyPreset, setStabilization } = useVideoPipeline();

  return (
    <FloatingPanel title="استوديو الفيديو" icon={<Clapperboard className="h-4 w-4" />} orientation={orientation} onClose={onClose}>
      <PanelSection title="أوضاع التسجيل الاحترافية">
        <div className="grid grid-cols-2 gap-1.5">
          {RECORDING_PRESET_LIST.map((p) => (
            <button
              key={p.id}
              onClick={() => { applyPreset(p.id); onPresetApplied?.(p.fps, p.bitrate); }}
              className={`rounded-xl border p-2 text-right transition-colors ${
                state.presetId === p.id ? "border-primary bg-primary/15" : "border-white/10 bg-white/5 hover:bg-white/10"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">{p.label}</span>
                <span className="text-[10px] text-white/50">{p.fps}p · {Math.round(p.bitrate / 1e6)}M</span>
              </div>
              <p className="mt-0.5 text-[10px] text-white/60">{p.description}</p>
            </button>
          ))}
        </div>
      </PanelSection>

      <PanelSection title="التثبيت الإلكتروني EIS">
        <p className="mb-2 text-xs text-white/70">خيارات WebView التالية تفضيلات وصفية فقط؛ لا تثبت تطبيق تثبيت فعلي على الفيديو.</p>
        {onNativeVideo && <button type="button" onClick={onNativeVideo} className="mb-2 w-full rounded-xl border border-white/20 p-3 text-sm font-bold">فتح تصوير CameraX للتحقق من دعم EIS</button>}
        <div className="flex flex-wrap gap-1.5">
          {(Object.values(STABILIZATION_MODES)).map((s) => (
            <PanelChip
              key={s.id}
              active={state.stabilization === s.id}
              onClick={() => setStabilization(s.id as StabilizationMode)}
            >
              {s.label}
            </PanelChip>
          ))}
        </div>
        <p className="mt-1 text-[10px] text-white/50">{STABILIZATION_MODES[state.stabilization].description}</p>
      </PanelSection>

      <PanelSection title="ملف الألوان (وصف الإعداد المسبق)">
        <div className="flex flex-wrap gap-1.5">
          {COLOR_PROFILES.map((c) => (
            <span key={c.id} className={`rounded-full border px-3 py-1.5 text-xs ${state.colorProfile === c.id ? "border-primary text-primary" : "border-white/10 text-white/40"}`}>{c.label}</span>
          ))}
        </div>
      </PanelSection>

      <PanelSection title="ملف الصوت (وصف الإعداد المسبق)">
        <div className="flex flex-wrap gap-1.5">
          {AUDIO_PROFILES.map((a) => (
            <span key={a.id} className={`rounded-full border px-3 py-1.5 text-xs ${state.audioProfile === a.id ? "border-primary text-primary" : "border-white/10 text-white/40"}`}>{a.label}</span>
          ))}
        </div>
      </PanelSection>
    </FloatingPanel>
  );
}
