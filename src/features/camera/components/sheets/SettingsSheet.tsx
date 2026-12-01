import { Mic, MicOff, SwitchCamera, Maximize2, Activity, Image, Volume2, Scan, ScanLine, AlertTriangle } from "lucide-react";
import { Sheet, Section, Chips, Chip, Toggle } from "./Sheet";
import { PluginsSection } from "./PluginsSection";
import { PhotoCoachSection } from "./PhotoCoachSection";
import { RESOLUTIONS, FPS_OPTIONS, BITRATE_OPTIONS, RATIOS, TIMER_OPTIONS } from "../../constants/specs";
import type { Settings } from "../../hooks/useSettingsStore";

const LABEL_COMPOSITION: Record<string, string> = {
  off: "إيقاف", thirds: "الأثلاث", golden: "الذهبية", spiral: "الحلزون",
  triangle: "المثلث", symmetry: "التماثل", leading: "خطوط قيادة", headroom: "هامش الرأس",
};


type Props = {
  onClose: () => void;
  settings: Settings;
  update: <K extends keyof Settings>(k: K, v: Settings[K]) => void;
  reset: () => void;
};

export function SettingsSheet({ onClose, settings, update, reset }: Props) {
  return (
    <Sheet title="الإعدادات الاحترافية" onClose={onClose}>
      <Section title="إدارة الألوان">
        <p className="text-xs text-white/70">محرك WebView: معالجة SDR ضمن مسار sRGB الافتراضي. لا يتم تأكيد Display P3 أو Rec.709 أو وسوم HDR من هذا المسار. استخدم تسجيل CameraX الأصلي لفحص إمكانات HDR الفعلية للجهاز.</p>
      </Section>
      <Section title="دقة التصوير">
        <Chips>
          {(Object.keys(RESOLUTIONS) as (keyof typeof RESOLUTIONS)[]).map((k) => (
            <Chip key={k} active={settings.resolution === k} onClick={() => update("resolution", k)}>
              {RESOLUTIONS[k].label} · {RESOLUTIONS[k].w}×{RESOLUTIONS[k].h}
            </Chip>
          ))}
        </Chips>
      </Section>

      <Section title="معدل الإطارات (FPS)">
        <Chips>
          {FPS_OPTIONS.map((v) => (
            <Chip key={v} active={settings.fps === v} onClick={() => update("fps", v)}>{v} FPS</Chip>
          ))}
        </Chips>
      </Section>

      <Section title="جودة الفيديو (Bitrate)">
        <Chips>
          {BITRATE_OPTIONS.map((b) => (
            <Chip key={b.id} active={settings.bitrate === b.value} onClick={() => update("bitrate", b.value)}>
              {b.label} · {(b.value / 1_000_000).toFixed(0)} Mbps
            </Chip>
          ))}
        </Chips>
      </Section>

      <Section title="نسبة الإطار">
        <Chips>
          {RATIOS.map((r) => (
            <Chip key={r.id} active={settings.ratio === r.id} onClick={() => update("ratio", r.id)}>
              <Maximize2 className="h-3.5 w-3.5" /> {r.label}
            </Chip>
          ))}
        </Chips>
      </Section>

      <Section title="مؤقت التصوير">
        <Chips>
          {TIMER_OPTIONS.map((t) => (
            <Chip key={t} active={settings.timerSec === t} onClick={() => update("timerSec", t)}>
              {t === 0 ? "إيقاف" : `${t} ثانية`}
            </Chip>
          ))}
        </Chips>
      </Section>

      <Section title="أدوات الرؤية">
        <div className="space-y-2">
          <Toggle label="هيستوغرام مباشر" icon={<Activity className="h-4 w-4" />} value={settings.showHistogram} onChange={(v) => update("showHistogram", v)} />
          <Toggle label="ذروة التركيز (Focus Peaking)" icon={<Image className="h-4 w-4" />} value={settings.focusPeaking} onChange={(v) => update("focusPeaking", v)} />
          <Toggle label="خطوط الزيبرا (Zebra)" icon={<Image className="h-4 w-4" />} value={settings.zebra} onChange={(v) => update("zebra", v)} />
          {settings.zebra && (
            <RangeRow
              label="عتبة الزيبرا"
              value={settings.zebraThreshold}
              min={150} max={255} step={1}
              onChange={(v) => update("zebraThreshold", v)}
              format={(v) => `${v}/255`}
            />
          )}
          <Toggle label="تنبيه احتراق السطوع" icon={<AlertTriangle className="h-4 w-4" />} value={settings.showClipping} onChange={(v) => update("showClipping", v)} />
          <RangeRow
            label="عتبة احتراق السطوع"
            value={settings.clipThreshold}
            min={200} max={255} step={1}
            onChange={(v) => update("clipThreshold", v)}
            format={(v) => `${v}/255`}
          />
          <Toggle label="تنبيه فقد الظلال" icon={<AlertTriangle className="h-4 w-4" />} value={settings.shadowsClip} onChange={(v) => update("shadowsClip", v)} />
          {settings.shadowsClip && (
            <RangeRow
              label="عتبة الظلال"
              value={settings.shadowThreshold}
              min={0} max={40} step={1}
              onChange={(v) => update("shadowThreshold", v)}
              format={(v) => `${v}/255`}
            />
          )}
        </div>
      </Section>

      <Section title="الكشف الذكي والمساعد">
        <div className="space-y-2">
          <Toggle label="كشف الوجه ومحاذاة العيون" icon={<Scan className="h-4 w-4" />} value={settings.faceDetection} onChange={(v) => update("faceDetection", v)} />
          <Toggle label="كشف حواف المستند (وضع Document)" icon={<ScanLine className="h-4 w-4" />} value={settings.docEdges} onChange={(v) => update("docEdges", v)} />
          <Toggle label="مساعد المشهد الذكي" icon={<Activity className="h-4 w-4" />} value={settings.sceneAssistant} onChange={(v) => update("sceneAssistant", v)} />
          <Toggle label="لوحة معلومات الوضع (HUD)" icon={<Activity className="h-4 w-4" />} value={settings.contextualHud} onChange={(v) => update("contextualHud", v)} />
        </div>
      </Section>

      <Section title="أدوات المراقبة الاحترافية">
        <div className="space-y-2">
          <Toggle label="Waveform Monitor" icon={<Activity className="h-4 w-4" />} value={settings.showWaveform} onChange={(v) => update("showWaveform", v)} />
          <Toggle label="Vectorscope" icon={<Activity className="h-4 w-4" />} value={settings.showVectorscope} onChange={(v) => update("showVectorscope", v)} />
          <Toggle label="Luma Histogram" icon={<Activity className="h-4 w-4" />} value={settings.showLumaHistogram} onChange={(v) => update("showLumaHistogram", v)} />
        </div>
      </Section>

      <Section title="مرشدات التكوين">
        <Chips>
          {(["off","thirds","golden","spiral","triangle","symmetry","leading","headroom"] as const).map((c) => (
            <Chip key={c} active={settings.composition === c} onClick={() => update("composition", c)}>
              {LABEL_COMPOSITION[c]}
            </Chip>
          ))}
        </Chips>
      </Section>



      <Section title="جودة الفيديو والصوت">
        <div className="space-y-2">
          <Toggle label="الميكروفون أثناء الفيديو" icon={settings.micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />} value={settings.micOn} onChange={(v) => update("micOn", v)} />
          <Toggle label="مراقبة مستوى الصوت" icon={<Volume2 className="h-4 w-4" />} value={settings.audioMonitor} onChange={(v) => update("audioMonitor", v)} />
          <Toggle label="عكس الكاميرا الأمامية" icon={<SwitchCamera className="h-4 w-4" />} value={settings.mirror} onChange={(v) => update("mirror", v)} />
          <Toggle label="تثبيت الصورة" value={settings.stabilization} onChange={(v) => update("stabilization", v)} />
          <Toggle label="وضع HDR" value={settings.hdr} onChange={(v) => update("hdr", v)} />
          <Toggle label="حفظ RAW (محاكاة)" value={settings.raw} onChange={(v) => update("raw", v)} />
        </div>
      </Section>

      <PhotoCoachSection />
      <PluginsSection />

      <button onClick={reset} className="mt-2 w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-bold text-white/80">
        استعادة الافتراضي
      </button>

      <p className="mt-4 text-center text-[11px] text-white/40">
        قد لا تتوفر بعض الخيارات حسب الجهاز والمتصفح. تُحفظ كل الإعدادات تلقائياً.
      </p>
    </Sheet>
  );
}

function RangeRow({
  label, value, min, max, step, onChange, format,
}: {
  label: string; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; format?: (v: number) => string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="text-white/80">{label}</span>
        <span className="font-bold text-white tabular-nums">{format ? format(value) : value}</span>
      </div>
      <input
        type="range"
        min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary"
      />
    </div>
  );
}
