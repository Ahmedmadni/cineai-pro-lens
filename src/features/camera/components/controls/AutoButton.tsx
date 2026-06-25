import { Sparkles } from "lucide-react";

type Props = { active: boolean; onToggle: () => void };

export function AutoButton({ active, onToggle }: Props) {
  return (
    <button
      onClick={onToggle}
      aria-label="AUTO ذكي"
      aria-pressed={active}
      className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-black backdrop-blur transition ${
        active ? "bg-primary text-primary-foreground shadow-[0_0_20px_rgba(0,0,0,0.3)]" : "bg-black/60 text-white"
      }`}
    >
      <Sparkles className="h-3.5 w-3.5" />
      AUTO
    </button>
  );
}
