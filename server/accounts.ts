import { validTraining } from "../src/skills.js";
import { characterService, readPhysique } from "./characters.js";
import { roomService } from "./rooms.js";
import type { Server } from "socket.io";
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import {
  randomUUID,
  randomBytes,
  randomInt,
  argon2,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import {
  races,
  classes,
  sheet,
  initial,
  recommendedOrder,
  type Choices,
  type Draft,
} from "../src/rules.js";
export type Seed = { login: string; password: string } | { invite: string };
export type Query = (sql: string, args?: unknown[]) => Promise<any[]>;
export type Execute = <T>(fn: () => Promise<T>) => Promise<T>;
const secret = () => randomBytes(32).toString("hex");
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
function hash(password: string, salt = secret()) {
  return new Promise<string>((resolve, reject) =>
    argon2(
      "argon2id",
      {
        message: password,
        nonce: salt,
        parallelism: 1,
        memory: 19456,
        passes: 2,
        tagLength: 32,
      },
      (err, key) =>
        err ? reject(err) : resolve(salt + "." + key.toString("hex")),
    ),
  );
}
function requireValue(
  test: unknown,
  error = "Некорректные данные",
  status = 400,
): asserts test {
  if (!test) throw Object.assign(new Error(error), { statusCode: status });
}
function loginOf(value: unknown) {
  requireValue(
    typeof value === "string" && /^[а-яёa-z0-9_-]{3,32}$/iu.test(value.trim()),
    "Логин от 3 до 32 символов. Используйте буквы, цифры, дефис или подчёркивание.",
  );
  return value.trim().toLowerCase();
}
function nameOf(value: unknown, optional = false) {
  requireValue(
    typeof value === "string" &&
      value.length <= 40 &&
      (optional || value.trim()),
    "Проверьте имя и фамилию",
  );
  return value.trim();
}
function choices(b: Choices, optional = false): Choices {
  const { race, classId, order, kit } = b;
  requireValue(
    typeof race === "string" &&
      Object.hasOwn(races, race) &&
      typeof classId === "string" &&
      Object.hasOwn(classes, classId) &&
      [0, 1].includes(kit),
  );
  requireValue(
    Array.isArray(order) &&
      order.length === 6 &&
      initial.order.every((i) => order.includes(i)),
  );
  requireValue(
    b.training === undefined || validTraining(b, b.training),
    "Проверьте владения класса и компетентность",
  );
  return {
    physique: b.physique === undefined ? undefined : readPhysique(b.physique),
    training: b.training
      ? { skills: b.training.skills, expertise: b.training.expertise }
      : undefined,
    race,
    classId,
    order,
    kit,
    firstName: nameOf(b.firstName, optional),
    lastName: nameOf(b.lastName, optional),
  };
}
function rolls() {
  return Array.from({ length: 6 }, () => {
    const dice = Array.from({ length: 4 }, () => randomInt(1, 7));
    return dice.reduce((a, b) => a + b) - Math.min(...dice);
  });
}
export async function accounts(
  app: FastifyInstance,
  q: Query,
  run: Execute,
  io: Server,
  seed?: Seed,
  owner?: (exists: boolean) => void,
) {
  for (const sql of [
    "CREATE TABLE IF NOT EXISTS accounts(id uuid primary key,login text unique not null, first_name text,last_name text,gender text,hash text not null,admin boolean default false,blocked boolean default false,draft jsonb,reset_hash text,expires timestamptz)",
    "CREATE TABLE IF NOT EXISTS sessions(token text primary key, owner uuid references accounts(id), expires timestamptz)",
    "CREATE TABLE IF NOT EXISTS characters(id uuid primary key,owner uuid references accounts(id),data jsonb,created timestamptz default now())",
    "CREATE TABLE IF NOT EXISTS audit(actor text,target text,action text,at timestamptz default now())",
  ])
    await q(sql);
  if (seed && "login" in seed) {
    requireValue(seed.password.length >= 10 && seed.password.length <= 128);
    const login = loginOf(seed.login);
    const [existing] = await q("SELECT admin FROM accounts WHERE login=$1", [
      login,
    ]);
    if (existing && !existing.admin)
      throw Error(
        "Этот логин уже занят игроком. Задайте другое имя администратора.",
      );
    if (!existing)
      await q(
        "INSERT INTO accounts(id,login,hash,admin) VALUES($1,$2,$3,true)",
        [randomUUID(), login, await hash(seed.password)],
      );
  }
  if (owner)
    owner((await q("SELECT 1 FROM accounts WHERE admin LIMIT 1")).length > 0);
  const cookieName = owner ? "ember_session" : "md_session";
  const sessionPattern = new RegExp(
    "(?:^|; *)" + cookieName + "=([a-f0-9]{64})(?:;|$)",
  );
  const ticketFrom = (cookie?: string) =>
    digest(cookie?.match(sessionPattern)?.[1] ?? "");
  const rooms = await roomService(app, io, q, run, ticketFrom);
  const manageCharacter = await characterService(app, q, run, ticketFrom);
  const limits = new Map<string, { until: number; count: number }>();
  function throttle(key: string, max: number) {
    const now = Date.now();
    for (const [k, v] of limits) if (v.until < now) limits.delete(k);
    const hit = limits.get(key) ?? { until: now + 60000, count: 0 };
    limits.set(key, hit);
    requireValue(
      ++hit.count <= max,
      "Слишком много попыток. Попробуйте через минуту.",
      429,
    );
  }
  async function handle(
    path: string,
    req: FastifyRequest,
    reply: FastifyReply,
  ) {
    const b = (req.body ?? {}) as Record<string, any>;
    const ticket = ticketFrom(req.headers.cookie);
    function cookie(token: string) {
      reply.header(
        "Set-Cookie",
        cookieName +
          "=" +
          token +
          "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
          (token ? 604800 : 0) +
          (process.env.SECURE_COOKIE === "1" ? "; Secure" : ""),
      );
    }
    if (path === "logout") {
      await q("DELETE FROM sessions WHERE token=$1", [ticket]);
      cookie("");
      return {};
    }
    const auth = ["register", "login", "reset"].includes(path);
    let uid;
    if (auth) {
      throttle(req.ip, 30);
      requireValue(
        typeof b.password === "string" &&
          b.password.length >= 10 &&
          b.password.length <= 128,
        "Пароль должен содержать от 10 до 128 символов",
      );
      if (path !== "login")
        requireValue(b.password === b.confirm, "Пароли не совпадают");
      if (path === "reset") {
        requireValue(typeof b.token === "string" && b.token.length === 64);
        const [u] = await q(
          "UPDATE accounts SET hash=$1,reset_hash=NULL,expires=NULL WHERE reset_hash=$2 AND expires>now() AND NOT blocked RETURNING id",
          [await hash(b.password), digest(b.token)],
        );
        requireValue(u, "Ссылка недействительна или устарела");
        await q("DELETE FROM sessions WHERE owner=$1", [u.id]);
        return {};
      }
      const login = loginOf(b.login);
      if (path === "register") {
        requireValue(
          ["male", "female", "other"].includes(b.gender),
          "Укажите пол",
        );
        uid = randomUUID();
        const inserted = await q(
          "INSERT INTO accounts(id,login,first_name,last_name,gender,hash) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING id",
          [
            uid,
            login,
            nameOf(b.firstName),
            nameOf(b.lastName),
            b.gender,
            await hash(b.password),
          ],
        );
        requireValue(inserted.length, "Логин уже занят", 409);
        if (b.invite !== undefined) {
          requireValue(
            seed &&
              "invite" in seed &&
              typeof b.invite === "string" &&
              timingSafeEqual(
                Buffer.from(digest(b.invite)),
                Buffer.from(digest(seed.invite)),
              ),
            "Приглашение недействительно",
            403,
          );
          const granted = await q(
            "UPDATE accounts SET admin=true WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM accounts WHERE admin) RETURNING id",
            [uid],
          );
          requireValue(granted.length, "Владелец уже зарегистрирован", 409);
          await q("INSERT INTO audit(actor,target,action) VALUES($1,$1,$2)", [
            login,
            "owner",
          ]);
        }
      } else {
        throttle("login:" + login, 10);
        const [row] = await q(
          "SELECT id,hash,blocked FROM accounts WHERE login=$1 FOR UPDATE",
          [login],
        );
        const actual = await hash(b.password, row?.hash.split(".")[0]);
        requireValue(
          row &&
            timingSafeEqual(Buffer.from(row.hash), Buffer.from(actual)) &&
            !row.blocked,
          "Неверный логин, пароль или аккаунт заблокирован",
          401,
        );
        uid = row.id;
      }
      const token = secret();
      await q("DELETE FROM sessions WHERE expires<=now() OR token=$1", [
        ticket,
      ]);
      await q("INSERT INTO sessions VALUES($1,$2,now()+interval '7 days')", [
        digest(token),
        uid,
      ]);
      cookie(token);
    } else {
      const [session] = await q(
        "SELECT owner FROM sessions WHERE token=$1 AND expires>now()",
        [ticket],
      );
      uid = session?.owner;
    }
    requireValue(uid, "Войдите в аккаунт", 401);
    const [user] = await q(
      "SELECT id,login,admin,draft FROM accounts WHERE id=$1 AND NOT blocked FOR UPDATE",
      [uid],
    );
    requireValue(user, "Сессия завершена", 401);
    if (path === "sets")
      return rooms.sets(uid, req.method === "GET" ? undefined : b);
    if (path === "rooms")
      return req.method === "GET" ? rooms.list(uid) : rooms.room(uid, b);
    if (path === "admin") {
      requireValue(user.admin, "Недостаточно прав", 403);
      if (req.method === "GET")
        return {
          users: await q(
            'SELECT id,login,admin,blocked,first_name as "firstName",last_name as "lastName" FROM accounts ORDER BY login',
          ),
          audit: await q("SELECT * FROM audit ORDER BY at DESC LIMIT 100"),
        };
      requireValue(
        typeof b.id === "string" &&
          ["block", "unblock", "revoke", "reset", "promote"].includes(b.action),
      );
      const [target] = await q(
        "SELECT login,blocked FROM accounts WHERE id::text=$1 AND NOT admin FOR UPDATE",
        [b.id],
      );
      requireValue(target, "Недоступный аккаунт", 403);
      let token;
      if (b.action === "reset") {
        requireValue(!target.blocked, "Сначала разблокируйте пользователя");
        token = secret();
        await q(
          "UPDATE accounts SET reset_hash=$1,expires=now()+interval '15 minutes' WHERE id=$2",
          [digest(token), b.id],
        );
      } else {
        if (b.action === "promote") {
          requireValue(!target.blocked, "Сначала разблокируйте пользователя");
          await q(
            "UPDATE accounts SET admin=true,reset_hash=NULL,expires=NULL WHERE id=$1",
            [b.id],
          );
        } else if (b.action !== "revoke")
          await q(
            "UPDATE accounts SET blocked=$1,reset_hash=NULL WHERE id=$2",
            [b.action === "block", b.id],
          );
        await q("DELETE FROM sessions WHERE owner=$1", [b.id]);
      }
      await q("INSERT INTO audit(actor,target,action) VALUES($1,$2,$3)", [
        user.login,
        target.login,
        b.action,
      ]);
      return { token };
    }
    let draft: Draft | null = user.draft;
    const characters = (
      await q(
        "SELECT data FROM characters WHERE owner=$1 ORDER BY created DESC" +
          (path === "character" ? " FOR UPDATE" : ""),
        [uid],
      )
    ).map((r) => r.data);
    if (path === "character") {
      const changedRooms = await manageCharacter(uid, characters, b);
      return {
        user: { id: uid, login: user.login, admin: user.admin },
        draft,
        characters,
        changedRooms,
      };
    }
    if (path !== "me" && !auth) {
      requireValue(
        characters.length < 20,
        "Достигнут лимит в 20 персонажей",
        409,
      );
      if (path === "draft") {
        if (!draft) {
          const values = rolls();
          draft = {
            revision: randomUUID(),
            rolls: values,
            remaining: 3,
            choices: {
              ...initial,
              order: recommendedOrder(initial.classId, values),
            },
          };
        }
      } else {
        requireValue(
          draft && draft.revision === b.revision,
          "Черновик изменён. Обновите страницу.",
          409,
        );
        if (path === "reroll") {
          requireValue(draft.remaining > 0, "Перебросы закончились", 409);
          const values = rolls();
          draft = {
            ...draft,
            choices: {
              ...draft.choices,
              order: recommendedOrder(draft.choices.classId, values),
            },
            revision: randomUUID(),
            rolls: values,
            remaining: draft.remaining - 1,
          };
        } else if (path === "save") {
          draft.choices = choices(b as Choices, true);
          draft.revision = randomUUID();
        } else if (path === "characters") {
          const character = {
            ...sheet(choices(b as Choices), draft.rolls),
            id: randomUUID(),
          };
          await q("INSERT INTO characters(id,owner,data) VALUES($1,$2,$3)", [
            character.id,
            uid,
            JSON.stringify(character),
          ]);
          characters.unshift(character);
          draft = null;
        }
      }
      await q("UPDATE accounts SET draft=$1 WHERE id=$2", [
        draft ? JSON.stringify(draft) : null,
        uid,
      ]);
    }
    return {
      user: { id: uid, login: user.login, admin: user.admin },
      draft,
      characters,
    };
  }
  for (const path of [
    "register",
    "login",
    "logout",
    "reset",
    "me",
    "admin",
    "rooms",
    "sets",
    "draft",
    "save",
    "reroll",
    "characters",
    "character",
  ]) {
    app.route({
      url: "/api/" + path,
      method:
        path === "me"
          ? "GET"
          : path === "admin" || path === "rooms" || path === "sets"
            ? ["GET", "POST"]
            : "POST",
      bodyLimit:
        path === "rooms"
          ? 16 * 1024 * 1024
          : path === "sets"
            ? 3200000
            : path === "character"
              ? 190000
              : 32768,
      handler: async (req, reply) => {
        reply.header("Cache-Control", "no-store");
        if (req.method === "POST")
          requireValue(
            req.headers["content-type"]?.split(";")[0] === "application/json" &&
              (!req.headers.origin ||
                new URL(req.headers.origin).host === req.headers.host),
            "Запрос отклонён",
            403,
          );
        return run(async () => {
          await q("BEGIN");
          try {
            const result = await handle(path, req, reply);
            await q("COMMIT");
            if (path === "register" && req.body && (req.body as any).invite)
              owner?.(true);
            if (
              (path === "sets" || path === "character") &&
              "changedRooms" in result
            )
              for (const id of result.changedRooms ?? [])
                await rooms.notify(id).catch((err) => app.log.error(err));
            if (
              path === "rooms" &&
              req.method === "POST" &&
              !["read", "heartbeat"].includes((req.body as any).action) &&
              "id" in result
            )
              await rooms
                .notify(result.id, req.body as Record<string, any>)
                .catch((err) => app.log.error(err));
            return result;
          } catch (e) {
            await q("ROLLBACK");
            throw e;
          }
        });
      },
    });
  }
}
