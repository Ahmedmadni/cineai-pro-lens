import { useEffect, useRef, useState } from "react";
import { FILTERS } from "../../constants/filters";
import { useFilterRecommendations } from "../../engine/filters/recommender";
import { PHASE_LABEL } from "../../engine/filters/context";
import { Button } from "@/components/ui/button";

type Props = { filterId: string; onSelect: (id: string) => void; enabled?: boolean; videoRef?: React.RefObject<HTMLVideoElement | null>; faceCount?: number };

/** Live, always-visible suggestions on the viewfinder: tap to apply, tap again to revert. */
export function SmartFilterChips({ filterId, onSelect, enabled = true, videoRef, faceCount = 0 }: Props) {
  const { list, ctx } = useFilterRecommendations(enabled, 1500, videoRef, faceCount);
  const prevRef = useRef<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const items = list.flatMap((s) => { const f = FILTERS.find((f) => f.id === s.id); return f ? [{ s, f }] : []; });

  // Re-show when the scene changes meaningfully.
  const key = items.map((x) => x.s.id).join(",");
  useEffect(() => { setHidden(false); }, [key]);

  if (!enabled || hidden || items.length === 0) return null;

  const toggle = (id: string) => {
    if (filterId === id) { onSelect(prevRef.current ?? "none"); prevRef.current = null; }
    else { if (prevRef.current === null) prevRef.current = filterId; onSelect(id); }
  };

  return (
    <div className="mb-1.5 flex items-center gap-1.5 overflow-x-auto px-3 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }} aria-label="فلاتر مقترحة">
      <span className="flex shrink-0 items-center gap-1 rounded-full bg-camera-background/50 px-2 py-1 text-[10px] font-bold text-primary backdrop-blur" aria-live="polite">
        ✦ {ctx ? PHASE_LABEL[ctx.phase] : "مقترح"}{ctx?.usingLocation ? " 📍" : ""}
      </span>
      {items.map(({ s, f }) => {
        const on = filterId === f.id;
        return (
          <Button variant="camera"
            key={f.id}
            onClick={() => toggle(f.id)}
            aria-pressed={on}
            className={`h-11 shrink-0 flex-col gap-0 rounded-lg border px-2.5 py-1 leading-tight backdrop-blur transition active:scale-95 ${
              on ? "border-primary bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground" : "border-camera-foreground/20 bg-camera-background/45 text-camera-foreground"
            }`}
          >
            <span className="text-[11px] font-bold">{f.name}</span>
            {s.why && <span className="text-[9px] opacity-70">{s.why}</span>}
          </Button>
        );
      })}
      <Button variant="camera" size="icon" onClick={() => setHidden(true)} aria-label="إخفاء الاقتراحات" title="إخفاء الاقتراحات" className="h-11 w-11 shrink-0 rounded-full bg-camera-background/40 text-camera-foreground/60">✕</Button>
    </div>
  );
}
