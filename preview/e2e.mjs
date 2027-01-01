// Run the built app in isolation. Each target has its own in-memory database.
import { createApp } from "../server/app.ts";
import fastifyStatic from "@fastify/static";
import { resolve } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
const targets = process.argv.slice(2);
for (const project of targets.length ? targets : ["desktop", "mobile"]) {
  if (!["desktop", "mobile"].includes(project))
    throw Error("Expected desktop or mobile");
  const app = await createApp();
  try {
    await app.register(fastifyStatic, { root: resolve("dist") });
    const baseURL = await app.listen({ host: "127.0.0.1", port: 0 });
    const child = spawn(
      process.execPath,
      [
        "node_modules/@playwright/test/cli.js",
        "test",
        "--config",
        "preview/isolated.config.ts",
        "--workers=1",
        "--reporter=list",
        "--project=" + project,
        "economy",
        "portraits",
        "wardrobe",
      ],
      { env: { ...process.env, EMBER_TEST_URL: baseURL }, stdio: "inherit" },
    );
    const [code] = await once(child, "close");
    if (code !== 0) process.exitCode = code || 1;
  } finally {
    await app.close();
  }
}
