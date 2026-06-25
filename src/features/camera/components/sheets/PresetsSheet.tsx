import { useState } from "react";
import { Trash2, Plus, Check } from "lucide-react";
import { Sheet, Section } from "./Sheet";
import type { Preset } from "../../types";

type Props = {
  onClose: () => void;
  presets: Preset[];
  onSave: (name: string) => void;
  onApply: (p: Preset) => void;
  onDelete: (id: string) => void;
};

export function PresetsSheet({ onClose, presets, onSave, onApply, onDelete }: Props) {
  const [name, setName] = useState("");

  return (
    <Sheet title="الإعدادات المحفوظة" onClose={onClose}>
      <Section title="إضافة إعداد حالي">
        <div className="flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="اسم الإعداد (مثل: غروب سينمائي)"
            className="flex-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm placeholder:text-white/40"
          />
          <button
            onClick={() => { if (name.trim()) { onSave(name.trim()); setName(""); } }}
            className="grid place-items-center rounded-xl bg-primary px-3 text-primary-foreground"
            aria-label="حفظ"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
      </Section>

      <Section title={`الإعدادات (${presets.length})`}>
        {presets.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-white/40">
            لم تُحفظ إعدادات بعد. خصّص الكاميرا ثم احفظ ملفك الشخصي.
          </p>
        ) : (
          <div className="space-y-2">
            {presets.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{p.name}</p>
                  <p className="text-[11px] text-white/50">
                    {p.mode} · {p.resolution.toUpperCase()} · {p.fps}fps · {(p.bitrate / 1_000_000).toFixed(0)}Mbps · {p.filterId}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button onClick={() => onApply(p)} className="grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground" aria-label="تطبيق">
                    <Check className="h-4 w-4" />
                  </button>
                  <button onClick={() => onDelete(p.id)} className="grid h-9 w-9 place-items-center rounded-full bg-destructive/80" aria-label="حذف">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>
    </Sheet>
  );
}
