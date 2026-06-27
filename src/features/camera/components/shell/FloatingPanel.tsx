import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

type Props = {
  title: string;
  icon?: React.ReactNode;
  orientation: "portrait" | "landscape";
  onClose: () => void;
  children: React.ReactNode;
};

/**
 * Adaptive glass floating panel.
 * - Portrait: bottom sheet with drag-to-close
 * - Landscape: right-edge drawer
 */
export function FloatingPanel({ title, icon, orientation, onClose, children }: Props) {
  const [dragY, setDragY] = useState(0);
  const startY = useRef<number | null>(null);
  const [enter, setEnter] = useState(false);

  useEffect(() => {
    requestAnimationFrame(() => setEnter(true));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const close = () => { setEnter(false); setTimeout(onClose, 180); };

  const isLandscape = orientation === "landscape";

  const onTouchStart = (e: React.TouchEvent) => { if (!isLandscape) startY.current = e.touches[0].clientY; };
  const onTouchMove = (e: React.TouchEvent) => {
    if (isLandscape || startY.current == null) return;
    const dy = e.touches[0].clientY - startY.current;
    if (dy > 0) setDragY(dy);
  };
  const onTouchEnd = () => {
    if (isLandscape) return;
    if (dragY > 110) close(); else setDragY(0);
    startY.current = null;
  };

  const transform = isLandscape
    ? (enter ? "translateX(0)" : "translateX(110%)")
    : `translateY(${enter ? dragY : 600}px)`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm transition-opacity"
      style={{ opacity: enter ? 1 : 0 }}
      onClick={close}
      dir="rtl"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        className={
          isLandscape
            ? "absolute inset-y-0 right-0 w-[min(420px,80vw)] border-l border-white/10 bg-zinc-950/90 backdrop-blur-2xl shadow-[0_0_60px_rgba(0,0,0,0.8)] transition-transform duration-200"
            : "absolute inset-x-0 bottom-0 max-h-[78vh] rounded-t-3xl border-t border-white/10 bg-zinc-950/95 backdrop-blur-2xl shadow-[0_-12px_40px_rgba(0,0,0,0.6)] transition-transform duration-200"
        }
        style={{ transform }}
      >
        {!isLandscape && (
          <div className="flex justify-center pt-2.5 pb-1">
            <span className="h-1.5 w-12 rounded-full bg-white/25" />
          </div>
        )}
        <div className="flex items-center justify-between px-5 pt-3 pb-2">
          <div className="flex items-center gap-2 text-white">
            {icon && <span className="grid h-7 w-7 place-items-center rounded-full bg-primary/15 text-primary">{icon}</span>}
            <h2 className="text-base font-bold">{title}</h2>
          </div>
          <button
            onClick={close}
            aria-label="إغلاق"
            className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[calc(78vh-60px)] overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2 text-white">
          {children}
        </div>
      </div>
    </div>
  );
}

export function PanelSection({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="mb-5">
      {title && <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-white/50">{title}</h3>}
      {children}
    </section>
  );
}

export function PanelChip({
  active, onClick, children,
}: { active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
        active
          ? "border-primary bg-primary text-primary-foreground shadow-[0_0_16px_rgba(212,166,74,0.35)]"
          : "border-white/15 bg-white/5 text-white/85 hover:bg-white/10"
      }`}
    >
      {children}
    </button>
  );
}

export function PanelRow({
  label, value, onChange, min, max, step, format,
}: {
  label: string; value: number; onChange: (v: number) => void;
  min: number; max: number; step: number; format?: (v: number) => string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 px-3.5 py-3">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="text-white/80">{label}</span>
        <span dir="ltr" className="font-bold tabular-nums text-primary">{format ? format(value) : value}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary"
      />
    </div>
  );
}

export function PanelToggle({
  label, value, onChange, icon,
}: { label: string; value: boolean; onChange: (v: boolean) => void; icon?: React.ReactNode }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3.5 py-3 active:scale-[0.99]"
    >
      <span className="flex items-center gap-2 text-sm text-white/90">
        {icon && <span className="text-primary">{icon}</span>}
        {label}
      </span>
      <span className={`relative h-6 w-11 rounded-full transition ${value ? "bg-primary" : "bg-white/20"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${value ? "right-0.5" : "right-[22px]"}`} />
      </span>
    </button>
  );
}
