// Milestone 6 — Developer-only dashboard.
// Rendered ONLY when featureFlags["devtools.dashboard"] is true (default:
// dev builds). Toggle at runtime with Ctrl+Shift+K.
import { useEffect, useState } from "react";
import { featureFlags, type FlagKey } from "./featureFlags";
import { logger, type LogEntry } from "./logger";
import { snapshot, type TelemetrySnapshot } from "./telemetry";
import { exportSettings, importSettings, resetSettings } from "./settingsRegistry";
import { capabilityMatrix, getCapabilities } from "./native/capabilities";
import { getCameraProvider } from "./native/camera/CameraProvider";

export function DeveloperDashboard() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"metrics" | "native" | "flags" | "logs" | "settings">("metrics");
  const [tick, setTick] = useState(0);
  const [flags, setFlags] = useState(featureFlags.all());

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === "K" || e.key === "k")) {
        if (featureFlags.is("devtools.dashboard")) setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    const u = featureFlags.subscribe(setFlags);
    return () => {
      window.removeEventListener("keydown", onKey);
      u();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  if (!featureFlags.is("devtools.dashboard") || !open) return null;

  const snap: TelemetrySnapshot = snapshot();
  const logs: LogEntry[] = logger.snapshot().slice(-80).reverse();

  return (
    <div
      role="dialog"
      aria-label="Developer dashboard"
      className="fixed inset-x-2 bottom-2 top-2 z-[100] flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-black/90 text-xs text-white shadow-2xl backdrop-blur-xl md:inset-auto md:right-4 md:top-4 md:h-[80vh] md:w-[420px]"
      data-tick={tick}
    >
      <header className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <div className="flex gap-1">
          {(["metrics", "native", "flags", "logs", "settings"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`rounded-full px-2 py-1 text-[10px] uppercase tracking-widest ${tab === k ? "bg-primary text-primary-foreground" : "text-white/60 hover:text-white"}`}
            >
              {k}
            </button>
          ))}
        </div>
        <button
          onClick={() => setOpen(false)}
          aria-label="Close dashboard"
          className="text-white/50 hover:text-white"
        >
          ×
        </button>
      </header>

      <div className="flex-1 overflow-auto p-3">
        {tab === "metrics" && (
          <div className="space-y-3">
            <Row k="Uptime" v={`${(snap.uptimeMs / 1000).toFixed(0)} s`} />
            <Row k="Memory" v={snap.memoryMB ? `${snap.memoryMB.toFixed(1)} MB` : "n/a"} />
            <Section title="Counters">
              {Object.entries(snap.counters).length === 0 ? (
                <Empty />
              ) : (
                Object.entries(snap.counters).map(([k, v]) => <Row key={k} k={k} v={String(v)} />)
              )}
            </Section>
            <Section title="Timings (avg / p95)">
              {Object.entries(snap.timings).length === 0 ? (
                <Empty />
              ) : (
                Object.entries(snap.timings).map(([k, t]) => (
                  <Row
                    key={k}
                    k={k}
                    v={`${t.avg.toFixed(1)} / ${t.p95.toFixed(1)} ms · n=${t.count}`}
                  />
                ))
              )}
            </Section>
          </div>
        )}

        {tab === "native" && (
          <div className="space-y-3">
            <Row k="Platform" v={getCapabilities(true).platform} />
            <Row k="Native shell" v={getCapabilities().isNative ? "yes" : "no (browser)"} />
            <Row k="Camera provider" v={getCameraProvider().info.label} />
            <Section title="Capabilities">
              {capabilityMatrix().map((c) => (
                <Row
                  key={c.feature}
                  k={c.feature}
                  v={c.supported ? "native" : `fallback: ${c.fallback}`}
                />
              ))}
            </Section>
          </div>
        )}

        {tab === "flags" && (
          <ul className="space-y-1">
            {(Object.keys(flags) as FlagKey[]).map((k) => (
              <li
                key={k}
                className="flex items-center justify-between rounded-md px-2 py-1 hover:bg-white/5"
              >
                <span className="font-mono text-[11px]">{k}</span>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={flags[k]}
                    onChange={(e) => featureFlags.set(k, e.target.checked)}
                  />
                </label>
              </li>
            ))}
            <li className="pt-2">
              <button
                onClick={() => featureFlags.reset()}
                className="rounded-md border border-white/10 px-2 py-1 hover:bg-white/10"
              >
                Reset flags
              </button>
            </li>
          </ul>
        )}

        {tab === "logs" && (
          <ul className="space-y-1 font-mono text-[10px]">
            {logs.length === 0 ? (
              <Empty />
            ) : (
              logs.map((e, i) => (
                <li key={i} className="rounded-md bg-white/5 px-2 py-1">
                  <span
                    className={
                      e.level === "error"
                        ? "text-red-400"
                        : e.level === "warn"
                          ? "text-amber-300"
                          : e.level === "info"
                            ? "text-sky-300"
                            : "text-white/50"
                    }
                  >
                    {e.level.toUpperCase()}
                  </span>
                  <span className="mx-1 text-white/40">[{e.channel}]</span>
                  <span>{e.message}</span>
                </li>
              ))
            )}
          </ul>
        )}

        {tab === "settings" && (
          <div className="space-y-2">
            <button
              onClick={() => {
                const snap = exportSettings();
                const blob = new Blob([JSON.stringify(snap, null, 2)], {
                  type: "application/json",
                });
                const a = document.createElement("a");
                a.href = URL.createObjectURL(blob);
                a.download = `cineai-settings-${new Date().toISOString()}.json`;
                a.click();
              }}
              className="w-full rounded-md border border-white/10 px-2 py-1 hover:bg-white/10"
            >
              Export settings
            </button>
            <label className="block w-full rounded-md border border-white/10 px-2 py-1 hover:bg-white/10">
              <span className="cursor-pointer">Import settings…</span>
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    importSettings(JSON.parse(await f.text()));
                  } catch {
                    /* ignore */
                  }
                }}
              />
            </label>
            <button
              onClick={() => resetSettings()}
              className="w-full rounded-md border border-red-500/30 px-2 py-1 text-red-300 hover:bg-red-500/10"
            >
              Reset all settings
            </button>
          </div>
        )}
      </div>

      <footer className="border-t border-white/10 px-3 py-1 text-[10px] text-white/40">
        Ctrl+Shift+K to toggle · dev-only
      </footer>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-white/60">{k}</span>
      <span className="tabular-nums text-primary">{v}</span>
    </div>
  );
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-[10px] uppercase tracking-widest text-white/40">{title}</div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}
function Empty() {
  return <div className="text-white/30">— empty —</div>;
}
