import { Film, Sun, Focus, Video, Sparkles, SlidersHorizontal } from "lucide-react";

export type ToolKey = "filters" | "light" | "focus" | "video" | "ai" | "pro";

const TOOLS: { id: ToolKey; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "filters", label: "فلاتر",   Icon: Film },
  { id: "light",   label: "إضاءة",   Icon: Sun },
  { id: "focus",   label: "تركيز",   Icon: Focus },
  { id: "video",   label: "فيديو",   Icon: Video },
  { id: "ai",      label: "AI",      Icon: Sparkles },
  { id: "pro",     label: "احترافي", Icon: SlidersHorizontal },
];

type Props = {
  orientation: "portrait" | "landscape";
  active: ToolKey | null;
  onOpen: (k: ToolKey) => void;
};

export function ToolDock({ orientation, active, onOpen }: Props) {
  const isLandscape = orientation === "landscape";
  return (
    <div
      className={
        isLandscape
          ? "z-20 flex flex-col items-center gap-2 px-2 py-3"
          : "z-20 flex items-center justify-around gap-1 bg-gradient-to-t from-black/85 via-black/55 to-transparent px-3 pt-3 pb-1.5"
      }
    >
      {TOOLS.map(({ id, label, Icon }) => {
        const on = active === id;
        return (
          <button
            key={id}
            onClick={() => onOpen(id)}
            aria-pressed={on}
            className={`group flex min-w-[56px] flex-col items-center gap-1 rounded-2xl px-3 py-2 transition active:scale-90 ${
              on ? "bg-primary/20 ring-1 ring-primary" : "hover:bg-white/10"
            }`}
          >
            <span className={`grid h-10 w-10 place-items-center rounded-2xl backdrop-blur ${
              on ? "bg-primary text-primary-foreground" : "bg-white/10 text-white"
            }`}>
              <Icon className="h-5 w-5" />
            </span>
            <span className={`text-[10px] font-bold ${on ? "text-primary" : "text-white/70"}`}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
