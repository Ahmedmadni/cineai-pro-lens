import { useEffect, useRef, useState } from "react";
import { FILTERS } from "../../constants/filters";
import { useFilterRecommendations } from "../../engine/filters/recommender";
import { PHASE_LABEL } from "../../engine/filters/context";

type Props = { filterId: string; onSelect: (id: string) => void; enabled?: boolean };

/** Live, always-visible suggestions on the viewfinder: tap to apply, tap again to revert. */
export function SmartFilterChips({ filterId, onSelect, enabled = true }: Props) {
  const { list, ctx } = useFilterRecommendations(enabled, 2500);
  const prevRef = useRef<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const items = list.map((s) => ({ s, f: FILTERS.find((f) => f.id === s.id) })).filter((x) => x.f);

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
      <span className="flex shrink-0 items-center gap-1 rounded-full bg-black/50 px-2 py-1 text-[10px] font-bold text-amber-300 backdrop-blur">
        ✦ {ctx ? PHASE_LABEL[ctx.phase] : "مقترح"}{ctx?.usingLocation ? " 📍" : ""}
      </span>
      {items.map(({ s, f }) => {
        const on = filterId === f!.id;
        return (
          <button
            key={f!.id}
            onClick={() => toggle(f!.id)}
            aria-pressed={on}
            className={`flex shrink-0 flex-col items-center rounded-2xl border px-2.5 py-1 leading-tight backdrop-blur transition active:scale-95 animate-in fade-in ${
              on ? "border-amber-300 bg-amber-300 text-black" : "border-white/20 bg-black/45 text-white"
            }`}
          >
            <span className="text-[11px] font-bold">{f!.name}</span>
            {s.why && <span className={`text-[9px] ${on ? "text-black/70" : "text-white/55"}`}>{s.why}</span>}
          </button>
        );
      })}
      <button onClick={() => setHidden(true)} aria-label="إخفاء الاقتراحات" className="shrink-0 rounded-full bg-black/40 px-2 py-1 text-[10px] text-white/60">✕</button>
    </div>
  );
}
