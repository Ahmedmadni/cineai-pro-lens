import { createFileRoute, Link } from "@tanstack/react-router";
import { useSyncExternalStore } from "react";
import { ArrowRight, Puzzle } from "lucide-react";
import { pluginRegistry } from "@/features/camera/engine/plugins/registry";

let snap = pluginRegistry.list().map((e) => ({ ...e }));
const subscribe = (fn: () => void) =>
  pluginRegistry.subscribe(() => { snap = pluginRegistry.list().map((e) => ({ ...e })); fn(); });
const get = () => snap;

export const Route = createFileRoute("/plugins")({
  head: () => ({
    meta: [
      { title: "الإضافات — CineAI Camera Pro" },
      { name: "description", content: "تصفح إضافات CineAI Camera Pro وفعّلها أو عطّلها لتوسيع قدرات الكاميرا." },
      { property: "og:title", content: "الإضافات — CineAI Camera Pro" },
      { property: "og:description", content: "كل إضافات الكاميرا مع وصفها وصورها وخيار التفعيل." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PluginsPage,
});

function PluginsPage() {
  const entries = useSyncExternalStore(subscribe, get, get);
  return (
    <div dir="rtl" className="min-h-screen bg-black text-white">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-white/10 bg-black/80 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
        <Link to="/" aria-label="رجوع للكاميرا" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
          <ArrowRight className="h-5 w-5" />
        </Link>
        <h1 className="text-lg font-semibold">الإضافات</h1>
        <span className="ms-auto text-xs text-white/50">{entries.length} إضافة</span>
      </header>
      <main className="mx-auto grid max-w-3xl gap-4 p-4 sm:grid-cols-2">
        {entries.length === 0 && <p className="text-sm text-white/50">لا توجد إضافات مثبتة.</p>}
        {entries.map((e) => (
          <article key={e.plugin.id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 [contain-intrinsic-size:auto_380px] [content-visibility:auto]">
            {e.plugin.image ? (
              <img src={e.plugin.image} alt={e.plugin.name} loading="lazy" decoding="async" width={992} height={672} className="aspect-[3/2] w-full object-cover" />
            ) : (
              <div className="grid aspect-[3/2] place-items-center bg-white/5"><Puzzle className="h-10 w-10 text-white/40" /></div>
            )}
            <div className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">{e.plugin.name}</h2>
                <button
                  role="switch" aria-checked={e.enabled} aria-label={`تفعيل ${e.plugin.name}`}
                  onClick={() => pluginRegistry.setEnabled(e.plugin.id, !e.enabled)}
                  className={`relative h-6 w-11 rounded-full transition ${e.enabled ? "bg-amber-400" : "bg-white/20"}`}
                >
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${e.enabled ? "right-0.5" : "right-[1.375rem]"}`} />
                </button>
              </div>
              <p className="text-xs text-white/50">v{e.plugin.version}{e.plugin.author ? ` · ${e.plugin.author}` : ""}</p>
              {e.plugin.description && <p className="text-sm text-white/75">{e.plugin.description}</p>}
              {e.enabled && e.plugin.commands && e.plugin.commands.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {e.plugin.commands.map((cmd) => (
                    <button
                      key={cmd.id}
                      onClick={() => void cmd.run()}
                      className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/85 transition hover:bg-white/20"
                    >
                      {cmd.label}
                    </button>
                  ))}
                </div>
              )}
              {e.error && <p className="text-xs text-destructive">{e.error}</p>}
            </div>
          </article>
        ))}
      </main>
    </div>
  );
}
