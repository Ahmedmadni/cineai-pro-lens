// Milestone 5 — AI Creative Studio panel.
// Single entry point for photo editor, video editor, grading assistant,
// creator assistant, reel generator, batch processing, prompt workspace,
// templates and asset library.
import { useMemo, useState } from "react";
import { Sparkles, Wand2, Film, Palette, Megaphone, Layers, Bot, BookMarked, Boxes, X, Play, Pause, RotateCcw, Trash2, LoaderCircle } from "lucide-react";
import { FloatingPanel, PanelSection } from "../shell/FloatingPanel";
import { useStudio } from "../../engine/studio/useStudio";
import { studioRegistry } from "../../engine/studio/registry";
import { toTasks as promptToTasks } from "../../engine/studio/promptWorkspace";
import { Templates, type Template, type TemplateKind } from "../../engine/studio/templates";
import { AssetLibrary, type AssetKind } from "../../engine/studio/assetLibrary";
import { buildReelPlan, reelTask } from "../../engine/studio/reelGenerator";
import type { ReelPlatform } from "../../engine/studio/types";
import type { StudioDomain, StudioTarget } from "../../engine/studio/types";

type Tab = "photo" | "video" | "grade" | "creator" | "reel" | "batch" | "prompt" | "templates" | "assets" | "queue";

const TABS: { id: Tab; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "photo",     label: "الصور",       Icon: Wand2 },
  { id: "video",     label: "الفيديو",     Icon: Film },
  { id: "grade",     label: "التدرج",      Icon: Palette },
  { id: "creator",   label: "المحتوى",     Icon: Megaphone },
  { id: "reel",      label: "Reels",       Icon: Play },
  { id: "batch",     label: "دفعي",        Icon: Layers },
  { id: "prompt",    label: "أمر لغوي",    Icon: Bot },
  { id: "templates", label: "قوالب",       Icon: BookMarked },
  { id: "assets",    label: "الأصول",      Icon: Boxes },
  { id: "queue",     label: "الطابور",     Icon: Sparkles },
];

type Props = {
  orientation: "portrait" | "landscape";
  onClose: () => void;
  /** Optional current capture the user can act on. */
  defaultTarget?: StudioTarget | null;
};

export function StudioPanel({ orientation, onClose, defaultTarget }: Props) {
  const [tab, setTab] = useState<Tab>("photo");
  const studio = useStudio();

  const target: StudioTarget = defaultTarget ?? { id: "current", kind: "photo" };
  const videoTarget: StudioTarget = defaultTarget?.kind === "video" ? defaultTarget : { id: "current", kind: "video" };

  return (
    <FloatingPanel
      title="الاستوديو الإبداعي"
      icon={<Sparkles className="h-4 w-4" />}
      orientation={orientation}
      onClose={onClose}
    >
      <div className="mb-3 -mx-1 flex flex-wrap gap-1 overflow-x-auto pb-1">
        {TABS.map(({ id, label, Icon }) => {
          const on = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                on ? "bg-primary text-primary-foreground" : "glass-chip text-white/80"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          );
        })}
      </div>

      {tab === "photo"   && <DomainGrid domain="photo"   target={target}      onRun={(t) => studio.dispatch(t)} />}
      {tab === "video"   && <DomainGrid domain="video"   target={videoTarget} onRun={(t) => studio.dispatch(t)} />}
      {tab === "grade"   && <DomainGrid domain="grade"   target={target}      onRun={(t) => studio.dispatch(t)} />}
      {tab === "creator" && <DomainGrid domain="creator" target={target}      onRun={(t) => studio.dispatch(t)} />}
      {tab === "batch"   && <DomainGrid domain="batch"   target={target}      onRun={(t) => studio.dispatch(t)} />}
      {tab === "reel"     && <ReelTab target={videoTarget} onRun={(t) => studio.dispatch(t)} />}
      {tab === "prompt"   && <PromptTab target={target} onRun={(tasks) => studio.dispatchBatch(tasks)} />}
      {tab === "templates"&& <TemplatesTab />}
      {tab === "assets"   && <AssetsTab />}
      {tab === "queue"    && (
        <QueueTab
          jobs={studio.jobs}
          onCancel={studio.cancel} onRetry={studio.retry} onRemove={studio.remove}
          onPause={studio.pauseAll} onResume={studio.resumeAll}
        />
      )}
    </FloatingPanel>
  );
}

