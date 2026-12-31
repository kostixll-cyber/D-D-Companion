import { randomUUID } from "node:crypto";
import {
  conditions,
  uuid,
  type Desk,
  type JournalNpc,
  type Member,
  type PlaceInfo,
} from "../src/rooms.js";
import { dice } from "../src/dice.js";
import { throwDice } from "./roll.js";
import type { Query } from "./accounts.js";

type Notebook = {
  diary?: string;
  npcs?: JournalNpc[];
  conditions?: Desk["conditions"];
  poll?: {
    id: string;
    question: string;
    options: string[];
    votes: Record<string, number>;
    closed: boolean;
  };
  rolls?: Desk["rolls"];
  messages?: Desk["messages"];
};

function requireValid(
  value: unknown,
  message = "Проверьте данные",
  status = 400,
): asserts value {
  if (!value) throw Object.assign(Error(message), { statusCode: status });
}
function field(v: unknown, limit: number, optional = false) {
  requireValid(
    typeof v === "string" &&
      v.length <= limit &&
      (optional || v.trim()) &&
      !v.includes("\0"),
  );
  return v.trim();
}
export async function setupDesk(q: Query) {
  await q(
    "CREATE TABLE IF NOT EXISTS room_notebooks(room uuid REFERENCES rooms(id) ON DELETE CASCADE,owner uuid NOT NULL,data jsonb NOT NULL,PRIMARY KEY(room,owner))",
  );
  await q(
    "CREATE TABLE IF NOT EXISTS room_trails(room uuid REFERENCES rooms(id) ON DELETE CASCADE,hero uuid NOT NULL,path text NOT NULL,PRIMARY KEY(room,hero,path))",
  );
}

