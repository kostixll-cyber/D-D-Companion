// Run with Node 24 x64 on Windows after npm run build:wifi.
import { build } from "esbuild";
import { basename, dirname, join, resolve } from "node:path";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
assert(
  process.platform === "win32" &&
    process.arch === "x64" &&
    process.versions.node.startsWith("24."),
);
const out = resolve(process.argv[2] ?? ".test-data/Ember-WiFi");
await readFile("dist/wifi-build.txt");
await mkdir(out);
const copy = (from, to = from) => cp(from, join(out, to), { recursive: true });
await copy(process.execPath, "runtime/node.exe");
await copy(join(dirname(process.execPath), "LICENSE"), "runtime/LICENSE");
for (const path of [
  "dist",
  "public/bestiary.json",
  "Start.cmd",
  "docs/5e-database-LICENSE.md",
  "README.md",
  "docs/WiFi.md",
])
  await copy(path);
await writeFile(
  join(out, "START-HERE.txt"),
  "\uFEFF" +
    (await readFile("docs/WiFi.md", "utf8"))
      .split("## Запуск из исходников")[0]
      .replaceAll("\r\n", "\n")
      .replaceAll("\n", "\r\n"),
);
await build({
  entryPoints: ["server/wifi.mjs"],
  outfile: join(out, "server/host.mjs"),
  platform: "node",
  target: "node24",
  format: "esm",
  bundle: true,
  packages: "external",
});
const lock = JSON.parse(await readFile("package-lock.json", "utf8"));
for (const [path, meta] of Object.entries(lock.packages)) {
  if (!path || meta.dev || meta.optional) continue;
  assert(path.startsWith("node_modules/") && !path.includes(".."));
  if (path === "node_modules/lucide-react") {
    // The icons are compiled into dist. Keep the license without 5,000 source files.
    await copy(path + "/LICENSE");
    continue;
  }
  await cp(path, join(out, path), {
    recursive: true,
    filter: (f) => basename(f) !== "node_modules",
  });
}
console.log("Ready:", out);
