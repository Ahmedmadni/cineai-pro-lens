// Wave C2 — LUT browser panel.
// Categories + search + favorites/recents + import (.cube/.3dl) + intensity + blend.
import { useMemo, useRef, useState } from "react";
import { Upload, Search, Star, Trash2, LoaderCircle } from "lucide-react";
import { FloatingPanel, PanelChip, PanelRow, PanelSection } from "../shell/FloatingPanel";
import { useLuts } from "../../engine/lut/useLuts";
import { LUT_CATEGORIES, type LutCategory } from "../../engine/lut/presets";
import type { Lut, LutBlendMode } from "../../engine/lut/types";
import { lutSwatch } from "../../engine/lut/swatch";
import type { ThreeDlDepth } from "../../engine/lut/parse3dl";

type Props = {
  orientation: "portrait" | "landscape";
  activeId: string | null;
  intensity: number;
  blend: LutBlendMode;
  favorites: string[];
  recents: string[];
  onSelect: (id: string | null) => void;
  onIntensity: (v: number) => void;
  onBlend: (b: LutBlendMode) => void;
  onToggleFavorite: (id: string) => void;
  onClose: () => void;
};

const BLEND_MODES: LutBlendMode[] = ["normal", "multiply", "screen", "overlay", "soft-light"];

