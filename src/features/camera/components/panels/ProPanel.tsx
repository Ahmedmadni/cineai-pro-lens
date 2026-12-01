import { supportedValues, shutterUnits, inRange } from "../../hooks/manualConstraints";
import { HardwareInventory } from "./HardwareInventory";
import { Gauge, Timer as TimerIcon, Thermometer, Activity, Eye, Sparkles } from "lucide-react";
import { FloatingPanel, PanelChip, PanelSection, PanelToggle } from "../shell/FloatingPanel";
import { ISO_VALUES, SHUTTER_VALUES, WB_PRESETS, formatShutter } from "../../constants/specs";
import type { Settings } from "../../hooks/useSettingsStore";
import type { DeviceCapabilities } from "../../types";

type Props = {
  orientation: "portrait" | "landscape";
  settings: Settings;
  update: <K extends keyof Settings>(k: K, v: Settings[K]) => void;
  caps: DeviceCapabilities;
  onClose: () => void;
  onNativePhoto?: () => void;
  onNativeVideo?: () => void;
  onNativeRaw?: () => void;
  onNativeLut?: () => void;
};

export function ProPanel(p: Props) {
  return (
    <FloatingPanel title="التحكم الاحترافي" icon={<Sparkles className="h-4 w-4" />} orientation={p.orientation} onClose={p.onClose}>
      <PanelSection title={`ISO ${p.caps.iso ? "" : "(غير متاح في المحرك الحالي)"}`}>
        <div className="flex flex-wrap gap-1.5">
          <PanelChip active={p.settings.iso === null} onClick={() => { p.update("iso", null); p.onClose(); }}><Gauge className="h-3 w-3" />AUTO</PanelChip>
          {supportedValues(ISO_VALUES, p.caps.iso).map((v) => (
            <PanelChip key={v} active={p.settings.iso === v} onClick={() => { p.update("iso", v); p.onClose(); }}>{v}</PanelChip>
          ))}
        </div>
      </PanelSection>

      <PanelSection title={`سرعة الشاتر ${p.caps.shutter ? "" : "(غير متاح في المحرك الحالي)"}`}>
        <div className="flex flex-wrap gap-1.5">
          <PanelChip active={p.settings.shutter === null} onClick={() => { p.update("shutter", null); p.onClose(); }}><TimerIcon className="h-3 w-3" />AUTO</PanelChip>
          {supportedValues(SHUTTER_VALUES, p.caps.shutter, shutterUnits).map((v) => (
            <PanelChip key={v} active={p.settings.shutter === v} onClick={() => { p.update("shutter", v); p.onClose(); }}>{formatShutter(v)}</PanelChip>
          ))}
        </div>
      </PanelSection>

      <PanelSection title={`توازن الأبيض ${p.caps.wb ? "" : "(غير متاح في المحرك الحالي)"}`}>
        <div className="flex flex-wrap gap-1.5">
          {WB_PRESETS.filter(w => w.value === null || inRange(w.value, p.caps.wb)).map((w) => (
            <PanelChip key={w.id} active={p.settings.wb === w.value} onClick={() => { p.update("wb", w.value); p.onClose(); }}>
              <Thermometer className="h-3 w-3" />{w.label}{w.value ? ` ${w.value}K` : ""}
            </PanelChip>
          ))}
        </div>
      </PanelSection>

      {p.onNativePhoto && (
        <PanelSection title="CameraX · محرك أصلي تجريبي">
          <button type="button" onClick={p.onNativePhoto} className="w-full rounded-xl bg-primary p-3 text-sm font-bold text-primary-foreground">فتح التصوير الأصلي</button>
          <p className="mt-2 text-xs text-white/60">صور JPEG في معرض الهاتف، دون فلاتر WebView.</p>
        </PanelSection>
      )}
      {p.onNativeLut && (
        <PanelSection title="LUT · نسخة JPEG معالجة">
          <button type="button" onClick={p.onNativeLut} className="w-full rounded-xl border border-white/20 p-3 text-sm font-bold">التصوير مع LUT المختار</button>
          <p className="mt-2 text-xs text-white/60">حفظ الأصل ونسخة SDR معالجة بعد الالتقاط، Android 10+، حتى 8MP للنسخة المعالجة.</p>
        </PanelSection>
      )}
      {p.onNativeVideo && (
        <PanelSection title="CameraX · فيديو أصلي تجريبي">
          <button type="button" onClick={p.onNativeVideo} className="w-full rounded-xl border border-white/20 p-3 text-sm font-bold">فتح تسجيل الفيديو الأصلي</button>
          <p className="mt-2 text-xs text-white/60">حفظ مباشر MP4 في معرض الهاتف مع صوت اختياري، دون الفلاتر السينمائية.</p>
        </PanelSection>
      )}
      {p.onNativeRaw && (
        <PanelSection title="RAW · DNG تجريبي">
          <button type="button" onClick={p.onNativeRaw} className="w-full rounded-xl border border-white/20 p-3 text-sm font-bold">فتح التصوير الخام</button>
          <p className="mt-2 text-xs text-white/60">ملفات DNG من الحساس على الكاميرات المدعومة فقط، دون الفلاتر.</p>
        </PanelSection>
      )}
      <HardwareInventory />
      <PanelSection title="أدوات الرؤية الاحترافية">
        <div className="space-y-2">
          <PanelToggle label="هيستوغرام مباشر" icon={<Activity className="h-4 w-4" />} value={p.settings.showHistogram} onChange={(v) => p.update("showHistogram", v)} />
          <PanelToggle label="مقياس التعريض" icon={<Activity className="h-4 w-4" />} value={p.settings.showExposureMeter} onChange={(v) => p.update("showExposureMeter", v)} />
          <PanelToggle label="بيانات التعريض (HUD)" icon={<Eye className="h-4 w-4" />} value={p.settings.showExposurePanel} onChange={(v) => p.update("showExposurePanel", v)} />
          <PanelToggle label="مساعد التأطير الذهبي" icon={<Eye className="h-4 w-4" />} value={p.settings.showGoldenRatio} onChange={(v) => p.update("showGoldenRatio", v)} />
        </div>
      </PanelSection>
    </FloatingPanel>
  );
}
