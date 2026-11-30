import { Video, Maximize2, Mic, MicOff } from "lucide-react";
import { FloatingPanel, PanelChip, PanelSection, PanelToggle } from "../shell/FloatingPanel";
import { BITRATE_OPTIONS, FPS_OPTIONS, RATIOS, RESOLUTIONS } from "../../constants/specs";
import { normalizeAudioMode } from "../../engine/video/audio/recordingAudio";
import type { Settings } from "../../hooks/useSettingsStore";

type Props = {
  orientation: "portrait" | "landscape";
  settings: Settings;
  update: <K extends keyof Settings>(k: K, v: Settings[K]) => void;
  onClose: () => void;
};

export function VideoPanel(p: Props) {
  return (
    <FloatingPanel title="إعدادات الفيديو" icon={<Video className="h-4 w-4" />} orientation={p.orientation} onClose={p.onClose}>
      <PanelSection title="الدقة">
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(RESOLUTIONS) as (keyof typeof RESOLUTIONS)[]).map((k) => (
            <PanelChip key={k} active={p.settings.resolution === k} onClick={() => { p.update("resolution", k); p.onClose(); }}>
              {RESOLUTIONS[k].label} · {RESOLUTIONS[k].w}×{RESOLUTIONS[k].h}
            </PanelChip>
          ))}
        </div>
      </PanelSection>

      <PanelSection title="معدل الإطارات (FPS)">
        <div className="flex flex-wrap gap-1.5">
          {FPS_OPTIONS.map((v) => (
            <PanelChip key={v} active={p.settings.fps === v} onClick={() => { p.update("fps", v); p.onClose(); }}>{v} fps</PanelChip>
          ))}
        </div>
      </PanelSection>

      <PanelSection title="نسبة الإطار">
        <div className="flex flex-wrap gap-1.5">
          {RATIOS.map((r) => (
            <PanelChip key={r.id} active={p.settings.ratio === r.id} onClick={() => { p.update("ratio", r.id); p.onClose(); }}>
              <Maximize2 className="h-3 w-3" /> {r.label}
            </PanelChip>
          ))}
        </div>
      </PanelSection>

      <PanelSection title="جودة الفيديو (Bitrate)">
        <div className="flex flex-wrap gap-1.5">
          {BITRATE_OPTIONS.map((b) => (
            <PanelChip key={b.id} active={p.settings.bitrate === b.value} onClick={() => { p.update("bitrate", b.value); p.onClose(); }}>
              {b.label} · {(b.value / 1_000_000).toFixed(0)} Mbps
            </PanelChip>
          ))}
        </div>
      </PanelSection>

      <PanelSection title="الصوت">
        <div className="space-y-2">
          <PanelToggle label="الميكروفون" icon={p.settings.micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            value={p.settings.micOn} onChange={(v) => p.update("micOn", v)} />
          {p.settings.micOn && <div className="space-y-2">
            <p className="text-xs text-white/70">صوت التسجيل (WebView)</p>
            <div className="flex flex-wrap gap-1.5">
              {([{id:"raw",label:"خام"},{id:"speech",label:"كلام"},{id:"wind",label:"خفض الترددات المنخفضة"}] as const).map(a => <PanelChip key={a.id} active={normalizeAudioMode(p.settings.recordingAudio) === a.id} onClick={() => p.update("recordingAudio",a.id)}>{a.label}</PanelChip>)}
            </div>
            <p className="text-[10px] text-white/50">الخام يحافظ على مسار الميكروفون؛ الكلام والرياح يستخدمان مرشحًا وضاغطًا، وقد يضيفان تأخيرًا. لا ينطبقان على CameraX الأصلي.</p>
          </div>}
          <PanelToggle label="مراقبة مستوى الصوت" value={p.settings.audioMonitor} onChange={(v) => p.update("audioMonitor", v)} />
          <PanelToggle label="تفضيل التثبيت (غير مؤكد في WebView)" value={p.settings.stabilization} onChange={(v) => p.update("stabilization", v)} />
        </div>
      </PanelSection>
    </FloatingPanel>
  );
}