export function LutPanel(p: Props) {
  const { luts, importFile, remove } = useLuts();
  const [cat, setCat] = useState<LutCategory>("all");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [depth, setDepth] = useState<ThreeDlDepth | undefined>();
  const importing = useRef(false);
  const [notice, setNotice] = useState<{ imported: number; failures: string[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    let list = luts;
    if (cat !== "all") list = list.filter((l) => (l.category ?? "utility") === cat);
    if (q.trim()) list = list.filter((l) => l.name.toLowerCase().includes(q.toLowerCase()));
    return list;
  }, [luts, cat, q]);

  const favList = luts.filter((l) => p.favorites.includes(l.id));
  const recentList = p.recents.map((id) => luts.find((l) => l.id === id)).filter(Boolean).slice(0, 6);

  const onImport = async (files: FileList | null) => {
    if (!files || !files.length || importing.current) return;
    importing.current = true;
    const selected = Array.from(files);
    setBusy(true);
    setNotice(null);
    let imported = 0;
    const failures: string[] = [];
    try {
      for (const f of selected) {
        try { await importFile(f, undefined, depth); imported++; }
        catch (e) { failures.push(`${f.name}: ${e instanceof Error ? e.message : "تعذر الاستيراد"}`); }
      }
      setNotice({ imported, failures });
    } finally {
      importing.current = false;
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const deleteLut = (id: string) => {
    try {
      remove(id);
      if (p.activeId === id) p.onSelect(null);
    } catch (e) {
      setNotice({ imported: 0, failures: [e instanceof Error ? e.message : "تعذر حذف LUT"] });
    }
  };

  return (
    <FloatingPanel title="محرك LUT الاحترافي" orientation={p.orientation} onClose={p.onClose}>
      <div className="mb-3 flex items-center gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-2">
          <Search className="h-3.5 w-3.5 text-white/50" />
          <input
            value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث عن LUT..."
            className="w-full bg-transparent text-xs text-white placeholder:text-white/40 focus:outline-none"
          />
        </div>
        <input
          ref={fileRef} type="file" accept=".cube,.3dl" multiple className="hidden"
          onChange={(e) => onImport(e.target.files)}
        />
        <button
          disabled={busy}
          aria-busy={busy}
          onClick={() => fileRef.current?.click()}
          className="grid h-10 w-10 place-items-center rounded-full border border-primary bg-primary text-primary-foreground shadow disabled:opacity-50"
          aria-label="استيراد LUT"
        >
          {busy ? <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Upload aria-hidden="true" className="h-4 w-4" />}
        </button>
      </div>
      {busy && <p role="status" className="mb-3 text-xs text-white/70">جارٍ استيراد ملفات LUT…</p>}

      <PanelSection title="عمق خرج 3DL (قبل الاستيراد)">
        <div className="flex flex-wrap gap-1.5">
          {([8,10,12,16] as const).map(d=><PanelChip key={d} active={depth===d} onClick={()=>{if(!busy)setDepth(d)}}>{d} bit</PanelChip>)}
        </div>
        <p className="mt-1 text-[10px] text-white/60">اختر عمق الخرج من مصدر الملف. يدعم 3DL ذو الشبكة المنتظمة وترتيب Autodesk؛ لا يتأثر CUBE بهذا الخيار.</p>
      </PanelSection>
      {notice && (
        <div role={notice.failures.length ? "alert" : "status"} className="mb-3 rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-white/85">
          {notice.imported > 0 && <p>تم حفظ {notice.imported} ملف LUT.</p>}
          {notice.failures.length > 0 && <p>تعذر تنفيذ {notice.failures.length} عملية.</p>}
          {notice.failures.slice(0, 5).map((message, i) => <p key={i} className="mt-1 break-words text-red-300">{message}</p>)}
        </div>
      )}
      {recentList.length > 0 && !q && (
        <PanelSection title="الأخيرة">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {recentList.map((l) => l && (
              <LutTile key={`r-${l.id}`} lut={l} active={p.activeId === l.id}
                fav={p.favorites.includes(l.id)}
                onPick={() => { p.onSelect(l.id); p.onClose(); }}
                onFav={() => p.onToggleFavorite(l.id)} compact
              />
            ))}
          </div>
        </PanelSection>
      )}

      {favList.length > 0 && !q && (
        <PanelSection title="المفضلة">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {favList.map((l) => (
              <LutTile key={`f-${l.id}`} lut={l} active={p.activeId === l.id} fav
                onPick={() => { p.onSelect(l.id); p.onClose(); }}
                onFav={() => p.onToggleFavorite(l.id)} compact
              />
            ))}
          </div>
        </PanelSection>
      )}

      <PanelSection title="التصنيف">
        <div className="flex flex-wrap gap-1.5">
          {LUT_CATEGORIES.map((c) => (
            <PanelChip key={c} active={cat === c} onClick={() => setCat(c as LutCategory)}>
              {c === "all" ? "الكل" : c}
            </PanelChip>
          ))}
        </div>
      </PanelSection>

      <PanelSection title={q ? `النتائج (${filtered.length})` : "المكتبة"}>
        {filtered.length === 0 ? (
          <p className="py-6 text-center text-xs text-white/50">لا توجد نتائج — استورد ملف .cube أو .3dl</p>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
            <button
              onClick={() => { p.onSelect(null); p.onClose(); }}
              className={`flex h-24 flex-col items-center justify-center rounded-2xl border text-[10px] font-bold ${
                p.activeId === null ? "border-primary bg-primary text-primary-foreground" : "border-white/10 bg-white/[0.04] text-white/70"
              }`}
            >
              بدون LUT
            </button>
            {filtered.map((l) => (
              <LutTile key={l.id} lut={l} active={p.activeId === l.id}
                fav={p.favorites.includes(l.id)}
                onPick={() => { p.onSelect(l.id); p.onClose(); }}
                onFav={() => p.onToggleFavorite(l.id)}
                onDelete={l.builtIn || busy ? undefined : () => deleteLut(l.id)}
              />
            ))}
          </div>
        )}
      </PanelSection>

      {p.activeId && (
        <>
          <PanelSection title="الشدة">
            <PanelRow
              label="Intensity" value={p.intensity} min={0} max={1} step={0.05}
              onChange={p.onIntensity} format={(v) => `${Math.round(v * 100)}%`}
            />
          </PanelSection>
          <PanelSection title="Blend Mode">
            <div className="flex flex-wrap gap-1.5">
              {BLEND_MODES.map((b) => (
                <PanelChip key={b} active={p.blend === b} onClick={() => p.onBlend(b)}>{b}</PanelChip>
              ))}
            </div>
          </PanelSection>
        </>
      )}
    </FloatingPanel>
  );
}

function LutTile({
  lut, active, fav, onPick, onFav, onDelete, compact,
}: {
  lut: Lut;
  active: boolean; fav?: boolean;
  onPick: () => void; onFav: () => void; onDelete?: () => void; compact?: boolean;
}) {
  const patches = useMemo(() => lutSwatch(lut), [lut]);
  return (
    <div
      className={`group relative flex flex-col overflow-hidden rounded-2xl border transition ${
        compact ? "h-20 w-20 shrink-0" : "h-24"
      } ${active ? "border-primary shadow-[0_0_18px_rgba(212,166,74,0.35)]" : "border-white/10"}`}
    >
      <button onClick={onPick} className="flex flex-1 flex-col active:scale-95">
        <div className="grid w-full flex-1 grid-cols-4 grid-rows-2" aria-label="عينات ألوان LUT الفعلية عند الشدة الكاملة">
          {patches.map((color, i) => <span key={i} style={{ backgroundColor: color }} />)}
        </div>
        <span className={`px-1.5 py-1 text-center text-[10px] font-semibold ${
          active ? "bg-primary text-primary-foreground" : "bg-white/5 text-white/85"
        }`}>
          {lut.name}
        </span>
      </button>
      <button
        onClick={(e) => { e.stopPropagation(); onFav(); }}
        className={`absolute left-1 top-1 grid h-5 w-5 place-items-center rounded-full transition ${
          fav ? "bg-primary text-primary-foreground" : "bg-black/50 text-white/70 opacity-100"
        }`}
        aria-label="مفضلة"
      >
        <Star className="h-2.5 w-2.5" fill={fav ? "currentColor" : "none"} />
      </button>
      {onDelete && (
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-black/60 text-white/70 opacity-100"
          aria-label="حذف"
        >
          <Trash2 className="h-2.5 w-2.5" />
        </button>
      )}
    </div>
  );
}

