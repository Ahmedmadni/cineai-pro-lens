import { Focus, ZoomIn, Scan } from "lucide-react";
import { FloatingPanel, PanelChip, PanelRow, PanelSection, PanelToggle } from "../shell/FloatingPanel";
import type { Settings } from "../../hooks/useSettingsStore";

type Props = {
  orientation: "portrait" | "landscape";
  settings: Settings;
  update: <K extends keyof Settings>(k: K, v: Settings[K]) => void;
  caps: {
    focus: { min: number; max: number; step: number } | null;
    zoom: { min: number; max: number; step: number } | null;
  };
  zoom: number; onZoom: (v: number) => void;
  onClose: () => void;
};

const ZOOM_PRESETS = [
  { id: "macro", label: "ماكرو", value: 1 },
  { id: "wide", label: "واسعة", value: 1 },
  { id: "uwide", label: "فائقة الاتساع", value: 0.5 },
  { id: "tele", label: "تيليفوتو", value: 2 },
  { id: "tele3", label: "3x", value: 3 },
  { id: "tele5", label: "5x", value: 5 },
];

export function FocusPanel(p: Props) {
  return (
    <FloatingPanel title="التركيز والعدسة" icon={<Focus className="h-4 w-4" />} orientation={p.orientation} onClose={p.onClose}>
      <PanelSection title="العدسة / Zoom">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {ZOOM_PRESETS.map((z) => {
            const clamped = p.caps.zoom ? Math.min(Math.max(z.value, p.caps.zoom.min), p.caps.zoom.max) : z.value;
            return (
              <PanelChip key={z.id} active={Math.abs(p.zoom - clamped) < 0.05} onClick={() => { if (p.caps.zoom) { p.onZoom(clamped); p.onClose(); } }}>
                <ZoomIn className="h-3 w-3" />{z.label}
              </PanelChip>
            );
          })}
        </div>
        {p.caps.zoom ? (
          <PanelRow
            label="مستوى التكبير" value={p.zoom}
            min={p.caps.zoom.min} max={p.caps.zoom.max} step={p.caps.zoom.step || 0.1}
            onChange={p.onZoom} format={(v) => `${v.toFixed(1)}x`}
          />
        ) : <p className="text-xs text-white/50">الجهاز لا يدعم التكبير البصري.</p>}
      </PanelSection>

      <PanelSection title="وضع التركيز">
        <div className="flex flex-wrap gap-1.5">
          <PanelChip active={p.settings.focusManual === null} onClick={() => p.update("focusManual", null)}>تركيز تلقائي</PanelChip>
          <PanelChip active={p.settings.focusManual !== null} onClick={() => p.caps.focus && p.update("focusManual", (p.caps.focus.min + p.caps.focus.max) / 2)}>
            تركيز يدوي
          </PanelChip>
        </div>
        {p.caps.focus && p.settings.focusManual !== null && (
          <div className="mt-2">
            <PanelRow
              label="مسافة التركيز" value={p.settings.focusManual}
              min={p.caps.focus.min} max={p.caps.focus.max} step={p.caps.focus.step || 0.01}
              onChange={(v) => p.update("focusManual", v)}
              format={(v) => v.toFixed(2)}
            />
          </div>
        )}
      </PanelSection>

      <PanelSection title="المساعدات الذكية">
        <div className="space-y-2">
          <PanelToggle label="Focus Peaking" icon={<Focus className="h-4 w-4" />} value={p.settings.focusPeaking} onChange={(v) => p.update("focusPeaking", v)} />
          <PanelToggle label="كشف الوجه ومحاذاة العيون" icon={<Scan className="h-4 w-4" />} value={p.settings.faceDetection} onChange={(v) => p.update("faceDetection", v)} />
          <PanelToggle label="كشف حواف المستند" icon={<Scan className="h-4 w-4" />} value={p.settings.docEdges} onChange={(v) => p.update("docEdges", v)} />
        </div>
      </PanelSection>
    </FloatingPanel>
  );
}
