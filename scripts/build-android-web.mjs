// Build Android separately from the hosted Cloudflare worker.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const run = (script, args, env = process.env) => {
  const result = spawnSync(process.execPath, [resolve(root, script), ...args], {
    cwd: root, env, stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
};

run("node_modules/vite/bin/vite.js", ["build"], { ...process.env, NITRO_PRESET: "node-server" });
run("scripts/prerender-static.mjs", []);
