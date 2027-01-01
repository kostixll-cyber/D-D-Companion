import { xp, advance, growSlots } from "../src/progression.js";
import { randomInt } from "node:crypto";
import { saveLoadout, slotMax } from "../src/equipment.js";
import { classes } from "../src/rules.js";
import { exportScenario, importScenario } from "./scenario.js";
import { locations } from "./places.js";
import { setupDesk, deskSnapshot } from "./desk.js";
import { local } from "../src/rooms.js";
import { distribute } from "./inheritance.js";
import { recordStep } from "./battleHistory.js";
import { throwDice } from "./roll.js";
import { gates } from "./gates.js";
import { battleService } from "./battle.js";
import { rest } from "./rest.js";
import { checkService } from "./checks.js";
import { rolled } from "../src/dice.js";
import { economyService } from "./economy.js";
import { randomUUID } from "node:crypto";
import type { Server } from "socket.io";
import type { FastifyInstance } from "fastify";
import { uuid, fullName, locationKey } from "../src/rooms.js";
import type { Query, Execute } from "./accounts.js";
function check(
  value: unknown,
  message = "Некорректная команда",
  status = 400,
): asserts value {
  if (!value) throw Object.assign(Error(message), { statusCode: status });
}
export async function roomService(
  app: FastifyInstance,
  io: Server,
  q: Query,
  run: Execute,
  ticket: (cookie?: string) => string,
) {
  for (const sql of [
    "CREATE TABLE IF NOT EXISTS rooms(id uuid PRIMARY KEY,master uuid NOT NULL REFERENCES accounts(id),name text NOT NULL,private boolean NOT NULL,created timestamptz DEFAULT now())",
    "ALTER TABLE rooms ADD COLUMN IF NOT EXISTS event_order jsonb NOT NULL DEFAULT '[]'",
    "CREATE TABLE IF NOT EXISTS seats(room uuid REFERENCES rooms(id),player uuid REFERENCES accounts(id),hero uuid REFERENCES characters(id),candidate uuid REFERENCES characters(id),state text NOT NULL,active boolean NOT NULL DEFAULT false,seen timestamptz, PRIMARY KEY(room,player))",
    "CREATE UNIQUE INDEX IF NOT EXISTS active_hero ON seats(hero) WHERE active",
    "CREATE TABLE IF NOT EXISTS vitality(room uuid REFERENCES rooms(id),hero uuid REFERENCES characters(id),hp integer NOT NULL,PRIMARY KEY(room,hero))",
    "CREATE TABLE IF NOT EXISTS room_events(room uuid REFERENCES rooms(id),id uuid,at timestamptz DEFAULT clock_timestamp(),text text NOT NULL,PRIMARY KEY(room,id))",
    "CREATE INDEX IF NOT EXISTS events_by_room ON room_events(room,at DESC)",
  ])
    await q(sql);
  await q(
    "CREATE TABLE IF NOT EXISTS game_sessions(id uuid PRIMARY KEY, room uuid REFERENCES rooms(id), started timestamptz NOT NULL DEFAULT now(), ended timestamptz, notes text DEFAULT '', summary text DEFAULT '')",
  );
  await q(
    "CREATE UNIQUE INDEX IF NOT EXISTS current_session ON game_sessions(room) WHERE ended IS NULL",
  );
  await setupDesk(q);
  const sockets = io.of("/rooms");
  sockets.use(async (socket, next) => {
    try {
      const token = ticket(socket.request.headers.cookie);
      const [session] = await run(() =>
        q("SELECT owner FROM sessions WHERE token=$1 AND expires>now()", [
          token,
        ]),
      );
      if (!session) return next(Error("Войдите в аккаунт"));
      await socket.join(session.owner);
      next();
    } catch {
      next(Error("Нет связи"));
    }
  });
  // Only invalidate views. The authenticated API filters every new snapshot.
  async function notify(id: string, command?: Record<string, any>) {
    if (command?.action === "desk" && command.op === "secret") return;
    if (command?.action === "journal" && command.op === "diary") return;
    if (command?.action === "desk" && command.op === "message") {
      sockets.to(command.to).emit("refresh");
      return;
    }
    if (command?.action === "deleteRoom") {
      sockets.emit("refresh");
      return;
    }
    if (
      command?.action === "privacy" ||
      (command?.action === "create" && !command.private)
    )
      sockets.emit("catalog");
    if (command?.action === "restore")
      sockets.to(command.userId).emit("refresh");
    const ids = await q(
      "SELECT master AS uid FROM rooms WHERE id=$1 UNION SELECT player FROM seats WHERE room=$1",
      [id],
    );
    if (
      command?.action === "progress" ||
      (command?.action === "check" &&
        ["rollSelf", "finish", "close", "cancel", "delete", "reset"].includes(
          command.op,
        )) ||
      (command?.action === "economy" &&
        (["accept"].includes(command.op) ||
          ["cp", "sp", "ep", "gp", "pp"].includes(command.item)))
    ) {
      const linked = await q(
        "WITH related AS (SELECT room FROM seats WHERE state='joined' AND hero IN (SELECT hero FROM seats WHERE room=$1 AND state='joined')) SELECT master AS uid FROM rooms WHERE id IN (SELECT room FROM related) UNION SELECT player FROM seats WHERE room IN (SELECT room FROM related)",
        [id],
      );
      ids.push(...linked);
    }
    if (ids.length) sockets.to(ids.map((x) => x.uid)).emit("refresh");
  }
  await q(
    "ALTER TABLE rooms ADD COLUMN IF NOT EXISTS rest_vote jsonb, ADD COLUMN IF NOT EXISTS places jsonb, ADD COLUMN IF NOT EXISTS event_notes jsonb NOT NULL DEFAULT '{}'",
  );
  await q(
    "ALTER TABLE vitality ADD COLUMN IF NOT EXISTS moved_by_master uuid, ADD COLUMN IF NOT EXISTS place text NOT NULL DEFAULT ''",
  );
  await q("ALTER TABLE room_events ADD COLUMN IF NOT EXISTS place text");
  async function log(
    id: string,
    text: string,
    key = randomUUID() as string,
    place?: string,
  ) {
    await q("INSERT INTO room_events(room,id,text,place) VALUES($1,$2,$3,$4)", [
      id,
      key,
      text,
      place ?? null,
    ]);
  }
  const checks = await checkService(q, log);
  const battle = await battleService(q, log);
  await q("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS day integer DEFAULT 1");
  await q("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS rests integer DEFAULT 0");
  await q(
    "ALTER TABLE vitality ADD COLUMN IF NOT EXISTS dead boolean DEFAULT false",
  );
  await q("ALTER TABLE room_events ADD COLUMN IF NOT EXISTS fx jsonb");
  const economy = await economyService(q, log);
  await q(
    "CREATE TABLE IF NOT EXISTS party_loot(id uuid PRIMARY KEY,room uuid REFERENCES rooms(id),sender uuid,hero_name text,items jsonb)",
  );
  await q("CREATE INDEX IF NOT EXISTS pending_loot_room ON party_loot(room)");
  async function expire() {
    const changes = new Set<string>();
    await q("BEGIN");
    try {
      for (const room of await economy.expire()) changes.add(room);
      const due = await q(
        "SELECT b.id,b.room,b.data,r.master FROM battles b JOIN rooms r ON r.id=b.room WHERE b.data->>'phase'='active' AND (b.data->>'endsAt')::bigint <= $1 FOR UPDATE OF r",
        [Date.now()],
      );
      for (const row of due) {
        await q("SAVEPOINT finish_battle");
        try {
          await room(row.master, {
            roomId: row.room,
            action: "battle",
            op: "finish",
            id: row.id,
            revision: row.data.revision,
          });
          changes.add(row.room);
        } catch (error) {
          await q("ROLLBACK TO SAVEPOINT finish_battle");
          app.log.error(error);
        }
        await q("RELEASE SAVEPOINT finish_battle");
      }
      const expired = await q(
        "UPDATE seats SET active=false WHERE active AND seen<=now()-interval '60 seconds' RETURNING room,hero",
      );
      for (const row of expired) {
        const [h] = await q("SELECT data FROM characters WHERE id=$1", [
          row.hero,
        ]);
        await log(row.room, fullName(h.data) + " · связь потеряна");
        changes.add(row.room);
      }
      await q("COMMIT");
    } catch (error) {
      await q("ROLLBACK");
      throw error;
    }
    for (const id of changes) await notify(id);
  }
  const timer = setInterval(() => {
    void run(expire).catch((err) => app.log.error(err));
  }, 1000);
  timer.unref();
  app.addHook("preClose", async () => {
    clearInterval(timer);
    sockets.disconnectSockets(true);
  });
  await expire();
  function listing(row: any, uid: string) {
    const master = row.master === uid;
    return {
      id: row.id,
      name: row.name,
      private: row.private,
      role: master ? "master" : row.state ? "player" : "public",
      status: master
        ? "master"
        : row.state === "joined"
          ? row.active
            ? "active"
            : "inactive"
          : (row.state ?? "guest"),
      characterId: row.hero ?? undefined,
    };
  }
  async function list(uid: string) {
    const rows = await q(
      "SELECT r.*,s.state,s.hero,s.active FROM rooms r LEFT JOIN seats s ON s.room=r.id AND s.player=$1 WHERE r.master=$1 OR (s.state IS DISTINCT FROM 'revoked' AND (NOT r.private OR s.state IN ('joined','pending','rejected'))) ORDER BY r.created DESC",
      [uid],
    );
    return { rooms: rows.map((r) => listing(r, uid)) };
  }
  async function room(uid: string, b: Record<string, any>, autoStart = false) {
    const a = b.action;
    let id = b.roomId;
    if (a === "create") {
      check(
        typeof b.name === "string" &&
          b.name.trim() &&
          b.name.length <= 70 &&
          typeof b.private === "boolean",
        "Укажите название до 70 символов и доступ",
      );
      id = randomUUID();
      await q("INSERT INTO rooms(id,master,name,private) VALUES($1,$2,$3,$4)", [
        id,
        uid,
        b.name.trim(),
        b.private,
      ]);
      if (b.setIds !== undefined) await economy.attach(uid, id, b.setIds);
      await log(id, "Кампания создана");
    }
    check(typeof id === "string" && uuid.test(id), "Введите UUID комнаты");
    id = id.toLowerCase();
    const [r] = await q("SELECT * FROM rooms WHERE id=$1 FOR UPDATE", [id]);
    check(r, "Комната не найдена", 404);
    const master = r.master === uid;
    if (a === "deleteRoom") {
      check(master, "Только мастер может удалить комнату", 403);
      check(b.confirm === r.name, "Подтвердите удаление комнаты");
      for (const table of [
        "party_loot",
        "potion_requests",
        "trades",
        "battles",
        "challenges",
        "game_sessions",
        "room_events",
        "vitality",
        "seats",
      ])
        await q("DELETE FROM " + table + " WHERE room=$1", [id]);
      await q("DELETE FROM rooms WHERE id=$1", [id]);
      return { id, deleted: true };
    }
    const liveBattles = await q(
      "SELECT id,data FROM battles WHERE room=$1 AND data->>'phase'='active'",
      [id],
    );
    const fighting = liveBattles.length > 0;
    const inCombat = (place?: string) =>
      liveBattles.some((x) => local({ place }, x.data));
    if (a === "previewRoll") {
      check(master && fighting, "Только для мастера в бою", 403);
      const faces: number[] = [];
      return { values: throwDice(b.formula, faces), faces };
    }
    if (fighting) {
      check(
        !(
          a === "voteRest" ||
          a === "rest" ||
          a === "approve" ||
          a === "revoke"
        ),
        "Сначала завершите бой",
        409,
      );
      if (a === "check" && b.op !== "save") {
        const [event] = await q(
          "SELECT data->>'location' AS location FROM challenges WHERE room=$1 AND id::text=$2",
          [id, b.id],
        );
        check(
          !event || !inCombat(event.location),
          "Сначала завершите бой",
          409,
        );
      }
    }
    const seat = async (player: string) =>
      (
        await q("SELECT * FROM seats WHERE room=$1 AND player=$2", [id, player])
      )[0];
    const me = await seat(uid);
    const showPlaces = await locations(q, r, uid, b, me);
    if (a === "exportScenario" || a === "importScenario") {
      check(master, "Только мастер может переносить сценарий", 403);
      if (a === "exportScenario") return exportScenario(q, r, showPlaces(""));
      const restored = await importScenario(
        q,
        r,
        uid,
        b.scenario,
        economy,
        checks,
        battle,
      );
      return { id, restored };
    }
    const getHero = async (player: string, h: string) => {
      check(typeof h === "string" && uuid.test(h), "Выберите персонажа");
      const [row] = await q(
        "SELECT data FROM characters WHERE owner=$1 AND id=$2",
        [player, h],
      );
      check(row, "Персонаж недоступен", 403);
      return row.data;
    };
    async function admit(player: string, h: string, approval = false) {
      const character = await getHero(player, h);
      const busy =
        (
          await q("SELECT 1 FROM seats WHERE hero=$1 AND room<>$2 AND active", [
            h,
            id,
          ])
        ).length > 0;
      check(
        !busy || approval,
        "Герой активен в другой комнате. Сначала покиньте её.",
        409,
      );
      await q("INSERT INTO vitality VALUES($1,$2,$3) ON CONFLICT DO NOTHING", [
        id,
        h,
        character.hp,
      ]);
      await q(
        "INSERT INTO seats(room,player,hero,state,active,seen) VALUES($1,$2,$3,'joined',$4,now()) ON CONFLICT(room,player) DO UPDATE SET hero=$3,candidate=NULL,state='joined',active=$4,seen=now()",
        [id, player, h, !busy],
      );
      await log(
        id,
        fullName(character) + (busy ? " · доступ подтверждён" : " · в игре"),
      );
    }
    if (a === "progress") {
      const player = master ? b.userId : uid;
      check(typeof player === "string" && uuid.test(player));
      const s = await seat(player);
      check(
        s?.state === "joined" && s.active && s.hero === b.heroId,
        "Герой должен быть в игре",
        409,
      );
      const h = await getHero(player, s.hero);
      check(
        b.level === h.level && b.xp === (h.xp ?? 0) && h.level < 20,
        "Обновите карточку героя",
        409,
      );
      if (b.op === "award" || b.op === "milestone") {
        check(master, "Опыт выдаёт мастер", 403);
        const amount = b.op === "milestone" ? xp[h.level] - b.xp : b.amount;
        check(
          Number.isSafeInteger(amount) && amount > 0 && amount <= 355000,
          "Проверьте количество опыта",
        );
        h.xp = Math.min(355000, b.xp + amount);
        await q("UPDATE characters SET data=$1 WHERE id=$2", [
          JSON.stringify(h),
          h.id,
        ]);
        await log(id, fullName(h) + " · +" + (h.xp - b.xp) + " опыта");
      } else {
        check(
          !master && b.op === "level",
          "Уровень повышает владелец героя",
          403,
        );
        check(
          !(
            await q(
              "SELECT 1 FROM battles WHERE data->>'phase'='active' AND data->'undo' ? $1 UNION ALL SELECT 1 FROM challenges WHERE data->>'phase'='active' AND data->'participants' @> $2::jsonb",
              [h.id, JSON.stringify([{ id: h.id }])],
            )
          ).length,
          "Завершите бой или проверку героя",
          409,
        );
        const next = advance(h, b);
        if (next.loadout) saveLoadout(next);
        await q("UPDATE characters SET data=$1 WHERE id=$2", [
          JSON.stringify(next),
          h.id,
        ]);
        for (const v of await q(
          "SELECT room,bag FROM vitality WHERE hero=$1 FOR UPDATE",
          [h.id],
        )) {
          if (v.bag) growSlots(v.bag, next, h);
          await q(
            "UPDATE vitality SET hp=CASE WHEN hp>0 THEN hp+$1 ELSE hp END,bag=$2 WHERE hero=$3 AND room=$4",
            [next.hp - h.hp, JSON.stringify(v.bag), h.id, v.room],
          );
        }
        await log(id, fullName(h) + " · новый уровень " + next.level);
      }
      return room(uid, { action: "read", roomId: id });
    }
    if (a === "join") {
      check(!master && me?.state !== "revoked", "Вход недоступен", 403);
      const h = b.characterId ?? me?.hero ?? me?.candidate;
      await getHero(uid, h);
      if (me?.state === "joined" && me.hero === h) {
        if (!me.active) {
          check(
            !(await q("SELECT 1 FROM seats WHERE hero=$1 AND active", [h]))
              .length,
            "Герой уже активен в другой комнате",
            409,
          );
          await q(
            "UPDATE seats SET active=true,seen=now() WHERE player=$1 AND room=$2",
            [uid, id],
          );
          await log(id, fullName(await getHero(uid, h)) + " · вернулся в игру");
        }
      } else if (
        r.private ||
        me?.state === "joined" ||
        me?.state === "pending"
      ) {
        check(
          !me?.candidate || me.candidate === h,
          "Сначала отмените текущую заявку",
          409,
        );
        await q(
          "INSERT INTO seats(room,player,candidate,state) VALUES($1,$2,$3,'pending') ON CONFLICT(room,player) DO UPDATE SET candidate=$3,state=CASE WHEN seats.state='joined' THEN 'joined' ELSE 'pending' END",
          [id, uid, h],
        );
      } else await admit(uid, h);
    } else if (a === "leave" || a === "heartbeat") {
      check(me?.state === "joined", "Нет доступа", 403);
      if (a === "heartbeat") {
        if (me.active)
          await q("UPDATE seats SET seen=now() WHERE room=$1 AND player=$2", [
            id,
            uid,
          ]);
        return { id, active: me.active };
      }
      if (me.active) {
        await q("UPDATE seats SET active=false WHERE room=$1 AND player=$2", [
          id,
          uid,
        ]);
        await log(
          id,
          fullName(await getHero(uid, me.hero)) + " · покинул комнату",
        );
      }
    } else if (a === "session") {
      check(master, "Только для мастера", 403);
      if (b.op === "begin") {
        check(
          !(
            await q(
              "SELECT 1 FROM game_sessions WHERE room=$1 AND ended IS NULL",
              [id],
            )
          ).length,
          "Сессия уже идёт",
          409,
        );
        await q("INSERT INTO game_sessions(id,room) VALUES($1,$2)", [
          randomUUID(),
          id,
        ]);
        await log(id, "Начало сессии");
      } else {
        check(
          ["save", "end"].includes(b.op) &&
            typeof b.notes === "string" &&
            b.notes.length <= 3000 &&
            typeof b.summary === "string" &&
            b.summary.length <= 1000 &&
            typeof b.id === "string" &&
            uuid.test(b.id),
        );
        const changed = await q(
          "UPDATE game_sessions SET notes=$1,summary=$2,ended=CASE WHEN $3 THEN now() ELSE NULL END WHERE room=$4 AND id=$5 AND ended IS NULL RETURNING id",
          [b.notes, b.summary, b.op === "end", id, b.id],
        );
        check(changed.length, "Сессия закрыта", 409);
        if (b.op === "end") await log(id, "Завершение сессии");
      }
    } else if (a === "cancel") {
      check(me?.candidate, "Нет заявки", 409);
      if (me.state === "joined")
        await q("UPDATE seats SET candidate=NULL WHERE room=$1 AND player=$2", [
          id,
          uid,
        ]);
      else await q("DELETE FROM seats WHERE room=$1 AND player=$2", [id, uid]);
    } else if (
      a !== "place" &&
      a !== "journal" &&
      a !== "desk" &&
      a !== "read" &&
      a !== "create" &&
      a !== "economy" &&
      a !== "battle" &&
      a !== "voteRest" &&
      a !== "previewHitDie" &&
      a !== "rest" &&
      a !== "potion" &&
      a !== "check"
    ) {
      check(master, "Только для мастера", 403);
      if (a === "orderEvents") {
        check(
          typeof b.from === "string" &&
            typeof b.to === "string" &&
            b.from !== b.to &&
            Array.isArray(b.previous),
        );
      } else if (a === "attach") {
        check(
          !r.packs.some((p: any) => p.id === b.setId),
          "Набор уже подключён",
          409,
        );
        const pack = (await economy.sets(uid)).sets.find(
          (p) => p.id === b.setId,
        );
        check(pack, "Набор недоступен", 403);
        r.packs.push(pack);
        await q("UPDATE rooms SET packs=$1 WHERE id=$2", [
          JSON.stringify(r.packs),
          id,
        ]);
        await log(id, "Подключён набор · " + pack.name);
      } else if (a === "privacy") {
        check(typeof b.private === "boolean");
        await q("UPDATE rooms SET private=$1 WHERE id=$2", [b.private, id]);
        r.private = b.private;
        await log(
          id,
          b.private ? "Комната стала приватной" : "Комната стала публичной",
        );
      } else {
        const p = b.userId;
        check(typeof p === "string" && uuid.test(p));
        const s = await seat(p);
        check(s, "Игрок не найден", 404);
        if (a === "approve" || a === "reject") {
          check(
            s.candidate && (!b.characterId || b.characterId === s.candidate),
            "Заявка устарела",
            409,
          );
          if (a === "approve") await admit(p, s.candidate, true);
          else
            await q(
              "UPDATE seats SET candidate=NULL,state=CASE WHEN state='joined' THEN state ELSE 'rejected' END WHERE room=$1 AND player=$2",
              [id, p],
            );
        } else if (a === "restore") {
          check(s.state === "revoked");
          await q("DELETE FROM seats WHERE room=$1 AND player=$2", [id, p]);
        } else {
          check(s.state === "joined", "Игрок не в комнате", 409);
          const h = await getHero(p, s.hero);
          if (a === "revoke") {
            await q(
              "UPDATE seats SET active=false,candidate=NULL,state='revoked' WHERE player=$1 AND room=$2",
              [p, id],
            );
            await log(id, fullName(h) + " · доступ отозван");
          } else if (a === "hp") {
            if (b.formula !== undefined) {
              const result = rolled(b.formula, b.rolls);
              check(
                result !== null && result > 0 && [1, -1].includes(b.sign),
                "Проверьте формулу и сумму каждой группы костей",
              );
              b.delta = b.sign * result;
            }
            check(
              typeof b.id === "string" &&
                uuid.test(b.id) &&
                Number.isInteger(b.delta) &&
                b.delta !== 0 &&
                Math.abs(b.delta) <= (b.formula ? 11000 : 999),
            );
            check(
              !b.characterId || b.characterId === s.hero,
              "Персонаж изменился",
              409,
            );
            if (
              !(
                await q("SELECT 1 FROM room_events WHERE room=$1 AND id=$2", [
                  id,
                  b.id,
                ])
              ).length
            ) {
              const [{ hp }] = await q(
                "SELECT hp FROM vitality WHERE room=$1 AND hero=$2 FOR UPDATE",
                [id, s.hero],
              );
              const next = Math.max(0, Math.min(h.hp, hp + b.delta));
              await q(
                "UPDATE vitality SET hp=$1,dead=CASE WHEN $1::integer>0 THEN false ELSE dead END WHERE room=$2 AND hero=$3",
                [next, id, s.hero],
              );
              await log(
                id,
                fullName(h) +
                  " · " +
                  Math.abs(next - hp) +
                  (b.delta < 0 ? " урона" : " лечения") +
                  " · " +
                  next +
                  "/" +
                  h.hp +
                  (b.formula ? " · " + b.formula : ""),
                b.id,
              );
              if (b.formula)
                await q(
                  "UPDATE room_events SET fx=$1 WHERE room=$2 AND id=$3",
                  [
                    JSON.stringify({
                      kind: b.delta < 0 ? "damage" : "heal",
                      title:
                        (b.delta < 0 ? "Урон · " : "Лечение · ") + fullName(h),
                      formula: b.formula,
                      values: b.rolls,
                      total: Math.abs(b.delta),
                      target: s.hero,
                    }),
                    id,
                    b.id,
                  ],
                );
            }
          } else check(false);
        }
      }
    }
    if (["join", "approve", "hp"].includes(a)) await distribute(q, id);
    const own = await seat(uid);
    const visible = master || own?.state === "joined";
    check(visible || !["desk", "journal"].includes(a), "Нет доступа", 403);
    const members = visible
      ? await q(
          `SELECT s.player AS "userId", c.data AS character,c.wallet,v.place,v.moved_by_master AS "movedByMaster",v.bag,v.hp,v.dead,s.active FROM seats s JOIN characters c ON c.id=s.hero JOIN vitality v ON v.hero=s.hero AND v.room=s.room WHERE s.room=$1 AND s.state='joined' ORDER BY c.data->>'firstName',s.player`,
          [id],
        )
      : [];
    const current = members.find((m) => m.userId === uid)?.place ?? "";
    const here = (e: { location?: string }) =>
      master || local({ place: current }, e);
    if (!master && visible && (a === "battle" || a === "check")) {
      const [event] = await q(
        "SELECT data->>'location' location FROM " +
          (a === "battle" ? "battles" : "challenges") +
          " WHERE room=$1 AND id=$2",
        [id, b.id],
      );
      check(event && here(event), "Событие недоступно", 403);
    }
    const requests = master
      ? await q(
          `SELECT s.player AS "userId",c.data AS character,a.login FROM seats s JOIN accounts a ON a.id=s.player JOIN characters c ON c.id=s.candidate WHERE s.room=$1 ORDER BY a.login`,
          [id],
        )
      : [];
    const revoked = master
      ? await q(
          `SELECT player AS "userId",login FROM seats JOIN accounts ON accounts.id=player WHERE room=$1 AND state='revoked'`,
          [id],
        )
      : [];
    check(a !== "economy" || visible, "Нет доступа", 403);
    const live = liveBattles.find((x) => local({ place: current }, x.data));
    if (live)
      check(
        !(a === "economy" && ["use", "spendSlot", "prepare"].includes(b.op)),
        "Используйте карточку боя",
        409,
      );
    const saveStep =
      fighting &&
      ((a === "battle" && b.op !== "undo") ||
        (a === "economy" && ["transfer", "accept"].includes(b.op)))
        ? await recordStep(q, id, b, a === "battle" ? b.id : live?.id)
        : undefined;
    const inventory = visible
      ? await economy.snapshot(
          id,
          r.packs,
          members,
          uid,
          master,
          a === "economy" ? b : undefined,
          false,
          live
            ? async (catalog) => {
                check(
                  live &&
                    live.data.fighters[live.data.index].user === uid &&
                    live.data.actions.includes("*") &&
                    !live.data.pending &&
                    !live.data.request,
                  "Передача зелья требует свободного действия в свой ход",
                  409,
                );
                await battle(id, uid, master, members, catalog, {
                  op: "manual",
                  id: live.id,
                  revision: b.battleRevision,
                });
              }
            : undefined,
        )
      : {
          catalog: [],
          potions: [],
          trades: [],
          packs: [],
          serverTime: Date.now(),
        };
    check(a !== "check" || visible, "Нет доступа", 403);
    if (a === "potion") {
      check(visible && typeof b.id === "string" && uuid.test(b.id));
      const request = inventory.potions.find((p) => p.id === b.id);
      check(request, "Запрос закрыт", 409);
      if (b.op === "apply") {
        check(master, "Только мастер вводит бросок", 403);

        const actor = members.find((m) => m.character.id === request.actor),
          target = members.find((m) => m.character.id === request.target);
        check(actor && target, "Герой недоступен", 409);
        check(
          !inCombat(actor.place) && !inCombat(target.place),
          "Сначала завершите бой",
          409,
        );
        await economy.snapshot(
          id,
          r.packs,
          members,
          actor.userId,
          false,
          {
            id: randomUUID(),
            op: "use",
            item: request.item,
            userId: target.userId,
            roll: b.roll,
          },
          true,
        );
      } else check(b.op === "cancel");
      await q("DELETE FROM potion_requests WHERE room=$1 AND id=$2", [
        id,
        b.id,
      ]);
      return room(uid, { action: "read", roomId: id });
    }
    const roster = members
      .filter((m) => m.active)
      .map((m) => m.character.id)
      .sort();
    let vote = r.rest_vote;
    if (vote && visible && (vote.roster.join() !== roster.join() || fighting)) {
      await q("UPDATE rooms SET rest_vote=NULL WHERE id=$1", [id]);
      vote = null;
    }
    if (a === "previewHitDie") {
      check(master, "Только мастер", 403);
      const m = members.find(
        (m) => m.active && !m.dead && m.hp && m.character.id === b.heroId,
      );
      check(
        m && (m.bag.spentDice ?? 0) < m.character.level,
        "Нет костей хитов",
      );
      return {
        roll: randomInt(
          1,
          classes[m.character.classId as keyof typeof classes].die + 1,
        ),
      };
    }
    if (a === "rest" || a === "voteRest") {
      if (a === "rest") check(master, "Только мастер проводит отдых", 403);
      let plan = b;
      if (a === "voteRest") {
        const m = members.find((m) => m.userId === uid && m.active);
        check(m && !master, "Голосуют активные игроки", 403);
        check(
          b.day === r.day && b.rests === r.rests && r.rests < 2,
          "Проверьте число отдыхов",
          409,
        );
        if (b.op === "start") {
          check(!vote, "Голосование уже начато", 409);
          vote = {
            id: randomUUID(),
            roster,
            startedBy: fullName(m.character),
            choices: {},
          };
        } else {
          check(vote && vote.id === b.voteId, "Голосование уже завершено", 409);
          if (b.op === "no") {
            await q("UPDATE rooms SET rest_vote=NULL WHERE id=$1", [id]);
            await log(id, "Короткий отдых отклонён · " + fullName(m.character));
            return room(uid, { action: "read", roomId: id });
          }
          check(
            b.op === "yes" && !vote.choices[m.character.id],
            "Голос уже учтён",
            409,
          );
        }
        const count = b.count ?? 0;
        check(
          Number.isInteger(count) &&
            count >= 0 &&
            count <=
              (!m.dead && m.hp
                ? m.character.level - (m.bag.spentDice ?? 0)
                : 0),
          "Проверьте число костей хитов",
        );
        vote.choices[m.character.id] = {
          circles: Array.isArray(b.circles) ? b.circles.slice(0, 10) : [],
          count,
          recover:
            b.recover === true &&
            m.character.classId === "wizard" &&
            !m.bag.recovered,
        };
        plan = { op: "short", day: r.day, rests: r.rests, heroes: {} };
      }
      check(
        !(
          await q(
            "SELECT 1 FROM challenges WHERE room=$1 AND data->>'phase'='active' AND data->>'queued' IS DISTINCT FROM 'true'",
            [id],
          )
        ).length,
        "Завершите проверку",
        409,
      );
      if (a === "voteRest") {
        if (!roster.every((h) => vote.choices[h])) {
          await q("UPDATE rooms SET rest_vote=$1 WHERE id=$2", [
            JSON.stringify(vote),
            id,
          ]);
          return room(uid, { action: "read", roomId: id });
        }
        for (const m of members.filter((m) => m.active)) {
          const h = m.character,
            choice = vote.choices[h.id];
          plan.heroes[h.id] = {
            rolls: Array.from({ length: choice.count }, () =>
              randomInt(1, classes[h.classId as keyof typeof classes].die + 1),
            ),
            circles: choice.circles,
            recover: choice.recover && m.bag.slots < slotMax(h),
          };
        }
      }
      await log(id, await rest(q, id, members, r.day, r.rests, plan));
      return room(uid, { action: "read", roomId: id });
    }
    check(a !== "battle" || visible, "Нет доступа", 403);
    const arrival =
      visible &&
      ((a === "place" && b.op === "move") || a === "join" || a === "approve");
    // Resolve only the stored encounter, never a command supplied by the arriving player.
    if (arrival) {
      const arrivals = await q(
        "SELECT data FROM battles WHERE room=$1 AND data->>'phase'='draft' AND data->>'onEntry'='true' ORDER BY created",
        [id],
      );
      if (arrivals.length) {
        const triggers = await gates(q, id, members, inventory.catalog);
        for (const { data: draft } of arrivals) {
          if (
            inCombat(draft.location) ||
            !triggers.ready(draft) ||
            !members.some(
              (m) =>
                m.active &&
                !m.dead &&
                m.hp &&
                local(m, draft) &&
                !draft.exclude?.includes(m.character.id),
            )
          )
            continue;
          if (
            draft.opening === "outcome" &&
            !["success", "failure"].includes(triggers.result(draft.after))
          )
            continue;
          await room(
            r.master,
            {
              action: "battle",
              op: "start",
              roomId: id,
              id: draft.id,
              revision: draft.revision,
            },
            true,
          );
          return room(uid, { action: "read", roomId: id });
        }
      }
    }
    const battles = visible
      ? await battle(
          id,
          uid,
          master,
          members,
          inventory.catalog,
          a === "battle" ? b : undefined,
          (player, cmd) =>
            economy.snapshot(id, r.packs, members, player, false, cmd, true),
          autoStart,
          arrival && fighting,
        )
      : [];
    await saveStep?.();
    if (a === "battle" && b.op !== "finish")
      return room(uid, { action: "read", roomId: id });
    const challenges = visible
      ? await checks(
          id,
          uid,
          master,
          members,
          inventory.catalog,
          a === "check" ? b : undefined,
        )
      : [];
    if (
      a === "check" &&
      b.op === "rollSelf" &&
      challenges.some((c) => c.id === b.id && c.free && c.private)
    ) {
      await room(r.master, {
        action: "check",
        op: "finish",
        roomId: id,
        id: b.id,
      });
      return room(uid, { action: "read", roomId: id });
    }
    if (
      (a === "battle" || a === "check") &&
      ["finish", "close"].includes(b.op)
    ) {
      if (
        a === "check" &&
        !challenges.some((c) => c.id === b.id && c.phase === "done")
      )
        return room(uid, { action: "read", roomId: id });
      const fresh = await room(uid, { action: "read", roomId: id });
      check("members" in fresh);
      const gatesNow = await gates(q, id, fresh.members, fresh.catalog);
      const triggered = (
        draft: import("../src/checks.js").Gate & {
          auto?: boolean;
          phase: string;
        },
      ) =>
        draft.auto &&
        draft.phase === "draft" &&
        draft.after === b.id &&
        gatesNow.ready({ after: draft.after, outcome: draft.outcome });
      for (const draft of fresh.challenges as import("../src/checks.js").Challenge[]) {
        if (!triggered(draft)) continue;
        if (
          (draft.tool &&
            draft.requires &&
            draft.tool !== draft.requires &&
            !gatesNow.ready(draft)) ||
          (!draft.location &&
            !draft.private &&
            (!draft.requires || draft.either) &&
            !fresh.members.some(
              (m: any) => m.active && !m.dead && local(m, draft),
            ))
        ) {
          await log(
            id,
            "Автозапуск пропущен · " +
              draft.title +
              " · проверьте состав и условия",
            undefined,
            locationKey(draft.location),
          );
          continue;
        }
        await checks(id, uid, master, fresh.members, fresh.catalog, {
          op: "start",
          id: draft.id,
        });
      }
      const occupied = new Set(
        fresh.battles
          .filter((x: any) => x.phase === "active")
          .map((x: any) => locationKey(x.location)),
      );
      for (const draft of fresh.battles as import("../src/battle.js").Battle[]) {
        if (
          occupied.has(locationKey(draft.location)) ||
          !triggered(draft) ||
          !gatesNow.ready(draft)
        )
          continue;
        if (
          ((!draft.location ||
            fresh.members.some(
              (m: any) => local(m, draft) && m.active && m.hp && !m.dead,
            )) &&
            !fresh.members.some(
              (m: any) =>
                m.active &&
                local(m, draft) &&
                m.hp &&
                !m.dead &&
                !draft.exclude?.includes(m.character.id),
            )) ||
          (draft.opening === "outcome" &&
            !["success", "failure"].includes(gatesNow.result(draft.after)))
        ) {
          await log(
            id,
            "Автозапуск пропущен · " +
              draft.title +
              " · проверьте состав и условия",
            undefined,
            locationKey(draft.location),
          );
          continue;
        }
        occupied.add(locationKey(draft.location));
        await room(
          uid,
          {
            action: "battle",
            op: "start",
            roomId: id,
            id: draft.id,
            revision: draft.revision,
            exclude: draft.exclude ?? [],
          },
          true,
        );
      }
      return room(uid, { action: "read", roomId: id });
    }
    if (a === "check" && ["cancel", "reset", "delete"].includes(b.op))
      return room(uid, { action: "read", roomId: id });
    let eventOrder: string[] | undefined;
    let pastChecks;
    // The history window may not include a finished check still referenced by a plan.
    if (master) {
      const seen = new Set([...challenges, ...battles].map((e) => e.id));
      const missing = [...challenges, ...battles].flatMap((e) =>
        e.phase === "draft" && "after" in e && e.after && !seen.has(e.after)
          ? [e.after]
          : [],
      );
      if (missing.length) {
        const past = await q(
          "SELECT id,data->>'title' title,data->>'result' result,data->>'mode' mode,data->'options' options,data->'dc' dc FROM challenges WHERE room=$1 AND id=ANY($2::uuid[]) AND data->>'phase'='done'",
          [id, missing],
        );
        pastChecks = Object.fromEntries(
          past.map(({ id, ...fields }) => [id, { ...fields, phase: "done" }]),
        );
      }
      const pending = await q(
        "SELECT id,created,data->>'location' AS place FROM challenges WHERE room=$1 AND data->>'phase' IN ('active','draft') UNION ALL SELECT id,created,data->>'location' AS place FROM battles WHERE room=$1 AND data->>'phase' IN ('active','draft') ORDER BY created,id",
        [id],
      );
      const rank = new Map<string, number>(
        r.event_order.map((key: string, i: number) => [key, i]),
      );
      const ordered = pending.sort(
        (x, y) => (rank.get(x.id) ?? rank.size) - (rank.get(y.id) ?? rank.size),
      );
      eventOrder = ordered.map((e) => e.id);
      if (a === "orderEvents") {
        // Keep the slots of paused checks while the master reorders the visible cards.
        const paused = new Set(
          fighting
            ? challenges
                .filter((c) => c.phase === "active" && inCombat(c.location))
                .map((c) => c.id)
            : [],
        );
        const source = ordered.find(
          (e) => e.id === b.from && !paused.has(e.id),
        );
        check(source, "Событие недоступно", 409);
        const group = ordered
          .filter(
            (e) =>
              !paused.has(e.id) &&
              locationKey(e.place) === locationKey(source.place),
          )
          .map((e) => e.id);
        const to = group.indexOf(b.to);
        check(
          to >= 0 &&
            group.length === b.previous.length &&
            group.every((key, i) => key === b.previous[i]),
          "Состав локации изменился. Обновите список",
          409,
        );
        group.splice(group.indexOf(b.from), 1);
        group.splice(to, 0, b.from);
        let cursor = 0;
        eventOrder = ordered.map((e) =>
          !paused.has(e.id) &&
          locationKey(e.place) === locationKey(source.place)
            ? group[cursor++]
            : e.id,
        );
        await q("UPDATE rooms SET event_order=$1 WHERE id=$2", [
          JSON.stringify(eventOrder),
          id,
        ]);
      }
    }
    for (const m of members) {
      delete m.bag.finds;
      delete m.bag.original;
    }
    const sessions = visible
      ? await q(
          "SELECT id,started,ended, CASE WHEN $2 OR ended IS NOT NULL THEN summary ELSE '' END AS summary,CASE WHEN $2 THEN notes ELSE '' END AS notes FROM game_sessions WHERE room=$1 ORDER BY started DESC LIMIT 50",
          [id, master],
        )
      : [];
    const events = visible
      ? await q(
          "SELECT id,at,text,notice,fx FROM room_events WHERE room=$1 AND ($2 OR place IS NULL OR place=$3) ORDER BY at DESC LIMIT 100",
          [id, master, locationKey(current)],
        )
      : [];
    const places = visible ? showPlaces(current) : [];
    const extras = visible
      ? await deskSnapshot(q, id, r.master, uid, members, places, b)
      : {};
    return {
      ...listing({ ...r, ...own }, uid),
      ...extras,
      ...inventory,
      customMonsters: master
        ? r.packs.flatMap((p: any) => p.monsters ?? [])
        : [],
      battles: battles.filter(here),
      places,
      eventNotes: master ? r.event_notes : undefined,
      pastChecks,
      eventOrder,
      day: r.day,
      rests: r.rests,
      restBlocked:
        fighting || challenges.some((c) => c.phase === "active" && !c.queued),
      restVote:
        visible && vote
          ? {
              id: vote.id,
              startedBy: vote.startedBy,
              agree: Object.keys(vote.choices),
            }
          : undefined,
      challenges: challenges.filter(
        (c) =>
          here(c) && (master || !inCombat(c.location) || c.phase !== "active"),
      ),
      sessions,
      pendingCharacterId: own?.candidate ?? undefined,
      members: master
        ? members
        : members.map((m) => ({
            ...m,
            place: m.place === current ? current : undefined,
          })),
      requests,
      revoked,
      events,
    };
  }
  return { list, room, notify, sets: economy.sets };
}
