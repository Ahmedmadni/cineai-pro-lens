import { Sheet, Section, Chips, Chip } from "./Sheet";
import { ISO_VALUES, SHUTTER_VALUES, WB_PRESETS, formatShutter } from "../../constants/specs";
import type { Settings } from "../../hooks/useSettingsStore";
import type { DeviceCapabilities } from "../../types";

type Props = {
  onClose: () => void;
  settings: Settings;
  update: <K extends keyof Settings>(k: K, v: Settings[K]) => void;
  caps: DeviceCapabilities;
};

export function ManualSheet({ onClose, settings, update, caps }: Props) {
  return (
    <Sheet title="التحكم اليدوي" onClose={onClose}>
      <Section title={`ISO ${caps.iso ? "" : "(محاكاة)"}`}>
        <Chips>
          <Chip active={settings.iso === null} onClick={() => update("iso", null)}>تلقائي</Chip>
          {ISO_VALUES.map((v) => (
            <Chip key={v} active={settings.iso === v} onClick={() => update("iso", v)}>{v}</Chip>
          ))}
        </Chips>
      </Section>

      <Section title={`سرعة الشاتر ${caps.shutter ? "" : "(محاكاة)"}`}>
        <Chips>
          <Chip active={settings.shutter === null} onClick={() => update("shutter", null)}>تلقائي</Chip>
          {SHUTTER_VALUES.map((v) => (
            <Chip key={v} active={settings.shutter === v} onClick={() => update("shutter", v)}>{formatShutter(v)}</Chip>
          ))}
        </Chips>
      </Section>

      <Section title={`توازن الأبيض (WB) ${caps.wb ? "" : "(محاكاة)"}`}>
        <Chips>
          {WB_PRESETS.map((w) => (
            <Chip key={w.id} active={settings.wb === w.value} onClick={() => update("wb", w.value)}>
              {w.label} {w.value ? `${w.value}K` : ""}
            </Chip>
          ))}
        </Chips>
      </Section>

      {caps.focus && (
        <Section title="التركيز اليدوي">
          <input
            type="range"
            min={caps.focus.min} max={caps.focus.max} step={caps.focus.step || 0.01}
            value={settings.focusManual ?? caps.focus.min}
            onChange={(e) => update("focusManual", parseFloat(e.target.value))}
            className="w-full accent-primary"
          />
        </Section>
      )}

      <p className="text-center text-[11px] text-white/40">
        تُطبَّق القيم المدعومة فوراً على المستشعر، وغير المدعومة تُعرض ضمن البيانات الوصفية.
      </p>
    </Sheet>
  );
}
