// Milestone 6 — Categorized settings registry with export/import/reset.
// Bridges the existing useSettingsStore (localStorage-backed) with a stable
// external contract for backup, migration and enterprise provisioning.

import { logger } from "./logger";

export type SettingsCategory =
  | "camera"
  | "video"
  | "audio"
  | "ai"
  | "color"
  | "lut"
  | "performance"
  | "accessibility"
  | "storage"
  | "privacy"
  | "developer";

export type SettingsSnapshot = {
  version: 1;
  exportedAt: string;
  app: "cineai-camera-pro";
  data: Record<string, unknown>;
};

const KEYS = [
  "cineai:settings:v1",
  "cineai:presets:v1",
  "cineai:ff:v1",
  "cineai:lut:store:v1",
  "cineai:studio:templates:v1",
  "cineai:studio:assets:v1",
];

export function exportSettings(): SettingsSnapshot {
  const data: Record<string, unknown> = {};
  if (typeof window !== "undefined") {
    for (const k of KEYS) {
      try {
        const raw = localStorage.getItem(k);
        if (raw != null) data[k] = JSON.parse(raw);
      } catch {
        /* skip */
      }
    }
  }
  return { version: 1, exportedAt: new Date().toISOString(), app: "cineai-camera-pro", data };
}

export function importSettings(snapshot: SettingsSnapshot): { ok: boolean; imported: number } {
  if (typeof window === "undefined") return { ok: false, imported: 0 };
  if (!snapshot || snapshot.app !== "cineai-camera-pro" || snapshot.version !== 1) {
    logger.warn("app", "settings import rejected", { snapshot: !!snapshot });
    return { ok: false, imported: 0 };
  }
  let n = 0;
  for (const [k, v] of Object.entries(snapshot.data ?? {})) {
    if (!KEYS.includes(k)) continue;
    try {
      localStorage.setItem(k, JSON.stringify(v));
      n++;
    } catch {
      /* skip */
    }
  }
  logger.info("app", `settings imported (${n} keys)`);
  return { ok: true, imported: n };
}

export function resetSettings() {
  if (typeof window === "undefined") return;
  for (const k of KEYS) {
    try {
      localStorage.removeItem(k);
    } catch {
      /* skip */
    }
  }
  logger.info("app", "settings reset");
}

export const SETTINGS_CATEGORIES: SettingsCategory[] = [
  "camera",
  "video",
  "audio",
  "ai",
  "color",
  "lut",
  "performance",
  "accessibility",
  "storage",
  "privacy",
  "developer",
];
