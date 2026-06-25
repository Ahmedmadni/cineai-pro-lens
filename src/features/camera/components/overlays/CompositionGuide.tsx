import type { Mode } from "../../types";

type Props = { mode: Mode; goldenRatio: boolean };

/**
 * Composition guides: golden ratio overlay, centering crosshair, and mode-aware framing.
 * Rule-of-thirds is provided by GridOverlay; this layer adds higher-level guides.
 */
export function CompositionGuide({ mode, goldenRatio }: Props) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {goldenRatio && <GoldenSpiral />}

      {/* Center crosshair */}
      <div className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2">
        <div className="absolute inset-x-0 top-1/2 h-px bg-white/50" />
        <div className="absolute inset-y-0 left-1/2 w-px bg-white/50" />
      </div>

      {/* Mode-aware framing */}
      {(mode === "portrait" || mode === "beauty") && <FaceFrame />}
      {mode === "doc" && <DocumentFrame />}
      {mode === "macro" && <MacroFrame />}
    </div>
  );
}

function GoldenSpiral() {
  // Phi ratio: 1.618. Quick stylized overlay.
  return (
    <svg
      viewBox="0 0 100 62"
      preserveAspectRatio="none"
      className="absolute inset-0 h-full w-full text-amber-300/60"
    >
      <path
        d="M0 0 H61.8 V62 H0 Z M0 0 H61.8 V38.2 H0 Z M23.6 0 H61.8 V38.2 H23.6 Z M23.6 14.6 H61.8 V38.2 H23.6 Z M38.2 14.6 H61.8 V23.6 H38.2 Z"
        fill="none" stroke="currentColor" strokeWidth="0.2"
      />
      <path
        d="M0 38.2 Q0 0 61.8 0 Q61.8 38.2 23.6 38.2 Q23.6 14.6 61.8 14.6"
        fill="none" stroke="currentColor" strokeWidth="0.35"
      />
    </svg>
  );
}

function FaceFrame() {
  return (
    <div className="absolute left-1/2 top-[38%] h-44 w-32 -translate-x-1/2 -translate-y-1/2 rounded-[40%] border-2 border-dashed border-white/60">
      <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/60 px-2 py-0.5 text-[10px] text-white/80">
        اضبط الوجه داخل الإطار
      </span>
    </div>
  );
}

function DocumentFrame() {
  return (
    <div className="absolute inset-6 rounded-md border-2 border-dashed border-emerald-300/70">
      <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/60 px-2 py-0.5 text-[10px] text-emerald-200">
        محاذاة حواف المستند
      </span>
    </div>
  );
}

function MacroFrame() {
  return (
    <div className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/70" />
  );
}