/* ---------- Domain grid ---------- */
function DomainGrid({
  domain, target, onRun,
}: { domain: StudioDomain; target: StudioTarget; onRun: (t: import("../../engine/studio/types").StudioTaskInput) => void }) {
  const modules = useMemo(() => studioRegistry.listByDomain(domain), [domain]);
  return (
    <PanelSection>
      <div className="grid grid-cols-2 gap-2">
        {modules.map((m) => (
          <button
            key={m.id}
            onClick={() =>
              onRun({ id: m.id, domain: m.domain, label: m.label, targets: [target], nonDestructive: true })
            }
            className="glass-chip flex items-start gap-2 rounded-2xl px-3 py-2.5 text-right text-[12px] text-white/90 transition-colors hover:bg-white/10"
          >
            <span className="mt-0.5 inline-block h-2 w-2 rounded-full bg-primary" />
            <span className="flex flex-col">
              <span className="font-semibold">{m.label}</span>
              <span className="text-[10px] text-white/50">{m.description}</span>
            </span>
          </button>
        ))}
      </div>
    </PanelSection>
  );
}

/* ---------- Reel tab ---------- */
function ReelTab({
  target, onRun,
}: { target: StudioTarget; onRun: (t: import("../../engine/studio/types").StudioTaskInput) => void }) {
  const [platform, setPlatform] = useState<ReelPlatform>("reels");
  const [duration, setDuration] = useState(30);
  const plan = buildReelPlan(target, platform, { targetDurationMs: duration * 1000 });
  return (
    <PanelSection title="مولّد Reel / Shorts">
      <div className="mb-2 flex gap-2">
        {(["tiktok", "reels", "shorts"] as ReelPlatform[]).map((p) => (
          <button
            key={p}
            onClick={() => setPlatform(p)}
            className={`flex-1 rounded-xl px-3 py-2 text-[11px] font-semibold ${
              platform === p ? "bg-primary text-primary-foreground" : "glass-chip text-white/80"
            }`}
          >
            {p === "tiktok" ? "TikTok" : p === "reels" ? "Instagram Reels" : "YouTube Shorts"}
          </button>
        ))}
      </div>
      <label className="mb-3 block text-[11px] text-white/70">
        المدة الهدف: <span className="text-white">{duration}s</span>
        <input
          type="range" min={10} max={90} step={5}
          value={duration}
          onChange={(e) => setDuration(Number(e.target.value))}
          className="w-full accent-[hsl(var(--primary))]"
        />
      </label>
      <div className="mb-3 rounded-xl bg-white/5 p-2 text-[10px] text-white/60">
        {plan.segments.length} مقاطع · تعليقات {plan.captions ? "نعم" : "لا"} · انتقالات {plan.transitions ? "نعم" : "لا"}
      </div>
      <button
        onClick={() => onRun(reelTask(target, plan))}
        className="w-full rounded-xl bg-primary py-2 text-[12px] font-semibold text-primary-foreground"
      >
        توليد الآن
      </button>
    </PanelSection>
  );
}

/* ---------- Prompt tab ---------- */
function PromptTab({
  target, onRun,
}: { target: StudioTarget; onRun: (tasks: import("../../engine/studio/types").StudioTaskInput[]) => void }) {
  const [text, setText] = useState("");
  return (
    <PanelSection title="مساحة الأوامر اللغوية">
      <textarea
        value={text} onChange={(e) => setText(e.target.value)}
        placeholder={'مثال: "اجعل الصورة أدفأ وأزل الأشخاص"'}
        rows={4}
        className="mb-2 w-full rounded-xl bg-white/5 p-2 text-[12px] text-white outline-none placeholder:text-white/40"
      />
      <div className="mb-2 flex flex-wrap gap-1 text-[10px] text-white/60">
        {["اجعل الصورة أدفأ", "أزل الأشخاص", "حسّن البشرة", "قلّل الضوضاء", "توليد هاشتاغات"].map((s) => (
          <button key={s} onClick={() => setText(s)} className="glass-chip rounded-full px-2 py-1">{s}</button>
        ))}
      </div>
      <button
        disabled={!text.trim()}
        onClick={() => onRun(promptToTasks(text.trim(), [target]))}
        className="w-full rounded-xl bg-primary py-2 text-[12px] font-semibold text-primary-foreground disabled:opacity-40"
      >
        تنفيذ
      </button>
    </PanelSection>
  );
}

