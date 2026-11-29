import { inRange } from "../../hooks/manualConstraints";
import type { DeviceCapabilities } from "../../types";
import { Sun, Zap, Thermometer, AlertTriangle, Image } from "lucide-react";
import { FloatingPanel, PanelChip, PanelRow, PanelSection, PanelToggle } from "../shell/FloatingPanel";
import { WB_PRESETS } from "../../constants/specs";
import type { Settings } from "../../hooks/useSettingsStore";

type Props = {
  orientation: "portrait" | "landscape";
  settings: Settings;
  update: <K extends keyof Settings>(k: K, v: Settings[K]) => void;
  exposure: number; onExposure: (v: number) => void;
  flash: boolean; onFlash: (v: boolean) => void;
  caps: Pick<DeviceCapabilities, "exposure" | "wb" | "torch">;
  onClose: () => void;
};

export function LightPanel(p: Props) {
  const ev = p.caps.exposure;
  return (
    <FloatingPanel title="الإضاءة والتعريض" icon={<Sun className="h-4 w-4" />} orientation={p.orientation} onClose={p.onClose}>
      <PanelSection title="التعريض">
        {ev ? (
          <PanelRow
            label="EV (تعويض التعريض)"
            value={p.exposure}
            min={ev.min} max={ev.max} step={ev.step}
            onChange={p.onExposure}
            format={(v) => (v > 0 ? `+${v.toFixed(1)}` : v.toFixed(1))}
          />
        ) : (
          <p className="text-xs text-white/50">الجهاز لا يدعم تعويض التعريض اليدوي.</p>
        )}
      </PanelSection>

      <PanelSection title="HDR & تعريض تلقائي">
        <div className="space-y-2">
          <PanelToggle label="HDR" icon={<Sun className="h-4 w-4" />} value={p.settings.hdr} onChange={(v) => p.update("hdr", v)} />
          <PanelToggle label="AUTO ذكي" icon={<Sun className="h-4 w-4" />} value={p.settings.autoMode} onChange={(v) => p.update("autoMode", v)} />
        </div>
      </PanelSection>

      <PanelSection title="الفلاش">
        {p.caps.torch ? <PanelToggle label="تشغيل المصباح" icon={<Zap className="h-4 w-4" />} value={p.flash} onChange={p.onFlash} /> : <p className="text-xs text-white/50">المصباح غير متاح في الكاميرا الحالية.</p>}
      </PanelSection>

      <PanelSection title="توازن الأبيض (WB)">
        <div className="flex flex-wrap gap-1.5">
          {WB_PRESETS.filter(w => w.value === null || inRange(w.value, p.caps.wb)).map((w) => (
            <PanelChip key={w.id} active={p.settings.wb === w.value} onClick={() => { p.update("wb", w.value); p.onClose(); }}>
              <span className="flex items-center gap-1"><Thermometer className="h-3 w-3" />{w.label}{w.value ? ` ${w.value}K` : ""}</span>
            </PanelChip>
          ))}
        </div>
      </PanelSection>

      <PanelSection title="Zebra & احتراق السطوع">
        <div className="space-y-2">
          <PanelToggle label="Zebra Pattern" icon={<Image className="h-4 w-4" />} value={p.settings.zebra} onChange={(v) => p.update("zebra", v)} />
          {p.settings.zebra && (
            <PanelRow
              label="عتبة الزيبرا" value={p.settings.zebraThreshold}
              min={150} max={255} step={1}
              onChange={(v) => p.update("zebraThreshold", v)}
              format={(v) => `${v}/255`}
            />
          )}
          <PanelToggle label="تنبيه احتراق السطوع" icon={<AlertTriangle className="h-4 w-4" />} value={p.settings.showClipping} onChange={(v) => p.update("showClipping", v)} />
          {p.settings.showClipping && (
            <PanelRow
              label="عتبة الاحتراق" value={p.settings.clipThreshold}
              min={200} max={255} step={1}
              onChange={(v) => p.update("clipThreshold", v)}
              format={(v) => `${v}/255`}
            />
          )}
          <PanelToggle label="تنبيه فقد الظلال" icon={<AlertTriangle className="h-4 w-4" />} value={p.settings.shadowsClip} onChange={(v) => p.update("shadowsClip", v)} />
        </div>
      </PanelSection>
    </FloatingPanel>
  );
}
