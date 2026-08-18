/**
 * Static shell generator for the Android (Capacitor) build.
 *
 * The Android app ships as a fully offline WebView bundle, so `dist/client`
 * needs real HTML files. The SSR worker produced by `vite build` is executed
 * once per route here and its HTML is written next to the client assets.
 *
 * Usage: node scripts/prerender-static.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolve(import.meta.dirname, "..");
const serverEntry = join(root, "dist/server/index.mjs");
const clientDir = join(root, "dist/client");

/** Routes materialised as static HTML inside the APK. */
const ROUTES = ["/", "/camera"];

if (!existsSync(serverEntry)) {
  console.error("[android] dist/server/index.mjs missing — run `vite build` first.");
  process.exit(1);
}

const mod = await import(pathToFileURL(serverEntry).href);
const handler = mod.default;

if (!handler || typeof handler.fetch !== "function") {
  console.error("[android] server bundle does not expose a fetch handler.");
  process.exit(1);
}

const env = {};
const ctx = { waitUntil() {}, passThroughOnException() {} };

for (const route of ROUTES) {
  const res = await handler.fetch(new Request(`http://localhost${route}`), env, ctx);
  if (res.status !== 200) {
    console.error(`[android] ${route} rendered with status ${res.status}`);
    process.exit(1);
  }
  const html = await res.text();
  const outFile = route === "/" ? join(clientDir, "index.html") : join(clientDir, route, "index.html");
  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, html, "utf8");
  console.log(`[android] wrote ${outFile.replace(root + "/", "")} (${html.length} bytes)`);
}

console.log("[android] static shell ready in dist/client");
