/** Create a self-contained Capacitor bundle from Nitro's current output layout. */
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const root = resolve(import.meta.dirname, "..");
const serverEntry = join(root, ".output/server/index.mjs");
const publicDir = join(root, ".output/public");
const clientDir = join(root, "dist/client");
const routes = ["/", "/camera", "/plugins"];

if (!existsSync(serverEntry) || !existsSync(publicDir)) {
  throw new Error("Missing Nitro output; run node scripts/build-android-web.mjs");
}

async function availablePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

async function render(fetchPage) {
  await rm(clientDir, { recursive: true, force: true });
  await mkdir(clientDir, { recursive: true });
  await cp(publicDir, clientDir, { recursive: true });
  for (const route of routes) {
    const res = await fetchPage(route);
    if (!res.ok) throw new Error(`[android] ${route} returned ${res.status}`);
    const html = await res.text();
    if (!/<html[\s>]/i.test(html) || !/<script\b/i.test(html)) {
      throw new Error(`[android] ${route} did not produce a hydrated HTML shell`);
    }
    const assets = [...html.matchAll(/(?:src|href)=["'](\/assets\/[^"'?#]+)["']/g)].map(match => match[1]);
    if (!assets.some(asset => asset.endsWith(".js"))) throw new Error(`[android] no local JS entry for ${route}`);
    for (const asset of assets) {
      if (!existsSync(join(clientDir, asset.slice(1)))) throw new Error(`[android] missing asset ${asset}`);
    }
    const out = route === "/" ? join(clientDir, "index.html") : join(clientDir, route.slice(1), "index.html");
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, html, "utf8");
    console.log(`[android] rendered ${route} (${html.length} bytes)`);
  }
}

// Nitro node-server runs a temporary loopback HTTP server only at build time.
// Keep a worker fallback for existing Cloudflare-style fetch bundles.
const isWorker = existsSync(join(root, ".output/server/wrangler.json"));
if (isWorker) {
  const { default: handler } = await import(pathToFileURL(serverEntry).href);
  if (typeof handler?.fetch !== "function") throw new Error("Nitro worker has no fetch handler");
  await render(route => handler.fetch(new Request(`http://localhost${route}`), {}, { waitUntil() {}, passThroughOnException() {} }));
} else {
  const port = await availablePort();
  const origin = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [serverEntry], {
    cwd: root, stdio: "inherit",
    env: { ...process.env, HOST: "127.0.0.1", NITRO_HOST: "127.0.0.1", PORT: String(port), NITRO_PORT: String(port) },
  });
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) {
      if (child.exitCode !== null) throw new Error("Nitro exited before prerender");
      try {
        await fetch(origin, { signal: AbortSignal.timeout(1000) });
        ready = true;
        break;
      } catch { await delay(200); }
    }
    if (!ready) throw new Error("Nitro prerender server unavailable");
    await render(route => fetch(origin + route, { signal: AbortSignal.timeout(15000) }));
  } finally {
    child.kill();
  }
}
console.log("[android] static shell and assets ready in dist/client");