// The room row is already locked by roomService. Never return the stored notebook.
export async function deskSnapshot(
  q: Query,
  id: string,
  gm: string,
  uid: string,
  members: Member[],
  places: PlaceInfo[],
  b: Record<string, any>,
) {
  const master = gm === uid;
  const me = members.find((m) => m.userId === uid);
  requireValid(master || me, "Нет доступа", 403);
  const books = await q(
    "SELECT owner,data FROM room_notebooks WHERE room=$1 AND (owner=$2 OR owner=$3)",
    [id, gm, uid],
  );
  const shared: Notebook = books.find((row) => row.owner === gm)?.data ?? {};
  const mine: Notebook = master
    ? shared
    : (books.find((row) => row.owner === uid)?.data ?? {});
  const save = (owner: string, book: Notebook) =>
    q(
      "INSERT INTO room_notebooks(room,owner,data) VALUES($1,$2,$3) ON CONFLICT(room,owner) DO UPDATE SET data=excluded.data",
      [id, owner, JSON.stringify(book)],
    );
  const gmOnly = () => requireValid(master, "Только для мастера", 403);
  if (b.action === "journal") {
    if (b.op === "diary") {
      requireValid(
        b.previous === (mine.diary ?? ""),
        "Запись уже изменена. Скопируйте свой текст и откройте дневник заново.",
        409,
      );
      field(b.text, 6000, true);
      mine.diary = b.text;
      await save(uid, mine);
    } else {
      gmOnly();
      const list = (shared.npcs ??= []);
      if (b.op === "npc") {
        const n = b.npc;
        requireValid(
          n &&
            typeof n.id === "string" &&
            uuid.test(n.id) &&
            Number.isInteger(n.seed) &&
            n.seed >= 0 &&
            n.seed <= 2147483647,
        );
        const npc = {
          id: n.id,
          name: field(n.name, 60),
          place: field(n.place, 200, true),
          attitude: field(n.attitude, 40, true),
          notes: field(n.notes, 500, true),
          seed: n.seed,
        };
        const i = list.findIndex((a) => a.id === n.id);
        if (i < 0) {
          requireValid(list.length < 40, "В справочнике уже 40 персонажей");
          list.push(npc);
        } else list[i] = npc;
      } else {
        requireValid(b.op === "removeNpc" && list.some((n) => n.id === b.id));
        shared.npcs = list.filter((n) => n.id !== b.id);
      }
      await save(gm, shared);
    }
  }
  if (b.action === "desk") {
    if (b.op !== "vote") gmOnly();
    const poll = shared.poll;
    switch (b.op) {
      case "secret": {
        const d = dice(b.formula);
        requireValid(d, "Проверьте формулу броска");
        const faces: number[] = [];
        const total = throwDice(d.formula, faces).reduce(
          (a, v) => a + v,
          d.bonus,
        );
        shared.rolls = [
          { at: new Date().toISOString(), formula: d.formula, total, faces },
          ...(shared.rolls ?? []),
        ].slice(0, 8);
        break;
      }
      case "message": {
        const target = members.find((m) => m.userId === b.to);
        requireValid(target, "Выберите участника");
        const msg = {
          id: randomUUID(),
          text: field(b.text, 500),
          at: new Date().toISOString(),
          to: target.userId,
        };
        const [row] = await q(
          "SELECT data FROM room_notebooks WHERE room=$1 AND owner=$2",
          [id, target.userId],
        );
        const inbox: Notebook = row?.data ?? {};
        for (const book of [shared, inbox])
          book.messages = [msg, ...(book.messages ?? [])].slice(0, 12);
        await save(target.userId, inbox);
        break;
      }
      case "condition": {
        requireValid(
          members.some((m) => m.character.id === b.hero) &&
            conditions.includes(b.label) &&
            typeof b.enabled === "boolean",
        );
        const statuses = (shared.conditions ??= {});
        const set = new Set(statuses[b.hero] ?? []);
        if (b.enabled) set.add(b.label);
        else set.delete(b.label);
        if (set.size) statuses[b.hero] = [...set];
        else delete statuses[b.hero];
        break;
      }
      case "open": {
        requireValid(
          !poll || poll.closed,
          "Сначала завершите голосование",
          409,
        );
        requireValid(
          Array.isArray(b.options) &&
            b.options.length >= 2 &&
            b.options.length <= 5,
        );
        const options = b.options.map((o: unknown) => field(o, 60));
        requireValid(
          new Set(options.map((s: string) => s.toLowerCase())).size ===
            options.length,
          "Варианты должны отличаться",
        );
        shared.poll = {
          id: randomUUID(),
          question: field(b.question, 150),
          options,
          votes: {},
          closed: false,
        };
        break;
      }
      case "close":
      case "vote": {
        requireValid(
          poll && !poll.closed && poll.id === b.id,
          "Голосование уже завершилось",
          409,
        );
        if (b.op === "close") poll.closed = true;
        else {
          requireValid(me?.active, "Голосуют только активные игроки", 403);
          requireValid(
            Number.isInteger(b.index) &&
              b.index >= 0 &&
              b.index < poll.options.length,
          );
          poll.votes[uid] = b.index;
        }
        break;
      }
      default:
        requireValid(false);
    }
    await save(gm, shared);
  }
  const desk: Desk = {};
  const poll = shared.poll;
  if (poll)
    desk.poll = {
      id: poll.id,
      question: poll.question,
      options: poll.options,
      closed: poll.closed,
      mine: poll.votes[uid],
      counts: poll.options.map(
        (_, i) => Object.values(poll.votes).filter((v) => v === i).length,
      ),
    };
  if (shared.conditions)
    desk.conditions = Object.fromEntries(
      members
        .filter((m) => shared.conditions?.[m.character.id])
        .map((m) => [m.character.id, shared.conditions![m.character.id]]),
    );
  desk.latest = mine.messages?.[0]?.id;
  if (b.panel === "tools" || b.action === "desk") {
    desk.messages = mine.messages ?? [];
    if (master) desk.rolls = shared.rolls ?? [];
  }
  if (b.panel !== "journal" && b.action !== "journal") return { desk };
  const trails = await q(
    "SELECT DISTINCT path FROM room_trails WHERE room=$1 AND ($2 OR hero=$3)",
    [id, master, me?.character.id ?? null],
  );
  const visited = new Set(trails.map((r) => r.path));
  for (const m of members)
    if ((master || m === me) && m.place) visited.add(m.place);
  return {
    desk,
    journal: {
      diary: mine.diary ?? "",
      npcs: shared.npcs ?? [],
      visited: places.filter((p) => visited.has(p.path)).map((p) => p.path),
    },
  };
}
