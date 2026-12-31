import type { Query } from "./accounts.js";
import type { Battle, Fighter } from "../src/battle.js";
import { isDeepStrictEqual } from "node:util";

type Change = {
  hero: string;
  path: string[];
  before?: unknown;
  after?: unknown;
};
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
function diff(
  hero: string,
  path: string[],
  before: unknown,
  after: unknown,
  out: Change[],
) {
  if (isDeepStrictEqual(before, after)) return;
  if (object(before) && object(after)) {
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)]))
      diff(hero, [...path, key], before[key], after[key], out);
  } else out.push({ hero, path, before, after });
}
async function vitals(q: Query, room: string) {
  return new Map(
    (
      await q(
        "SELECT hero,hp,dead,bag FROM vitality WHERE room=$1 FOR UPDATE",
        [room],
      )
    ).map(({ hero, ...data }) => [hero, data]),
  );
}
export async function setupHistory(q: Query) {
  await q(
    "CREATE TABLE IF NOT EXISTS battle_steps(battle uuid REFERENCES battles(id) ON DELETE CASCADE, revision integer, previous jsonb NOT NULL, changes jsonb NOT NULL, label text NOT NULL, trade uuid, PRIMARY KEY(battle,revision))",
  );
}
// Called inside the same transaction as the action, including inventory transfers.
export async function recordStep(
  q: Query,
  room: string,
  cmd: Record<string, any>,
  battleId?: string,
) {
  if (cmd.action === "economy" && cmd.op === "accept") {
    const [trade] = await q(
      "SELECT s.battle FROM battle_steps s JOIN battles b ON b.id=s.battle WHERE b.room=$1 AND s.trade::text=$2",
      [room, cmd.tradeId],
    );
    battleId = trade?.battle;
  }
  if (!battleId) return;
  const [row] = await q(
    "SELECT data FROM battles WHERE room=$1 AND id::text=$2 AND data->>'phase'='active'",
    [room, battleId],
  );
  if (!row) return;
  const b: Battle = row.data;
  if (cmd.action === "battle" && cmd.id !== b.id) return;
  const before = await vitals(q, room);
  return async () => {
    const [next] = await q("SELECT data FROM battles WHERE room=$1 AND id=$2", [
      room,
      b.id,
    ]);
    if (!next || next.data.phase !== "active") {
      await q("DELETE FROM battle_steps WHERE battle=$1", [b.id]);
      return;
    }
    const accepted = cmd.action === "economy" && cmd.op === "accept";
    if (!accepted && next.data.revision === b.revision) return;
    const changes: Change[] = [];
    for (const [hero, data] of await vitals(q, room))
      if (before.has(hero)) diff(hero, [], before.get(hero), data, changes);
    if (accepted) {
      await q(
        "UPDATE battle_steps SET changes=changes || $1::jsonb WHERE battle=$2 AND trade=$3",
        [JSON.stringify(changes), b.id, cmd.tradeId],
      );
      return;
    }
    const transfer = cmd.action === "economy";
    await q(
      "INSERT INTO battle_steps(battle,revision,previous,changes,label,trade) VALUES($1,$2,$3,$4,$5,$6)",
      [
        b.id,
        b.revision,
        JSON.stringify(b),
        JSON.stringify(changes),
        transfer ? "Передача зелья" : next.data.last,
        transfer ? cmd.id : null,
      ],
    );
  };
}
// Insert without reordering existing combatants or resetting the current turn.
export function insertByInitiative(b: Battle, f: Fighter) {
  const current = b.fighters[b.index];
  const pos = b.fighters.findIndex(
    (other) =>
      other.initiative < f.initiative ||
      (other.initiative === f.initiative && other.dex < f.dex),
  );
  b.fighters.splice(pos < 0 ? b.fighters.length : pos, 0, f);
  b.index = b.fighters.indexOf(current);
}
export async function undoStep(
  q: Query,
  room: string,
  b: Battle & { undo: Record<string, unknown> },
) {
  const [step] = await q(
    "SELECT * FROM battle_steps WHERE battle=$1 ORDER BY revision DESC LIMIT 1 FOR UPDATE",
    [b.id],
  );
  if (!step)
    throw Object.assign(Error("Нет действий для отмены"), { statusCode: 409 });
  const data = await vitals(q, room);
  const touched = new Set<string>();
  const conflict = () => {
    throw Object.assign(
      Error(
        "Ресурсы изменились вне боя. Проверьте здоровье и инвентарь героя.",
      ),
      { statusCode: 409 },
    );
  };
  for (const { hero, path, before, after } of step.changes as Change[]) {
    let obj = data.get(hero);
    for (const key of path.slice(0, -1)) {
      if (!obj || !Object.hasOwn(obj, key)) conflict();
      obj = obj[key];
    }
    const key = path.at(-1)!;
    if (!obj || !isDeepStrictEqual(obj[key], after)) conflict();
    if (before === undefined) delete obj[key];
    else obj[key] = before;
    touched.add(hero);
  }
  for (const hero of touched) {
    const v = data.get(hero);
    await q(
      "UPDATE vitality SET hp=$1,dead=$2,bag=$3 WHERE room=$4 AND hero=$5",
      [v.hp, v.dead, JSON.stringify(v.bag), room, hero],
    );
  }
  if (step.trade)
    await q("DELETE FROM trades WHERE room=$1 AND id=$2", [room, step.trade]);
  await q("DELETE FROM battle_steps WHERE battle=$1 AND revision=$2", [
    b.id,
    step.revision,
  ]);
  // A location transition is independent of the action being undone.
  for (const f of b.fighters) {
    if (f.user && f.arrived && !step.previous.undo[f.id]) {
      insertByInitiative(step.previous, f);
      step.previous.undo[f.id] = b.undo[f.id];
    }
  }
  await q("UPDATE battles SET data=$1 WHERE room=$2 AND id=$3", [
    JSON.stringify({
      ...step.previous,
      fx: undefined,
      rollFeedback: undefined,
      revision: b.revision + 1,
    }),
    room,
    b.id,
  ]);
  return step.label;
}
