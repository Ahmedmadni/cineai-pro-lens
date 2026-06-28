import { FloatingPanel, PanelChip, PanelRow, PanelSection } from "../shell/FloatingPanel";
import { FILTER_CATEGORIES, FILTERS, getFiltersByCategory, withIntensity } from "../../constants/filters";
import type { FilterCategory } from "../../types";

type Props = {
  orientation: "portrait" | "landscape";
  filterId: string;
  intensity: number;
  category: FilterCategory | "all";
  onSelect: (id: string) => void;
  onCategory: (c: FilterCategory | "all") => void;
  onIntensity: (v: number) => void;
  onClose: () => void;
};

export function FiltersPanel(p: Props) {
  const list = getFiltersByCategory(p.category);
  const current = FILTERS.find((f) => f.id === p.filterId);

  return (
    <FloatingPanel title="الفلاتر السينمائية" orientation={p.orientation} onClose={p.onClose}>
      <PanelSection title="التصنيف">
        <div className="flex flex-wrap gap-1.5">
          {FILTER_CATEGORIES.map((c) => (
            <PanelChip key={c.id} active={p.category === c.id} onClick={() => p.onCategory(c.id)}>
              {c.label}
            </PanelChip>
          ))}
        </div>
      </PanelSection>

      <PanelSection title="معاينة الفلاتر">
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {list.map((f) => {
            const on = p.filterId === f.id;
            const css = withIntensity(f.css, p.intensity);
            return (
              <button
                key={f.id}
                onClick={() => { p.onSelect(f.id); p.onClose(); }}
                className={`group flex flex-col items-stretch overflow-hidden rounded-2xl border text-right transition active:scale-95 ${
                  on ? "border-primary shadow-[0_0_18px_rgba(212,166,74,0.35)]" : "border-white/10 hover:border-white/25"
                }`}
              >
                <div
                  className="relative h-16 w-full bg-gradient-to-br from-amber-200 via-rose-400 to-indigo-600"
                  style={{ filter: css === "none" ? undefined : css }}
                >
                  {on && <span className="absolute right-1 top-1 rounded-full bg-primary px-1.5 text-[9px] font-bold text-primary-foreground">●</span>}
                </div>
                <span className={`px-2 py-1.5 text-center text-[11px] font-semibold ${on ? "bg-primary text-primary-foreground" : "bg-white/5 text-white/85"}`}>
                  {f.name}
                </span>
              </button>
            );
          })}
        </div>
      </PanelSection>

      {current && current.id !== "none" && (
        <PanelSection title="شدة الفلتر">
          <PanelRow
            label="الشدة" value={p.intensity} min={0} max={1.5} step={0.05}
            onChange={p.onIntensity} format={(v) => `${Math.round(v * 100)}%`}
          />
        </PanelSection>
      )}
    </FloatingPanel>
  );
}
