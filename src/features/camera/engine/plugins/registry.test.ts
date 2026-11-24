// Plugin registry contract: only enabled plugins may see captures or
// contribute commands, and the capture hook must reach every enabled plugin.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { pluginRegistry, type CineAIPlugin, type PluginCapture } from "./registry";
import { GalleryStore } from "../gallery/store";

// vitest runs in node, so provide the browser storage the gallery store needs.
const mem = new Map<string, string>();
const storage = {
  getItem: (k: string) => (mem.has(k) ? (mem.get(k) as string) : null),
  setItem: (k: string, v: string) => { mem.set(k, String(v)); },
  removeItem: (k: string) => { mem.delete(k); },
  clear: () => { mem.clear(); },
  key: (i: number) => [...mem.keys()][i] ?? null,
  get length() { return mem.size; },
};

function capture(id: string): PluginCapture {
  return { id, type: "photo", mode: "night", filter: "نوار", blob: new Blob(["x"]), createdAt: 0 };
}

const probe = (id: string, onCapture: (c: PluginCapture) => void): CineAIPlugin => ({
  id,
  name: id,
  version: "1.0.0",
  onCapture,
  commands: [{ id: `${id}.cmd`, label: id, run: () => {} }],
});

beforeEach(() => {
  vi.stubGlobal("localStorage", storage);
  mem.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("notifies every enabled plugin when a shot lands", async () => {
  const seen: string[] = [];
  pluginRegistry.register(probe("test.a", (c) => seen.push(c.id)));
  pluginRegistry.register(probe("test.b", (c) => seen.push(c.id)));
  await pluginRegistry.notifyCapture(capture("shot-1"));
  expect(seen).toEqual(["shot-1", "shot-1"]);
});

it("never notifies a disabled plugin", async () => {
  const seen: string[] = [];
  pluginRegistry.register(probe("test.off", (c) => seen.push(c.id)));
  pluginRegistry.setEnabled("test.off", false);
  await pluginRegistry.notifyCapture(capture("shot-2"));
  expect(seen).toEqual([]);
});

it("hides commands of disabled plugins and restores them when re-enabled", () => {
  pluginRegistry.register(probe("test.cmd", () => {}));
  expect(pluginRegistry.commands().some((c) => c.id === "test.cmd.cmd")).toBe(true);
  pluginRegistry.setEnabled("test.cmd", false);
  expect(pluginRegistry.commands().some((c) => c.id === "test.cmd.cmd")).toBe(false);
  pluginRegistry.setEnabled("test.cmd", true);
  expect(pluginRegistry.commands().some((c) => c.id === "test.cmd.cmd")).toBe(true);
});

it("keeps a plugin that throws in setup disabled and flagged", () => {
  pluginRegistry.register({
    id: "test.broken",
    name: "broken",
    version: "1.0.0",
    setup: () => {
      throw new Error("boom");
    },
  });
  const entry = pluginRegistry.list().find((e) => e.plugin.id === "test.broken");
  expect(entry?.enabled).toBe(false);
  expect(entry?.error).toContain("boom");
});

it("smart archive files a capture under mode and filter tags", async () => {
  await pluginRegistry.notifyCapture(capture("shot-3"));
  const tags = GalleryStore.get("shot-3").tags;
  expect(tags).toContain("ليلي");
  expect(tags).toContain("نوار");
});
