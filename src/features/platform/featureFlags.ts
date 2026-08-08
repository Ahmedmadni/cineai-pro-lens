// Milestone 6 — Runtime feature flags.
// Flags are readable synchronously, mutable at runtime (no rebuild), and
// persisted to localStorage. Overridable via ?ff=key1,key2 or window.__FF.

import { logger } from "./logger";

export type FlagKey =
  | "ai.modules"
  | "ai.experimental"
  | "filters.experimental"
  | "tools.beta"
  | "plugins.enabled"
  | "recording.presets.extra"
  | "cloud.integrations"
  | "devtools.dashboard"
  | "devtools.diagnostics"
  | "i18n.autoDetect";

const DEFAULTS: Record<FlagKey, boolean> = {
  "ai.modules": true,
  "ai.experimental": false,
  "filters.experimental": false,
  "tools.beta": false,
  "plugins.enabled": true,
  "recording.presets.extra": true,
  "cloud.integrations": false,
  "devtools.dashboard": !import.meta.env?.PROD,
  "devtools.diagnostics": !import.meta.env?.PROD,
  "i18n.autoDetect": true,
};

const STORAGE_KEY = "cineai:ff:v1";

type Listener = (flags: Record<FlagKey, boolean>) => void;

class FlagsImpl {
  private flags: Record<FlagKey, boolean> = { ...DEFAULTS };
  private listeners = new Set<Listener>();

  constructor() {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) this.flags = { ...this.flags, ...JSON.parse(raw) };
    } catch {
      /* ignore */
    }
    try {
      const params = new URLSearchParams(window.location.search).get("ff");
      if (params)
        for (const k of params.split(",")) if (k in this.flags) this.flags[k as FlagKey] = true;
    } catch {
      /* ignore */
    }
    (window as unknown as { __FF?: unknown }).__FF = this;
  }

  is(key: FlagKey): boolean {
    return !!this.flags[key];
  }
  all(): Record<FlagKey, boolean> {
    return { ...this.flags };
  }
  set(key: FlagKey, value: boolean) {
    this.flags[key] = value;
    this.persist();
    logger.info("app", `feature flag ${key}=${value}`);
    this.emit();
  }
  reset() {
    this.flags = { ...DEFAULTS };
    this.persist();
    this.emit();
  }
  subscribe(l: Listener) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  private persist() {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.flags));
    } catch {
      /* ignore */
    }
  }
  private emit() {
    const snap = this.all();
    for (const l of this.listeners) {
      try {
        l(snap);
      } catch {
        /* ignore */
      }
    }
  }
}

export const featureFlags = new FlagsImpl();

export function isFlagEnabled(key: FlagKey): boolean {
  return featureFlags.is(key);
}
