type Props = {
  label: string;
  icon: React.ReactNode;
  min: number; max: number; step: number; value: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  side: "left" | "right";
};

export function VerticalSlider({ label, icon, min, max, step, value, onChange, format, side }: Props) {
  return (
    <div className={`absolute ${side === "right" ? "right-2" : "left-2"} top-1/2 z-10 flex h-44 -translate-y-1/2 flex-col items-center gap-1.5 rounded-full bg-black/55 px-1.5 py-2 backdrop-blur`}>
      <span className="text-white/80">{icon}</span>
      <input
        type="range"
        min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="h-full w-1 accent-primary"
        style={{ writingMode: "vertical-lr" as never, direction: "rtl" }}
        aria-label={label}
      />
      <span className="text-[10px] font-bold tabular-nums text-white/80" dir="ltr">
        {format ? format(value) : value.toFixed(1)}
      </span>
    </div>
  );
}
