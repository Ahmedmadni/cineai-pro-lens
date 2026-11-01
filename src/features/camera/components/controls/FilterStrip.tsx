import { useState } from "react";
import { FILTERS, FILTER_CATEGORIES, getFiltersByCategory } from "../../constants/filters";
import type { FilterCategory } from "../../types";
import { useFilterRecommendations } from "../../engine/filters/recommender";

type Props = {
  filterId: string;
  intensity: number;
  category: FilterCategory | "all";
  onSelect: (id: string) => void;
  onCategory: (c: FilterCategory | "all") => void;
  onIntensity: (v: number) => void;
};

export function FilterStrip({ filterId, intensity, category, onSelect, onCategory, onIntensity }: Props) {
  const [showIntensity, setShowIntensity] = useState(false);
  const list = getFiltersByCategory(category);
  const current = FILTERS.find((f) => f.id === filterId);
  const suggestions = useFilterRecommendations().list.map((s) => FILTERS.find((f) => f.id === s.id)).filter(Boolean);

  return (
    <div className="z-20 bg-gradient-to-t from-black via-black/80 to-transparent px-2 pt-2">
      {suggestions.length > 0 && (
        <div className="mb-1.5 flex items-center gap-1.5 overflow-x-auto px-1 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }}>
          <span className="whitespace-nowrap text-[10px] font-bold text-primary">✦ مقترح</span>
          {suggestions.map((f) => (
            <button
              key={f!.id}
              onClick={() => onSelect(f!.id)}
              className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
                filterId === f!.id ? "border-primary bg-primary text-primary-foreground" : "border-primary/40 bg-primary/10 text-white/90"
              }`}
            >
              {f!.name}
            </button>
          ))}
        </div>
      )}
      <div className="mb-1.5 flex gap-1.5 overflow-x-auto px-1 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }}>
        {FILTER_CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => onCategory(c.id)}
            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
              category === c.id ? "bg-primary text-primary-foreground" : "bg-white/5 text-white/60"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="flex gap-2 overflow-x-auto px-1 pb-1 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }}>
        {list.map((f) => (
          <button
            key={f.id}
            onClick={() => { onSelect(f.id); if (f.id !== "none") setShowIntensity(true); }}
            className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              filterId === f.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-white/20 bg-black/40 text-white/85 backdrop-blur"
            }`}
          >
            {f.name}
          </button>
        ))}
      </div>
      {showIntensity && current && current.id !== "none" && (
        <div className="mx-2 my-1.5 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 backdrop-blur">
          <span className="text-[10px] font-bold text-white/70">شدّة</span>
          <input
            type="range" min={0} max={1.5} step={0.05}
            value={intensity}
            onChange={(e) => onIntensity(parseFloat(e.target.value))}
            className="flex-1 accent-primary"
          />
          <span className="w-10 text-center text-[10px] font-bold tabular-nums text-white/80" dir="ltr">
            {Math.round(intensity * 100)}%
          </span>
          <button onClick={() => setShowIntensity(false)} className="text-[10px] text-white/50">إخفاء</button>
        </div>
      )}
    </div>
  );
}