/* ---------- Templates tab ---------- */
function TemplatesTab() {
  const [items, setItems] = useState<Template[]>(() => Templates.list());
  const [name, setName] = useState("");
  const [kind, setKind] = useState<TemplateKind>("photo-style");
  const refresh = () => setItems(Templates.list());
  return (
    <>
      <PanelSection title="حفظ قالب جديد">
        <div className="flex flex-col gap-2">
          <input
            value={name} onChange={(e) => setName(e.target.value)}
            placeholder="اسم القالب"
            className="rounded-xl bg-white/5 px-2 py-1.5 text-[12px] text-white outline-none placeholder:text-white/40"
          />
          <select
            value={kind} onChange={(e) => setKind(e.target.value as TemplateKind)}
            className="rounded-xl bg-white/5 px-2 py-1.5 text-[12px] text-white outline-none"
          >
            <option value="photo-style">أسلوب صور</option>
            <option value="video-style">أسلوب فيديو</option>
            <option value="lut-combo">مجموعة LUT</option>
            <option value="export-preset">إعداد تصدير</option>
            <option value="social-format">تنسيق اجتماعي</option>
          </select>
          <button
            disabled={!name.trim()}
            onClick={() => { Templates.save({ name: name.trim(), kind, tags: [], data: {} }); setName(""); refresh(); }}
            className="rounded-xl bg-primary py-2 text-[12px] font-semibold text-primary-foreground disabled:opacity-40"
          >
            حفظ القالب
          </button>
        </div>
      </PanelSection>
      <PanelSection title={`القوالب (${items.length})`}>
        <div className="flex flex-col gap-1">
          {items.length === 0 && <div className="text-[11px] text-white/40">لا يوجد قوالب بعد.</div>}
          {items.map((t) => (
            <div key={t.id} className="flex items-center justify-between rounded-xl bg-white/5 px-2 py-1.5 text-[11px]">
              <span className="truncate text-white/80">{t.name} <span className="text-white/40">· {t.kind}</span></span>
              <div className="flex items-center gap-1">
                <button aria-label={t.favorite ? "إزالة القالب من المفضلة" : "إضافة القالب إلى المفضلة"} onClick={() => { Templates.toggleFavorite(t.id); refresh(); }} className="rounded-full px-2 py-0.5 text-[10px] text-primary">{t.favorite ? "★" : "☆"}</button>
                <button aria-label={`حذف القالب ${t.name}`} onClick={() => { Templates.remove(t.id); refresh(); }} className="rounded-full px-2 py-0.5 text-[10px] text-red-400"><Trash2 className="h-3 w-3" /></button>
              </div>
            </div>
          ))}
        </div>
      </PanelSection>
    </>
  );
}

/* ---------- Assets tab ---------- */
function AssetsTab() {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<AssetKind | "all">("all");
  const [items, setItems] = useState(() => AssetLibrary.list());
  const refresh = () => setItems(AssetLibrary.list());
  const filtered = items.filter((a) => (kind === "all" || a.kind === kind) && (!q || a.name.toLowerCase().includes(q.toLowerCase()) || a.tags.some((t) => t.includes(q))));
  return (
    <>
      <PanelSection title="مكتبة الأصول">
        <div className="mb-2 flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث…" className="flex-1 rounded-xl bg-white/5 px-2 py-1.5 text-[12px] text-white outline-none placeholder:text-white/40" />
          <select value={kind} onChange={(e) => setKind(e.target.value as AssetKind | "all")} className="rounded-xl bg-white/5 px-2 py-1.5 text-[12px] text-white outline-none">
            <option value="all">الكل</option>
            <option value="preset">Presets</option>
            <option value="lut">LUTs</option>
            <option value="template">Templates</option>
            <option value="caption">Captions</option>
            <option value="music">Music</option>
            <option value="thumbnail">Thumbnails</option>
          </select>
        </div>
        <button
          onClick={() => { AssetLibrary.add({ kind: "caption", name: `Caption ${items.length + 1}`, tags: ["ai"], payload: { text: "" } }); refresh(); }}
          className="mb-2 w-full rounded-xl bg-white/10 py-1.5 text-[11px] font-semibold text-white/80"
        >
          + إضافة مثال
        </button>
        <div className="flex flex-col gap-1">
          {filtered.length === 0 && <div className="text-[11px] text-white/40">لا توجد أصول.</div>}
          {filtered.map((a) => (
            <div key={a.id} className="flex items-center justify-between rounded-xl bg-white/5 px-2 py-1.5 text-[11px]">
              <span className="truncate text-white/80">{a.name} <span className="text-white/40">· {a.kind}</span></span>
              <div className="flex items-center gap-1">
                <button aria-label={a.favorite ? "إزالة الأصل من المفضلة" : "إضافة الأصل إلى المفضلة"} onClick={() => { AssetLibrary.toggleFavorite(a.id); refresh(); }} className="rounded-full px-2 py-0.5 text-[10px] text-primary">{a.favorite ? "★" : "☆"}</button>
                <button aria-label={`حذف الأصل ${a.name}`} onClick={() => { AssetLibrary.remove(a.id); refresh(); }} className="rounded-full px-2 py-0.5 text-[10px] text-red-400"><Trash2 className="h-3 w-3" /></button>
              </div>
            </div>
          ))}
        </div>
      </PanelSection>
    </>
  );
}

