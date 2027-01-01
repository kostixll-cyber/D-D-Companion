import { accounts, type Seed } from "./accounts.js";
import Fastify from "fastify";
import { Server } from "socket.io";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { mkdir } from "node:fs/promises";
import { party, type State } from "../src/model.js";
import type { IncomingMessage } from "node:http";

export async function createApp(
  dataDir?: string,
  url?: string,
  seed?: Seed,
  lan?: {
    authorize: (request: IncomingMessage) => boolean;
    owner: (exists: boolean) => void;
  },
) {
  const app = Fastify({
    trustProxy:
      process.env.BEHIND_CADDY === "1"
        ? (_address: string, hop: number) => hop === 0
        : false,
    ajv: { customOptions: { coerceTypes: false } },
  });
  if (dataDir && !url) await mkdir(dataDir, { recursive: true });
  const db = url
    ? new pg.Client({ connectionString: url })
    : new PGlite(dataDir);
  if (db instanceof pg.Client) await db.connect();
  const query = async (sql: string, args: unknown[] = []) =>
    db instanceof pg.Client
      ? (await db.query(sql, args)).rows
      : (await db.query(sql, args)).rows;
  await query(
    "CREATE TABLE IF NOT EXISTS demo_room (id int primary key, snapshot jsonb not null)",
  );
  await query("INSERT INTO demo_room VALUES(1,$1) ON CONFLICT DO NOTHING", [
    JSON.stringify({ version: 0, heroes: party, events: [] }),
  ]);
  async function read(lock = false): Promise<State> {
    const [row] = await query(
      "SELECT snapshot FROM demo_room WHERE id=1" + (lock ? " FOR UPDATE" : ""),
    );
    return (row as { snapshot: State }).snapshot;
  }
  const io = new Server(app.server, {
    pingInterval: 5000,
    pingTimeout: 4000,
    ...(lan && {
      transports: ["websocket"] as ["websocket"],
      allowRequest: (
        req: IncomingMessage,
        done: (err: string | null, ok: boolean) => void,
      ) => done(null, lan.authorize(req)),
    }),
  });
  const demo = process.env.DISABLE_DEMO !== "1";
  if (!demo) io.use((_, next) => next(new Error("Demo disabled")));
  io.on("connection", (socket) => {
    pending
      .then(() => read())
      .then((state) => socket.emit("state", state))
      .catch(() => socket.disconnect());
  });
  app.addHook("preClose", async () => {
    io.disconnectSockets(true);
    await io.close();
  });
  app.addHook("onClose", async () => {
    if (db instanceof pg.Client) await db.end();
    else await db.close();
  });

  // One connection per local demo instance. Serialize writers across awaits.
  let pending = Promise.resolve();
  async function run<T>(fn: () => Promise<T>) {
    const op = pending.then(fn);
    pending = op.then(
      () => {},
      () => {},
    );
    return op;
  }
  await accounts(app, query, run, io, seed, lan?.owner);
  app.get("/api/health", async () => {
    await query("SELECT 1");
    return { ok: true };
  });
  if (!demo) return app;
  app.get("/api/state", async () => pending.then(() => read()));
  app.post<{ Body: { id: string; heroId: string; delta: number } }>(
    "/api/hp",
    {
      schema: {
        body: {
          type: "object",
          required: ["id", "heroId", "delta"],
          properties: {
            id: { type: "string", format: "uuid" },
            heroId: { type: "string" },
            delta: {
              type: "integer",
              minimum: -999,
              maximum: 999,
              not: { const: 0 },
            },
          },
        },
      },
    },
    async (req, reply) => {
      const { id, heroId, delta } = req.body;
      const op = pending.then(async () => {
        await query("BEGIN");
        try {
          const state = await read(true);
          const hero = state.heroes.find((h) => h.id === heroId);
          const fresh = !state.events.some((e) => e.id === id);
          if (hero && fresh) {
            const old = hero.hp;
            hero.hp = Math.max(0, Math.min(hero.maxHp, old + delta));
            state.version++;
            state.events.unshift({
              id,
              at: new Date().toISOString(),
              delta,
              text:
                hero.name +
                " · " +
                Math.abs(hero.hp - old) +
                (delta < 0 ? " урона" : " лечения"),
            });
            await query("UPDATE demo_room SET snapshot=$1 WHERE id=1", [
              JSON.stringify(state),
            ]);
          }
          await query("COMMIT");
          if (!hero) return null;
          if (fresh) io.emit("state", state);
          return state;
        } catch (e) {
          await query("ROLLBACK");
          throw e;
        }
      });
      pending = op.then(
        () => {},
        () => {},
      );
      return (await op) ?? reply.code(404).send({ error: "Герой не найден" });
    },
  );
  return app;
}
