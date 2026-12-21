import { useMemo, useState } from "react";
import { Search, Star, Clock, SplitSquareHorizontal, Sliders } from "lucide-react";
import { FloatingPanel, PanelChip, PanelRow, PanelSection } from "../shell/FloatingPanel";
import { FILTER_CATEGORIES, FILTERS, getFiltersByCategory, withIntensity } from "../../constants/filters";
import { getParamsFor } from "../../engine/filters/presets";
import type { FilterCategory } from "../../types";

type Props = {
  orientation: "portrait" | "landscape";
  filterId: string;
  intensity: number;
  category: FilterCategory | "all";
  favorites: string[];
  recents: string[];
  beforeAfter: boolean;
  onToggleBeforeAfter: () => void;
  onToggleFavorite: (id: string) => void;
  onSelect: (id: string) => void;
  onCategory: (c: FilterCategory | "all") => void;
  onIntensity: (v: number) => void;
  onClose: () => void;
};

export function FiltersPanel(p: Props) {
  const [query, setQuery] = useState("");
  const [showParams, setShowParams] = useState(false);

  const filtered = useMemo(() => {
    const base = getFiltersByCategory(p.category);
    if (!query.trim()) return base;
    const q = query.trim().toLowerCase();
    return base.filter((f) => f.name.toLowerCase().includes(q) || f.id.includes(q));
  }, [p.category, query]);

  const favList = FILTERS.filter((f) => p.favorites.includes(f.id));
  const recentList = p.recents.map((id) => FILTERS.find((f) => f.id === id)).filter(Boolean).slice(0, 6) as typeof FILTERS;
  const current = FILTERS.find((f) => f.id === p.filterId);
  const currentParams = current ? getParamsFor(current.id) : null;

  return (
    <FloatingPanel title="الفلاتر السينمائية" orientation={p.orientation} onClose={p.onClose}>
      {/* Search + quick actions */}
      <div className="mb-4 flex items-center gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-2">
          <Search className="h-3.5 w-3.5 text-white/50" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن فلتر..."
            className="w-full bg-transparent text-xs text-white placeholder:text-white/40 focus:outline-none"
          />
        </div>
        <button
          onClick={p.onToggleBeforeAfter}
          aria-label="قبل/بعد"
          className={`grid h-10 w-10 place-items-center rounded-full border transition ${
            p.beforeAfter
              ? "border-primary bg-primary text-primary-foreground"
              : "border-white/12 bg-white/[0.06] text-white/80"
          }`}
        >
          <SplitSquareHorizontal className="h-4 w-4" />
        </button>
      </div>

      {/* Recents */}
      {recentList.length > 0 && !query && (
        <PanelSection title="الأخيرة">
          <div className="flex gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }}>
            {recentList.map((f) => (
              <FilterTile key={`r-${f.id}`} f={f} active={p.filterId === f.id} intensity={p.intensity}
                onPick={() => { p.onSelect(f.id); p.onClose(); }}
                onFav={() => p.onToggleFavorite(f.id)} fav={p.favorites.includes(f.id)}
                compact
                icon={<Clock className="h-2.5 w-2.5" />}
              />
            ))}
          </div>
        </PanelSection>
      )}

      {/* Favorites */}
      {favList.length > 0 && !query && (
        <PanelSection title="المفضلة">
          <div className="flex gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }}>
            {favList.map((f) => (
              <FilterTile key={`f-${f.id}`} f={f} active={p.filterId === f.id} intensity={p.intensity}
                onPick={() => { p.onSelect(f.id); p.onClose(); }}
                onFav={() => p.onToggleFavorite(f.id)} fav
                compact
              />
            ))}
          </div>
        </PanelSection>
      )}

      {/* Categories */}
      <PanelSection title="التصنيف">
        <div className="flex flex-wrap gap-1.5">
          {FILTER_CATEGORIES.map((c) => (
            <PanelChip key={c.id} active={p.category === c.id} onClick={() => p.onCategory(c.id)}>
              {c.label}
            </PanelChip>
          ))}
        </div>
      </PanelSection>

      {/* Grid */}
      <PanelSection title={query ? `النتائج (${filtered.length})` : "معاينة الفلاتر"}>
        {filtered.length === 0 ? (
          <div className="py-6 text-center text-xs text-white/50">
            <p>لا توجد نتائج</p>
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="glass-chip mt-3 rounded-full px-3 py-1.5 text-[11px] font-semibold text-white/80"
              >
                مسح البحث
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
            {filtered.map((f) => (
              <FilterTile key={f.id} f={f} active={p.filterId === f.id} intensity={p.intensity}
                onPick={() => { p.onSelect(f.id); p.onClose(); }}
                onFav={() => p.onToggleFavorite(f.id)} fav={p.favorites.includes(f.id)}
              />
            ))}
          </div>
        )}
      </PanelSection>

      {/* Intensity + params */}
      {current && current.id !== "none" && (
        <PanelSection title="شدة الفلتر">
          <PanelRow
            label="الشدة" value={p.intensity} min={0} max={1.5} step={0.05}
            onChange={p.onIntensity} format={(v) => `${Math.round(v * 100)}%`}
          />
          {currentParams && (
            <button
              onClick={() => setShowParams((s) => !s)}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] py-2 text-[11px] font-bold text-white/80"
            >
              <Sliders className="h-3 w-3" />
              {showParams ? "إخفاء الإعدادات المتقدمة" : "الإعدادات المتقدمة"}
            </button>
          )}
          {showParams && currentParams && (
            <div className="mt-3 space-y-2">
              <ParamReadout label="حرارة اللون" value={currentParams.temperature} />
              <ParamReadout label="التباين" value={currentParams.contrast} />
              <ParamReadout label="الإبراز" value={currentParams.highlights} />
              <ParamReadout label="الظلال" value={currentParams.shadows} />
              <ParamReadout label="التشبع" value={currentParams.saturation} />
              <ParamReadout label="التلاشي" value={currentParams.fade} pct />
              <ParamReadout label="الحبيبات" value={currentParams.grain} pct />
              <ParamReadout label="التوهج" value={currentParams.bloom} pct />
              <ParamReadout label="الهالة" value={currentParams.halation} pct />
              <p className="pt-1 text-center text-[10px] text-white/40">
                القيم من الإعداد الجاهز — قابلة للتحرير في وضع Pro قريباً
              </p>
            </div>
          )}
        </PanelSection>
      )}
    </FloatingPanel>
  );
}

