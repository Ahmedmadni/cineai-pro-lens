export function AudioMeter({ level }: { level: number }) {
  const bars = 12;
  const lit = Math.round(level * bars);
  return (
    <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-0.5 rounded-md bg-black/50 p-1.5 backdrop-blur">
      {Array.from({ length: bars }).map((_, i) => {
        const on = i < lit;
        const color = i > bars * 0.85 ? "bg-red-500" : i > bars * 0.65 ? "bg-yellow-400" : "bg-emerald-400";
        return <span key={i} className={`h-3 w-1 rounded-sm ${on ? color : "bg-white/15"}`} />;
      })}
    </div>
  );
}