/* ---------- Queue tab ---------- */
function QueueTab({
  jobs, onCancel, onRetry, onRemove, onPause, onResume,
}: {
  jobs: import("../../engine/export/CaptureQueue").Job[];
  onCancel: (id: string) => void; onRetry: (id: string) => void; onRemove: (id: string) => void;
  onPause: () => void; onResume: () => void;
}) {
  return (
    <PanelSection title={`طابور المهام (${jobs.length})`}>
      <div className="mb-2 flex gap-2">
        <button onClick={onPause} aria-label="إيقاف الطابور مؤقتًا" className="glass-chip flex-1 rounded-xl py-1.5 text-[11px] text-white/80"><Pause className="mx-auto h-3.5 w-3.5" /></button>
        <button onClick={onResume} aria-label="استئناف الطابور" className="glass-chip flex-1 rounded-xl py-1.5 text-[11px] text-white/80"><Play  className="mx-auto h-3.5 w-3.5" /></button>
      </div>
      <div className="flex flex-col gap-1">
        {jobs.length === 0 && <div className="text-[11px] text-white/40">لا مهام نشطة.</div>}
        {jobs.map((j) => (
          <div key={j.id} aria-busy={j.status === "running"} className="rounded-xl bg-white/5 p-2 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="truncate text-white/80">{j.label}</span>
              <span role="status" className="inline-flex items-center gap-1 text-[10px] text-white/40">
                {j.status === "running" && <LoaderCircle aria-hidden="true" className="h-3 w-3 animate-spin motion-reduce:animate-none" />}
                {{ pending: "بانتظار التنفيذ…", running: "جارٍ تنفيذ المهمة…", paused: "متوقفة مؤقتًا", done: "اكتملت المهمة", error: "تعذر تنفيذ المهمة", cancelled: "أُلغيت المهمة" }[j.status]}
              </span>
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-primary transition-[width]" style={{ width: `${Math.round(j.progress * 100)}%` }} />
            </div>
            <div className="mt-1 flex justify-end gap-1">
              {j.status === "error" && (
                <button onClick={() => onRetry(j.id)} className="glass-chip rounded-full px-2 py-0.5 text-[10px]"><RotateCcw aria-hidden="true" className="inline h-3 w-3" /> إعادة المحاولة</button>
              )}
              {(j.status === "pending" || j.status === "running") && (
                <button aria-label="إلغاء المهمة" onClick={() => onCancel(j.id)} className="glass-chip rounded-full px-2 py-0.5 text-[10px] text-red-300"><X className="inline h-3 w-3" /></button>
              )}
              {(j.status === "done" || j.status === "cancelled" || j.status === "error") && (
                <button aria-label="إزالة المهمة من الطابور" onClick={() => onRemove(j.id)} className="glass-chip rounded-full px-2 py-0.5 text-[10px]"><Trash2 className="inline h-3 w-3" /></button>
              )}
            </div>
            {j.status === "error" && <div role="alert" className="mt-1 text-[10px] text-red-300">تعذر إكمال المهمة. اضغط «إعادة المحاولة» للمحاولة مجددًا.</div>}
          </div>
        ))}
      </div>
    </PanelSection>
  );
}
