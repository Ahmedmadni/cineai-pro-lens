// Wave C2 — Hidden developer diagnostics overlay.
// Toggle: Ctrl+Shift+D (or settings.showDiagnostics). Hidden in production
// unless explicitly enabled — no cost when inactive (hook returns null).
import { usePerfMonitor } from "../../engine/diagnostics/usePerfMonitor";

type Props = { active: boolean; onClose: () => void };

export function DiagnosticsPanel({ active, onClose }: Props) {
  const snap = usePerfMonitor(active);
  if (!active || !snap) return null;
  const rows: [string, string][] = [
    ["FPS",              `${snap.fps.toFixed(1)}`],
    ["Frame",            `${snap.frameMs.toFixed(2)} ms`],
    ["GPU",              `${snap.gpuMs.toFixed(2)} ms`],
    ["CPU",              `${snap.cpuMs.toFixed(2)} ms`],
    ["Pipeline",         `${snap.pipelineMs.toFixed(2)} ms`],
    ["Filter",           `${snap.filterMs.toFixed(2)} ms`],
    ["LUT",              `${snap.lutMs.toFixed(2)} ms`],
    ["AI",               `${snap.aiMs.toFixed(2)} ms`],
    ["Render",           `${snap.renderMs.toFixed(2)} ms`],
    ["Dropped frames",   `${snap.droppedFrames}`],
    ["Memory",           snap.memoryMB ? `${snap.memoryMB.toFixed(1)} MB` : "n/a"],
  ];
  return (
    <div
      dir="ltr"
      className="pointer-events-auto absolute right-3 top-24 z-40 w-56 rounded-2xl border border-white/10 bg-black/80 p-3 font-mono text-[10px] text-white shadow-xl backdrop-blur-xl"
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-widest text-primary">Diagnostics</span>
        <button onClick={onClose} className="text-white/50 hover:text-white">×</button>
      </div>
      <ul className="space-y-1">
        {rows.map(([k, v]) => (
          <li key={k} className="flex justify-between">
            <span className="text-white/60">{k}</span>
            <span className="tabular-nums text-primary">{v}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[9px] text-white/40">Ctrl+Shift+D to toggle</p>
    </div>
  );
}
