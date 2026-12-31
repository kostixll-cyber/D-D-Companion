import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { createApp } from "./app.js";
import files from "@fastify/static";
import { resolve } from "node:path";
const invite = process.argv.includes("--invite-owner")
  ? randomBytes(32).toString("hex")
  : undefined;
const app = await createApp(
  process.env.DATA_DIR ?? ".data",
  process.env.DATABASE_URL,
  invite
    ? { invite }
    : process.env.ADMIN_LOGIN
      ? {
          login: process.env.ADMIN_LOGIN,
          password: process.env.ADMIN_PASSWORD ?? "",
        }
      : undefined,
);
if (process.argv.includes("--static"))
  await app.register(files, { root: resolve("dist") });
console.log(
  await app.listen({
    host: process.env.APP_HOST ?? "127.0.0.1",
    port: Number(process.env.PORT ?? 3001),
  }),
);
if (invite) {
  const file = resolve(homedir(), "MyDungeon-owner.html");
  const port = Number(process.env.PORT ?? 3001);
  await writeFile(
    file,
    `<!doctype html><meta charset="utf-8"><title>MyDungeon</title><a href="http://127.0.0.1:${port}/#owner=${invite}">Создать аккаунт владельца MyDungeon</a>`,
    { mode: 0o600 },
  );
}
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => app.close());
if (process.argv.includes("--dev")) {
  const vite = await import("vite");
  await (await vite.createServer()).listen();
}
