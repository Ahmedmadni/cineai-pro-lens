import { FloatingPanel } from "../shell/FloatingPanel";
import { MODES, getMode } from "../../constants/modes";
import type { Mode } from "../../types";

type Props = {
  orientation: "portrait" | "landscape";
  mode: Mode;
  onPick: (m: Mode) => void;
  onClose: () => void;
};

export function ModePickerPanel({ orientation, mode, onPick, onClose }: Props) {
  return (
    <FloatingPanel title="جميع أوضاع التصوير" orientation={orientation} onClose={onClose}>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {MODES.map((m) => {
          const on = mode === m.id;
          return (
            <button
              key={m.id}
              onClick={() => { onPick(m.id); onClose(); }}
              className={`flex flex-col items-stretch gap-1 rounded-2xl border p-2.5 text-right transition active:scale-95 ${
                on ? "border-primary bg-primary/15" : "border-white/10 bg-white/5 hover:border-white/25"
              }`}
            >
              <span className={`text-sm font-black ${on ? "text-primary" : "text-white"}`}>{m.label}</span>
              <span className="text-[10px] leading-snug text-white/55">{m.hint}</span>
              <span className="text-[9px] font-bold uppercase tracking-wider text-white/35">{m.kind === "video" ? "VIDEO" : "PHOTO"}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-center text-[11px] text-white/40">الوضع الحالي: <span className="text-primary">{getMode(mode).label}</span></p>
    </FloatingPanel>
  );
}
