import { spawnSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
for (const args of [
  ["node_modules/typescript/bin/tsc"],
  ["node_modules/vite/bin/vite.js", "build"],
  ["server/cache.mjs"],
]) {
  const child = spawnSync(process.execPath, args, {
    env: { ...process.env, VITE_DISABLE_DEMO: "1" },
    stdio: "inherit",
  });
  if (child.status !== 0) process.exit(child.status ?? 1);
}
await writeFile("dist/wifi-build.txt", "Ember Wi-Fi\n");
