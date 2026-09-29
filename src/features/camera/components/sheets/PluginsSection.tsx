import { useSyncExternalStore } from "react";
import { Section, Toggle } from "./Sheet";
import { pluginRegistry } from "../../engine/plugins/registry";

let snap = pluginRegistry.list().map((e) => ({ ...e }));
const subscribe = (fn: () => void) =>
  pluginRegistry.subscribe(() => { snap = pluginRegistry.list().map((e) => ({ ...e })); fn(); });
const get = () => snap;

/** Enable/disable installed plugins. */
export function PluginsSection() {
  const entries = useSyncExternalStore(subscribe, get, get);
  return (
    <Section title="الإضافات">
      <div className="space-y-2">
        {entries.length === 0 && <p className="text-xs text-white/50">لا توجد إضافات مثبتة.</p>}
        {entries.map((e) => (
          <div key={e.plugin.id}>
            <Toggle
              label={`${e.plugin.name} · v${e.plugin.version}`}
              value={e.enabled}
              onChange={(v) => pluginRegistry.setEnabled(e.plugin.id, v)}
            />
            {e.plugin.description && <p className="mt-1 px-1 text-[11px] text-white/45">{e.plugin.description}</p>}
            {e.error && <p className="mt-1 px-1 text-[11px] text-destructive">{e.error}</p>}
          </div>
        ))}
      </div>
    </Section>
  );
}
