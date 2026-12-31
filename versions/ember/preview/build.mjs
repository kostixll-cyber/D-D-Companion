// Run from the project root. This viewer never loads API clients or server data.
import { build } from "vite";
import { resolve } from "node:path";
import { writeFile, mkdir } from "node:fs/promises";
const result = await build({
  configFile: false,
  logLevel: "error",
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  esbuild: { jsx: "automatic" },
  build: {
    write: false,
    minify: "esbuild",
    lib: {
      entry: resolve("preview/forge.tsx"),
      formats: ["iife"],
      name: "Preview",
    },
  },
});
const { output } = Array.isArray(result) ? result[0] : result;
const css = output.find(
  (t) => t.type === "asset" && t.fileName.endsWith(".css"),
).source;
const code = output
  .find((t) => t.type === "chunk")
  .code.replaceAll("</script", "<\\/script");
await mkdir(".test-data", { recursive: true });
await writeFile(
  ".test-data/MyDungeon-Ember.html",
  `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline';style-src 'unsafe-inline';font-src data:"><title>MyDungeon · Угли</title><style>${css}</style><body><div id="root"></div><script>${code}</script></body></html>`,
);