function FilterTile({
  f, active, intensity, onPick, onFav, fav, compact, icon,
}: {
  f: (typeof FILTERS)[number];
  active: boolean;
  intensity: number;
  onPick: () => void;
  onFav: () => void;
  fav: boolean;
  compact?: boolean;
  icon?: React.ReactNode;
}) {
  const css = withIntensity(f.css, intensity);
  return (
    <div
      className={`group relative flex flex-col overflow-hidden rounded-2xl border transition ${
        compact ? "h-20 w-20 shrink-0" : ""
      } ${active ? "border-primary shadow-[0_0_18px_rgba(212,166,74,0.35)]" : "border-white/10"}`}
    >
      <button onClick={onPick} className="flex flex-1 flex-col active:scale-95">
        <div
          className={`relative w-full bg-gradient-to-br from-amber-200 via-rose-400 to-indigo-600 ${compact ? "h-10" : "h-16"}`}
          style={{ filter: css === "none" ? undefined : css }}
        >
          {icon && (
            <span className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white">{icon}</span>
          )}
        </div>
        <span className={`px-1.5 py-1 text-center text-[10px] font-semibold ${
          active ? "bg-primary text-primary-foreground" : "bg-white/5 text-white/85"
        }`}>
          {f.name}
        </span>
      </button>
      {f.id !== "none" && (
        <button
          onClick={(e) => { e.stopPropagation(); onFav(); }}
          className={`absolute left-1 top-1 grid h-5 w-5 place-items-center rounded-full transition ${
            fav ? "bg-primary text-primary-foreground" : "bg-black/50 text-white/70 opacity-0 group-hover:opacity-100"
          }`}
          aria-label="مفضلة"
        >
          <Star className="h-2.5 w-2.5" fill={fav ? "currentColor" : "none"} />
        </button>
      )}
    </div>
  );
}

function ParamReadout({ label, value, pct }: { label: string; value: number; pct?: boolean }) {
  const display = pct
    ? `${Math.round(value * 100)}%`
    : (value > 0 ? "+" : "") + value.toFixed(2);
  const filled = Math.min(1, Math.abs(value) / (pct ? 1 : 1));
  return (
    <div className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2">
      <div className="mb-1 flex items-center justify-between text-[10px]">
        <span className="text-white/70">{label}</span>
        <span dir="ltr" className="font-bold tabular-nums text-primary">{display}</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full ${value >= 0 ? "bg-primary" : "bg-sky-400"}`}
          style={{ width: `${filled * 100}%` }}
        />
      </div>
    </div>
  );
}
