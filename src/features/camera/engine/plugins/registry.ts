// Wave C4 — Plugin architecture. Plugins extend the app without touching core
// code: they can contribute filter suggesters, pipeline hooks and commands.
import goldenHourImg from "@/assets/plugin-golden-hour.jpg";
import nightContrastImg from "@/assets/plugin-night-contrast.jpg";
import smartArchiveImg from "@/assets/plugin-smart-archive.jpg";
import type { SceneReport, SceneTag } from "../computational/types";
import { GalleryStore } from "../gallery/store";
import { getShootContext, PHASE_LABEL } from "../filters/context";
import { getMode } from "../../constants/modes";

export type PluginSuggester = (r: SceneReport) => { id: string; score: number; reason: SceneTag }[];
export type PluginCommand = { id: string; label: string; run: () => void | Promise<void> };

/** What a plugin sees when a shot lands. Mirrors the app's Capture shape. */
export type PluginCapture = {
  id: string;
  type: "photo" | "video";
  mode: string;
  filter: string;
  blob: Blob;
  createdAt: number;
};

export type CineAIPlugin = {
  id: string;
  name: string;
  version: string;
  description?: string;
  image?: string;
  author?: string;
  suggestFilters?: PluginSuggester;
  onCapture?: (c: PluginCapture) => void | Promise<void>;
  commands?: PluginCommand[];
  setup?: () => void | (() => void);
};

type Entry = { plugin: CineAIPlugin; enabled: boolean; teardown?: () => void; error?: string };
const KEY = "cineai:plugins:disabled";

class PluginRegistry {
  private entries = new Map<string, Entry>();
  private listeners = new Set<() => void>();
  private disabled = new Set<string>();

  restorePreferences() {
    if (typeof window === "undefined") return;
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem(KEY) || "[]");
      if (!Array.isArray(saved) || !saved.every((id) => typeof id === "string")) return;
      this.disabled = new Set(saved);
      for (const entry of this.entries.values()) {
        const enabled = !this.disabled.has(entry.plugin.id);
        if (entry.enabled === enabled) continue;
        entry.enabled = enabled;
        if (enabled) this.start(entry);
        else { entry.teardown?.(); entry.teardown = undefined; }
      }
      this.emit();
    } catch { /* Storage can be unavailable or contain invalid data. */ }
  }

  register(plugin: CineAIPlugin) {
    if (this.entries.has(plugin.id)) return;
    const entry: Entry = { plugin, enabled: !this.disabled.has(plugin.id) };
    this.entries.set(plugin.id, entry);
    if (entry.enabled) this.start(entry);
    this.emit();
  }

  setEnabled(id: string, enabled: boolean) {
    const e = this.entries.get(id);
    if (!e || e.enabled === enabled) return;
    e.enabled = enabled;
    if (enabled) { this.disabled.delete(id); this.start(e); }
    else { this.disabled.add(id); e.teardown?.(); e.teardown = undefined; }
    try { localStorage.setItem(KEY, JSON.stringify([...this.disabled])); } catch { /* ignore */ }
    this.emit();
  }

  private start(e: Entry) {
    try { const t = e.plugin.setup?.(); if (typeof t === "function") e.teardown = t; e.error = undefined; }
    catch (err) { e.error = String(err); e.enabled = false; }
  }

  list() { return [...this.entries.values()]; }
  private active() { return this.list().filter((e) => e.enabled).map((e) => e.plugin); }
  filterSuggesters() { return this.active().flatMap((p) => (p.suggestFilters ? [p.suggestFilters] : [])); }
  commands() { return this.active().flatMap((p) => p.commands ?? []); }
  async notifyCapture(c: PluginCapture) {
    await Promise.allSettled(this.active().map((p) => p.onCapture?.(c)));
  }
  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private emit() { this.listeners.forEach((l) => l()); }
}

export const pluginRegistry = new PluginRegistry();

// Built-in example plugin: boosts film looks for warm golden-hour scenes.
pluginRegistry.register({
  id: "builtin.golden-hour",
  name: "الساعة الذهبية",
  version: "1.0.0",
  description: "يكتشف مشاهد الغروب ويقترح أفلامًا دافئة مثل Portra لإبراز الضوء الذهبي.",
  image: goldenHourImg,
  author: "CineAI",
  suggestFilters: (r) => ((r.tags.sunset ?? 0) > 0.3 ? [{ id: "portra", score: 0.95, reason: "sunset" }] : []),
});

// Demo plugin #2: high-contrast night look for dark scenes.
pluginRegistry.register({
  id: "builtin.night-contrast",
  name: "ليل بتباين عالٍ",
  version: "1.0.0",
  description: "عند التصوير في الإضاءة المنخفضة يقترح مظهرًا ليليًا دراميًا بأسود عميق وتباين قوي (نوار وAI ليلي).",
  image: nightContrastImg,
  author: "CineAI",
  suggestFilters: (r) => {
    const night = Math.max(r.tags.night ?? 0, r.lowLight ? 0.6 : 0);
    return night > 0.3
      ? [{ id: "noir", score: 0.97, reason: "night" }, { id: "ai-night", score: 0.9, reason: "night" }]
      : [];
  },
});

// Built-in plugin #3: files every shot into the gallery library automatically.
// Uses the capture hook (not just filter suggestions) so plugins can act on
// shots after they land, and contributes a command the user can run.
pluginRegistry.register({
  id: "builtin.smart-archive",
  name: "أرشيف ذكي",
  version: "1.0.0",
  description: "يوسّم كل لقطة تلقائيًا بوضع التصوير والفلتر ووقت اليوم، فيسهل البحث عنها في المعرض لاحقًا.",
  image: smartArchiveImg,
  author: "CineAI",
  onCapture: (c) => {
    GalleryStore.addTag(c.id, getMode(c.mode).label);
    GalleryStore.addTag(c.id, c.filter);
    GalleryStore.addTag(c.id, PHASE_LABEL[getShootContext().phase]);
  },
  commands: [
    {
      id: "smart-archive.export-tags",
      label: "تصدير وسوم المعرض (JSON)",
      run: () => {
        const blob = new Blob([JSON.stringify(GalleryStore.all(), null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `cineai-gallery-tags-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
    },
  ],
});
