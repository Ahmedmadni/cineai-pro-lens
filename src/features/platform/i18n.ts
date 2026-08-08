// Milestone 6 — Minimal, dependency-free i18n runtime.
// Namespaces + pluralization + locale-aware date/number formatters.
// RTL/LTR direction resolved from locale tag.

import { useSyncExternalStore } from "react";

export type Locale = "en" | "es" | "fr" | "de" | "ar" | "he" | "ja" | "pt" | "zh";
export type Namespace = "common" | "camera" | "video" | "studio" | "errors";

type Dict = Record<Namespace, Record<string, string | { one: string; other: string }>>;

const EN: Dict = {
  common: { ok: "OK", cancel: "Cancel", retry: "Retry", loading: "Loading…", settings: "Settings" },
  camera: { capture: "Capture", record: "Record", stop: "Stop" },
  video: { export: "Export", timeline: "Timeline" },
  studio: { enhance: "Enhance", queue: "Queue" },
  errors: {
    generic: "Something went wrong.",
    permission: "Permission denied.",
    storage: "Not enough storage.",
    items: { one: "{{count}} item failed", other: "{{count}} items failed" },
  },
};

const CATALOG: Partial<Record<Locale, Dict>> = { en: EN };

const RTL_LOCALES: Locale[] = ["ar", "he"];

const STORAGE_KEY = "cineai:locale:v1";

const listeners = new Set<() => void>();
let current: Locale = "en";

function detect(): Locale {
  if (typeof navigator === "undefined") return "en";
  const raw = (navigator.language || "en").toLowerCase().slice(0, 2);
  return (["en", "es", "fr", "de", "ar", "he", "ja", "pt", "zh"] as Locale[]).includes(
    raw as Locale,
  )
    ? (raw as Locale)
    : "en";
}

export function initI18n(auto = true) {
  if (typeof window === "undefined") return;
  try {
    const stored = localStorage.getItem(STORAGE_KEY) as Locale | null;
    current = stored ?? (auto ? detect() : "en");
  } catch {
    current = "en";
  }
  document?.documentElement?.setAttribute("dir", RTL_LOCALES.includes(current) ? "rtl" : "ltr");
  document?.documentElement?.setAttribute("lang", current);
}

export function setLocale(l: Locale) {
  current = l;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
    document?.documentElement?.setAttribute("dir", RTL_LOCALES.includes(l) ? "rtl" : "ltr");
    document?.documentElement?.setAttribute("lang", l);
  }
  for (const cb of listeners) cb();
}

export function getLocale(): Locale {
  return current;
}

export function registerCatalog(locale: Locale, dict: Dict) {
  CATALOG[locale] = dict;
  for (const cb of listeners) cb();
}

function lookup(ns: Namespace, key: string): string | { one: string; other: string } | undefined {
  return CATALOG[current]?.[ns]?.[key] ?? EN[ns][key];
}

export function t(ns: Namespace, key: string, vars: Record<string, string | number> = {}): string {
  const raw = lookup(ns, key);
  const template =
    typeof raw === "string"
      ? raw
      : ((typeof vars.count === "number" && vars.count === 1 ? raw?.one : raw?.other) ?? key);
  return template.replace(/\{\{(\w+)\}\}/g, (_m, k: string) => String(vars[k] ?? ""));
}

export function formatNumber(n: number, opts?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(current, opts).format(n);
}
export function formatDate(d: Date | number, opts?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(current, opts).format(d);
}

export function useLocale(): Locale {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
    () => "en",
  );
}
