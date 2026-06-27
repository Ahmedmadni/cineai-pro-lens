import { useEffect, useRef } from "react";
import { MoreHorizontal } from "lucide-react";
import type { Mode } from "../../types";
import { MODES } from "../../constants/modes";

// Primary modes shown in the segmented control. The rest open via "المزيد".
const PRIMARY: Mode[] = ["photo", "video", "portrait", "night", "pro"];
const LABEL: Partial<Record<Mode, string>> = {
  photo: "صورة",
  video: "فيديو",
  portrait: "بورتريه",
  night: "ليلي",
  pro: "احترافي",
};

type Props = {
  mode: Mode;
  orientation: "portrait" | "landscape";
  disabled?: boolean;
  onChange: (m: Mode) => void;
  onOpenAll: () => void;
};

export function ModeSegmented({ mode, orientation, disabled, onChange, onOpenAll }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const isLandscape = orientation === "landscape";

  useEffect(() => {
    const el = ref.current?.querySelector<HTMLButtonElement>(`[data-mode="${mode}"]`);
    el?.scrollIntoView({ behavior: "smooth", inline: "center", block: "center" });
  }, [mode]);

  const isPrimary = (PRIMARY as Mode[]).includes(mode);

  return (
    <div
      ref={ref}
      className={
        isLandscape
          ? "z-20 flex flex-col items-center gap-1.5 py-2"
          : "z-20 mx-auto flex max-w-full items-center gap-1.5 overflow-x-auto px-3 py-2 [&::-webkit-scrollbar]:hidden"
      }
      style={{ scrollbarWidth: "none" }}
      dir="rtl"
    >
      {PRIMARY.map((m) => {
        const on = mode === m;
        return (
          <button
            key={m}
            data-mode={m}
            disabled={disabled}
            onClick={() => onChange(m)}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-[12px] font-black uppercase tracking-wider transition active:scale-95 ${
              on
                ? "bg-primary text-primary-foreground shadow-[0_2px_18px_rgba(212,166,74,0.45)]"
                : "bg-white/5 text-white/65 hover:text-white"
            }`}
          >
            {LABEL[m]}
          </button>
        );
      })}
      <button
        data-mode={isPrimary ? "" : mode}
        onClick={onOpenAll}
        className={`flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-bold transition active:scale-95 ${
          !isPrimary
            ? "bg-primary text-primary-foreground"
            : "bg-white/5 text-white/70 hover:bg-white/10"
        }`}
      >
        <MoreHorizontal className="h-4 w-4" />
        {!isPrimary ? (MODES.find((x) => x.id === mode)?.label ?? "المزيد") : "المزيد"}
      </button>
    </div>
  );
}
