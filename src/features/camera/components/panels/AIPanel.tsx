import { Sparkles, Wand2, Moon, Eye, Volume2, Sun, Zap, Layers, Maximize2, X } from "lucide-react";
import { FloatingPanel, PanelSection, PanelToggle } from "../shell/FloatingPanel";
import type { Settings } from "../../hooks/useSettingsStore";
import type { ComputationalMode } from "../../hooks/useComputationalCapture";

type Props = {
  orientation: "portrait" | "landscape";
  settings: Settings;
  update: <K extends keyof Settings>(k: K, v: Settings[K]) => void;
  onApplyFilter: (id: string) => void;
  onClose: () => void;
  /** Milestone 3 — computational capture wiring. Optional. */
  computationalBusy?: boolean;
  computationalProgress?: { p: number; label: string } | null;
  onComputational?: (mode: ComputationalMode) => void;
  onCancelComputational?: () => void;
};

export function AIPanel(p: Props) {
  const busy = !!p.computationalBusy;
  return (
    <FloatingPanel title="المساعد الذكي" icon={<Sparkles className="h-4 w-4" />} orientation={p.orientation} onClose={p.onClose}>
      <PanelSection title="ذكاء التصوير">
        <div className="space-y-2">
          <PanelToggle label="AUTO ذكي (كشف المشهد)" icon={<Sparkles className="h-4 w-4" />} value={p.settings.autoMode} onChange={(v) => p.update("autoMode", v)} />
          <PanelToggle label="مساعد التأطير الذكي" icon={<Eye className="h-4 w-4" />} value={p.settings.showComposition} onChange={(v) => p.update("showComposition", v)} />
          <PanelToggle label="جاهزية اللقطة (Capture Readiness)" icon={<Eye className="h-4 w-4" />} value={p.settings.showReadiness} onChange={(v) => p.update("showReadiness", v)} />
        </div>
      </PanelSection>

      {p.onComputational && (
        <div aria-busy={busy}>
          <PanelSection title="التصوير الحاسوبي (Multi-Frame)">
            <div className="grid grid-cols-2 gap-2">
              <AIBtn icon={<Sun className="h-4 w-4" />}      label="Smart HDR" disabled={busy} onClick={() => p.onComputational!("smart-hdr")} />
              <AIBtn icon={<Moon className="h-4 w-4" />}     label="Night"     disabled={busy} onClick={() => p.onComputational!("night")} />
              <AIBtn icon={<Maximize2 className="h-4 w-4" />} label="Super-Res 2×" disabled={busy} onClick={() => p.onComputational!("super-res")} />
              <AIBtn icon={<Layers className="h-4 w-4" />}   label="Detail"    disabled={busy} onClick={() => p.onComputational!("detail-recovery")} />
              <AIBtn icon={<Zap className="h-4 w-4" />}      label="Motion Freeze" disabled={busy} onClick={() => p.onComputational!("motion-freeze")} />
            </div>
            {busy && p.computationalProgress && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2">
                <span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-white/20 border-t-primary motion-reduce:animate-none" />
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full bg-primary transition-[width]" style={{ width: `${Math.round(p.computationalProgress.p * 100)}%` }} />
                </div>
                <span className="text-[10px] font-bold uppercase text-white/80">{p.computationalProgress.label}</span>
                <button aria-label="إلغاء" onClick={p.onCancelComputational} className="rounded-full p-1 text-white/70 hover:text-white">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <p className="mt-2 text-[11px] text-white/50">
              يلتقط سلسلة إطارات ويدمجها لجودة تفوق اللقطة الواحدة.
            </p>
          </PanelSection>
        </div>
      )}

      <PanelSection title="تأثيرات AI (مباشرة)">
        <div className="grid grid-cols-2 gap-2">
          <AIBtn icon={<Wand2 className="h-4 w-4" />} label="AI تحسين" onClick={() => { p.onApplyFilter("ai-enhance"); p.onClose(); }} />
          <AIBtn icon={<Sun className="h-4 w-4" />}  label="AI HDR"    onClick={() => { p.onApplyFilter("ai-hdr"); p.onClose(); }} />
          <AIBtn icon={<Moon className="h-4 w-4" />} label="AI ليلي"   onClick={() => { p.onApplyFilter("ai-night"); p.onClose(); }} />
          <AIBtn icon={<Wand2 className="h-4 w-4" />} label="AI حلم"    onClick={() => { p.onApplyFilter("ai-dream"); p.onClose(); }} />
        </div>
      </PanelSection>

      <PanelSection title="ذكاء الصوت">
        <PanelToggle label="مراقبة مستوى الصوت" icon={<Volume2 className="h-4 w-4" />} value={p.settings.audioMonitor} onChange={(v) => p.update("audioMonitor", v)} />
      </PanelSection>
    </FloatingPanel>
  );
}

function AIBtn({ icon, label, onClick, disabled }: { icon: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 px-2 py-3 transition active:scale-95 hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-40"
    >
      <span className="grid h-9 w-9 place-items-center rounded-full bg-primary/15 text-primary">{icon}</span>
      <span className="text-[11px] font-bold text-white/90">{label}</span>
    </button>
  );
}
