import { Sparkles, Wand2, Moon, Eye, Volume2, Sun } from "lucide-react";
import { FloatingPanel, PanelSection, PanelToggle } from "../shell/FloatingPanel";
import type { Settings } from "../../hooks/useSettingsStore";

type Props = {
  orientation: "portrait" | "landscape";
  settings: Settings;
  update: <K extends keyof Settings>(k: K, v: Settings[K]) => void;
  onApplyFilter: (id: string) => void;
  onClose: () => void;
};

export function AIPanel(p: Props) {
  return (
    <FloatingPanel title="المساعد الذكي" icon={<Sparkles className="h-4 w-4" />} orientation={p.orientation} onClose={p.onClose}>
      <PanelSection title="ذكاء التصوير">
        <div className="space-y-2">
          <PanelToggle label="AUTO ذكي (كشف المشهد)" icon={<Sparkles className="h-4 w-4" />} value={p.settings.autoMode} onChange={(v) => p.update("autoMode", v)} />
          <PanelToggle label="مساعد التأطير الذكي" icon={<Eye className="h-4 w-4" />} value={p.settings.showComposition} onChange={(v) => p.update("showComposition", v)} />
          <PanelToggle label="جاهزية اللقطة (Capture Readiness)" icon={<Eye className="h-4 w-4" />} value={p.settings.showReadiness} onChange={(v) => p.update("showReadiness", v)} />
        </div>
      </PanelSection>

      <PanelSection title="تأثيرات AI (مباشرة)">
        <div className="grid grid-cols-2 gap-2">
          <AIBtn icon={<Wand2 className="h-4 w-4" />} label="AI تحسين" onClick={() => { p.onApplyFilter("ai-enhance"); p.onClose(); }} />
          <AIBtn icon={<Sun className="h-4 w-4" />}  label="AI HDR"    onClick={() => { p.onApplyFilter("ai-hdr"); p.onClose(); }} />
          <AIBtn icon={<Moon className="h-4 w-4" />} label="AI ليلي"   onClick={() => { p.onApplyFilter("ai-night"); p.onClose(); }} />
          <AIBtn icon={<Wand2 className="h-4 w-4" />} label="AI حلم"    onClick={() => { p.onApplyFilter("ai-dream"); p.onClose(); }} />
        </div>
        <p className="mt-2 text-[11px] text-white/50">
          هذه التأثيرات تُطبَّق فوراً على المعاينة والصور الملتقطة.
        </p>
      </PanelSection>

      <PanelSection title="ذكاء الصوت">
        <PanelToggle label="مراقبة مستوى الصوت" icon={<Volume2 className="h-4 w-4" />} value={p.settings.audioMonitor} onChange={(v) => p.update("audioMonitor", v)} />
      </PanelSection>
    </FloatingPanel>
  );
}

function AIBtn({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 px-2 py-3 transition active:scale-95 hover:border-primary/40">
      <span className="grid h-9 w-9 place-items-center rounded-full bg-primary/15 text-primary">{icon}</span>
      <span className="text-[11px] font-bold text-white/90">{label}</span>
    </button>
  );
}
