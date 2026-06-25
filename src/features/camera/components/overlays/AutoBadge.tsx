import { Sparkles } from "lucide-react";

type Props = { active: boolean; status: string; adjustments: string[] };

/** Live banner explaining what AUTO mode is doing. */
export function AutoBadge({ active, status, adjustments }: Props) {
  if (!active) return null;
  return (
    <div className="pointer-events-none absolute left-1/2 top-[calc(env(safe-area-inset-top)+8.5rem)] z-20 -translate-x-1/2">
      <div className="flex items-center gap-2 rounded-full bg-primary/85 px-3 py-1 text-[11px] font-bold text-primary-foreground backdrop-blur">
        <Sparkles className="h-3.5 w-3.5" />
        <span>{status}</span>
      </div>
      {adjustments.length > 0 && (
        <div className="mt-1 flex flex-wrap justify-center gap-1">
          {adjustments.map((a) => (
            <span key={a} className="rounded-full bg-black/55 px-2 py-0.5 text-[10px] text-white/85 backdrop-blur">
              {a}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
