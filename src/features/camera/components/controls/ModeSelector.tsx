import { useEffect, useRef } from "react";
import { MODES } from "../../constants/modes";
import type { Mode } from "../../types";

export function ModeSelector({ mode, onChange, disabled }: { mode: Mode; onChange: (m: Mode) => void; disabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current?.querySelector<HTMLButtonElement>(`[data-mode="${mode}"]`);
    el?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [mode]);

  return (
    <div
      ref={ref}
      className="z-20 overflow-x-auto bg-gradient-to-t from-black via-black/85 to-transparent px-4 py-2 [&::-webkit-scrollbar]:hidden"
      style={{ scrollbarWidth: "none" }}
    >
      <div className="flex justify-center gap-5 text-[11px] font-bold tracking-widest" dir="rtl">
        {MODES.map((m) => (
          <button
            key={m.id}
            data-mode={m.id}
            onClick={() => !disabled && onChange(m.id)}
            className={`whitespace-nowrap py-1 uppercase transition ${
              mode === m.id ? "text-primary" : "text-white/45 hover:text-white/70"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
}
