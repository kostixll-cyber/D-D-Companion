import {
  charges as remaining,
  limits,
  setCharges,
} from "../src/progression.js";
import {
  immuneToSleep,
  sleepTargets,
  splitDarts,
  missileFormula,
} from "../src/areaSpells.js";
import { local, locationKey } from "../src/rooms.js";
import { testBonus } from "../src/skills.js";
import { clearTurn, d20 as savingDie, usePower } from "./monsterActions.js";
import {
  charges,
  closeAttack,
  effectiveMode,
  runningStart,
  speed,
} from "../src/monsterActions.js";
import { dice } from "../src/dice.js";
import { setupHistory, undoStep, insertByInitiative } from "./battleHistory.js";
import { throwDice } from "./roll.js";
import { spellbook, spellStats } from "../src/magic.js";
import { advantage } from "../src/battle.js";
import { slotMax } from "../src/equipment.js";
import { randomInt, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  type Monster,
  type Battle,
  type Fighter,
  canAttack,
  critical,
  hit,
} from "../src/battle.js";
import { uuid, fullName, type Member } from "../src/rooms.js";
import {
  penalties,
  heroAttacks,
  type Item,
  type Bag,
} from "../src/equipment.js";
import { mod, signed } from "../src/rules.js";
import { rolled } from "../src/dice.js";
import { gates } from "./gates.js";
import type { Query } from "./accounts.js";
const monsters: Monster[] = JSON.parse(
  readFileSync(new URL("../public/bestiary.json", import.meta.url), "utf8"),
);
const library = new Map(monsters.map((m) => [m.id, m]));
export const baseMonster = (id: string) => library.has(id);
type Undo = {
  hp: number;
  items: { item: string; event?: string; original?: boolean }[];
  slots: number;
  higher?: Record<number, number>;
  antitoxin?: number;
  surgeUsed?: number;
  wind?: boolean;
  mageArmor?: boolean;
};
type Saved = Battle & { dynamicOpening?: boolean; undo: Record<string, Undo> };
const die = () => randomInt(1, 21);
const base = {
  dead: false,
  stable: false,
  success: 0,
  failure: 0,
  reaction: true,
};

function addHeroes(
  b: Saved,
  members: Member[],
  catalog: Item[],
  exclude: string[],
  arriving = false,
) {
  const units = b.fighters;
  const added: Fighter[] = [];
  for (const m of members) {
    const h = m.character;
    if (
      !local(m, b) ||
      !m.active ||
      m.dead ||
      !m.hp ||
      exclude.includes(h.id) ||
      units.some((f) => f.id === h.id)
    )
      continue;
    const dex = mod(h.values[1]),
      gear = penalties(h, m.bag, catalog),
      d = gear.blocked ? Math.min(die(), die()) : die();
    b.undo[h.id] ??= {
      hp: 0,
      items: [],
      slots: 0,
      antitoxin: m.bag.antitoxinUntil,
      surgeUsed: m.bag.surgeUsed,
      wind: m.bag.windUsed,
      mageArmor: m.bag.mageArmor,
    };
    const fighter: Fighter = {
      arrived: arriving || undefined,
      ...base,
      id: h.id,
      user: m.userId,
      name: fullName(h),
      hp: m.hp,
      max: h.hp,
      ac: h.ac,
      initiative: d + dex,
      dex,
      die: d,
      gear,
      attacks: heroAttacks(h, m.bag, catalog),
      sequence: [],
      bonus: h.classId === "fighter",
    };
    if (arriving) insertByInitiative(b, fighter);
    else units.push(fighter);
    added.push(fighter);
  }
  return added;
}

function updateEnding(b: Battle) {
  if (b.phase !== "active") return;
  const allies = b.fighters.filter((f) => f.user),
    enemies = b.fighters.filter((f) => f.monster);
  const resolution =
    allies.length && allies.every((f) => f.dead)
      ? "defeat"
      : enemies.length && enemies.every((f) => f.dead)
        ? "victory"
        : undefined;
  if (!resolution) {
    delete b.endsAt;
    delete b.resolution;
  } else if (b.resolution !== resolution || !b.endsAt) {
    b.resolution = resolution;
    b.endsAt = Date.now() + 30000;
  }
}
function check(
  value: unknown,
  msg = "Проверьте параметры боя",
  status = 400,
): asserts value {
  if (!value) throw Object.assign(Error(msg), { statusCode: status });
}
export async function battleService(
  q: Query,
  log: (
    room: string,
    text: string,
    key?: string,
    place?: string,
  ) => Promise<void>,
) {
  await q(
    "CREATE TABLE IF NOT EXISTS battles(id uuid PRIMARY KEY,room uuid REFERENCES rooms(id),data jsonb NOT NULL,created timestamptz DEFAULT clock_timestamp())",
  );
  await q("DROP INDEX IF EXISTS live_battle");
  await q(
    "CREATE UNIQUE INDEX IF NOT EXISTS live_battle_location ON battles(room,(COALESCE(data->>'location',''))) WHERE data->>'phase'='active'",
  );
  await setupHistory(q);
  return async function battle(
    room: string,
    uid: string,
    master: boolean,
    members: Member[],
    catalog: Item[],
    cmd?: Record<string, any>,
    use?: (user: string, args: Record<string, any>) => Promise<unknown>,
    autoStart = false,
    arrival = false,
  ) {
    const book = new Map(library);
    const [config] = await q("SELECT packs FROM rooms WHERE id=$1", [room]);
    for (const pack of config.packs)
      for (const m of pack.monsters ?? []) book.set(m.id, m);
    const rows: Saved[] = (
      await q(
        "SELECT data FROM battles WHERE room=$1 AND (data->>'phase' IN ('active','draft') OR id IN (SELECT id FROM battles WHERE room=$1 AND data->>'phase' IN ('done','cancelled') AND jsonb_array_length(data->'fighters')>0 ORDER BY COALESCE((data->>'closedAt')::bigint,0) DESC,created DESC LIMIT 20)) ORDER BY (data->>'phase'='active') DESC,COALESCE((data->>'closedAt')::bigint,0) DESC,created DESC",
        [room],
      )
    ).map((r) => r.data);
    const member = (id: string) => members.find((m) => m.character.id === id);
    for (const b of rows.filter((x) => x.phase === "active"))
      for (const f of b.fighters) {
        const m = member(f.id);
        if (m) {
          f.ac = m.character.ac;
          f.hp = m.hp;
          f.dead = !!m.dead;
          f.gear = penalties(m.character, m.bag, catalog);
          f.attacks = heroAttacks(m.character, m.bag, catalog);
          if (f.hp) {
            f.stable = false;
            f.failure = f.success = 0;
          }
        }
      }
    for (const live of rows.filter((x) => x.phase === "active")) {
      const end = live.endsAt;
      updateEnding(live);
      if (end !== live.endsAt)
        await q("UPDATE battles SET data=$1 WHERE room=$2 AND id=$3", [
          JSON.stringify(live),
          room,
          live.id,
        ]);
    }
    if (arrival) {
      for (const live of rows.filter(
        (b) =>
          b.phase === "active" && !!b.location && !b.endsAt && !b.resolution,
      )) {
        const added = addHeroes(
          live,
          members,
          catalog,
          live.exclude ?? [],
          true,
        );
        if (added.length) {
          delete live.fx;
          delete live.rollFeedback;
          live.revision++;
          await q("UPDATE battles SET data=$1 WHERE room=$2 AND id=$3", [
            JSON.stringify(live),
            room,
            live.id,
          ]);
          await log(
            room,
            "В бой вступили · " +
              added
                .map((f) => f.name + " (инициатива " + f.initiative + ")")
                .join(", "),
            undefined,
            locationKey(live.location),
          );
        }
      }
    }
    if (!cmd && master) {
      for (const live of rows.filter((b) => b.phase === "active")) {
        const [last] = await q(
          "SELECT label FROM battle_steps WHERE battle=$1 ORDER BY revision DESC LIMIT 1",
          [live.id],
        );
        live.undoLabel = last?.label;
      }
    }
    if (!cmd)
      return rows
        .filter(
          (b) =>
            master ||
            (b.phase === "draft" ? b.announced : b.fighters.length > 0),
        )
        .map(({ undo, after, requires, either, outcome, ...b }) =>
          master
            ? { ...b, after, requires, either, outcome }
            : b.phase === "draft"
              ? {
                  id: b.id,
                  title: b.title,
                  phase: b.phase,
                  location: b.location,
                  announced: true,
                  onEntry: b.onEntry,
                  requires,
                  monsters: [],
                  fighters: [],
                  revision: b.revision,
                  index: 0,
                  last: "",
                  round: 0,
                  actions: [],
                  bonus: false,
                }
              : { ...b, monsters: [] },
        );
    const { id } = cmd;
    let op = cmd.op;
    check(typeof id === "string" && uuid.test(id));
    const owner = () => check(master, "Только мастер управляет боем", 403);
    const gate = await gates(q, room, members, catalog);
    const previous = rows.find((x) => x.id === id);
    const editing = op === "edit" && previous?.phase === "active";
    if (op === "save" || op === "edit") {
      owner();
      check(
        typeof cmd.title === "string" &&
          cmd.title.trim() &&
          cmd.title.length <= 100 &&
          Array.isArray(cmd.monsters) &&
          cmd.monsters.length &&
          cmd.monsters.length <= 50 &&
          cmd.monsters.every((x: string) => book.has(x)),
        "Выберите от 1 до 50 противников",
      );
      const exclude = cmd.exclude ?? [];
      check(
        Array.isArray(exclude) &&
          exclude.every((v) => typeof v === "string" && uuid.test(v)),
      );
      if (op === "edit")
        check(
          previous &&
            ["active", "draft"].includes(previous.phase) &&
            previous.revision === cmd.revision,
          "Бой изменился. Откройте редактор снова",
          409,
        );
      check(
        !cmd.auto || cmd.after,
        "Для автозапуска выберите предшествующее событие",
      );
      const draft: Saved = {
        auto: cmd.auto === true,
        exclude,
        id,
        ...gate.clean(cmd, id),
        opening: ["heroes", "monsters", "outcome"].includes(cmd.opening)
          ? cmd.opening
          : "none",
        phase: "draft",
        title: cmd.title.trim(),
        monsters: cmd.monsters,
        revision: 0,
        round: 0,
        index: 0,
        actions: [],
        bonus: false,
        fighters: [],
        last: "",
        undo: {},
      };
      if (op === "edit" && previous) {
        if (!editing) {
          draft.revision = previous.revision + 1;
          await q("UPDATE battles SET data=$1 WHERE id=$2 AND room=$3", [
            JSON.stringify(draft),
            id,
            room,
          ]);
          return [];
        }
        check(
          !previous.request && !previous.pending,
          "Сначала завершите действие",
          409,
        );
        previous.title = draft.title;
        check(
          locationKey(previous.location) === locationKey(draft.location),
          "Нельзя переместить активный бой",
          409,
        );
        previous.monsters = draft.monsters;
        previous.exclude = exclude;
        if (previous.opening !== draft.opening) delete previous.dynamicOpening;
        previous.opening = draft.opening;
      } else {
        check(
          (
            await q(
              "INSERT INTO battles(id,room,data) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id",
              [id, room, JSON.stringify(draft)],
            )
          ).length,
          "Бой уже записан",
          409,
        );
        return [];
      }
    }
    const b = rows.find((x) => x.id === id);
    check(
      b && b.revision === cmd.revision && ["active", "draft"].includes(b.phase),
      "Состояние боя изменилось",
      409,
    );
    if (b.endsAt)
      check(
        [
          "finish",
          "adjust",
          "edit",
          "undo",
          "reset",
          "cancel",
          "delete",
        ].includes(op),
        "Бой окончен. Ожидается завершение события",
        409,
      );
    delete b.rollFeedback;
    delete b.fx;
    if (op === "undo") {
      owner();
      check(b.phase === "active", "Бой не идёт", 409);
      const label = await undoStep(q, room, b);
      await log(
        room,
        "Отменено · " + label,
        undefined,
        locationKey(b.location),
      );
      return [];
    }
    const waitingForEntry =
      op === "start" &&
      b.phase === "draft" &&
      !!b.location &&
      !members.some((m) => local(m, b) && m.active && !m.dead && m.hp);
    if (waitingForEntry) op = "announce";
    if (op === "announce" || (op === "withdraw" && b.phase === "draft")) {
      owner();
      check(
        b.phase === "draft" &&
          (b.requires || waitingForEntry || b.onEntry) &&
          !!b.announced === (op === "withdraw"),
        "Состояние события изменилось",
        409,
      );
      if (op === "announce") {
        check(
          b.either || gate.ready({ after: b.after, outcome: b.outcome }),
          "Сначала завершите предыдущее событие",
          409,
        );
        b.announced = true;
        if (waitingForEntry) {
          check(gate.ready(b), "Условия запуска ещё не выполнены", 409);
          b.onEntry = true;
        }
      } else {
        delete b.announced;
        delete b.onEntry;
      }
      b.revision++;
      await q("UPDATE battles SET data=$1 WHERE room=$2 AND id=$3", [
        JSON.stringify(b),
        room,
        id,
      ]);
      await log(
        room,
        (b.announced ? "Открыто событие · " : "Возвращено в планы · ") +
          b.title,
        undefined,
        locationKey(b.location),
      );
      return [];
    }
    const units = b.fighters;
    const actor = units[b.index];
    let target = units.find((t) => t.id === cmd!.target);
    const controls = (f: Fighter) =>
      f.monster ? master : f.user === uid && member(f.id)?.active;

    function begin() {
      clearTurn(b!);
      const f = units[b!.index];
      const m = member(f.id),
        h = m?.character;
      b!.surge = !!(
        f.hp &&
        h?.classId === "fighter" &&
        h.level >= 2 &&
        (m!.bag.surgeUsed ?? 0) < (h.level >= 17 ? 2 : 1)
      );
      b!.cunning = !!(f.hp && h?.classId === "rogue" && h.level >= 2);
      f.reaction = true;
      b!.actions = ["*"];
      b!.bonus =
        f.hp > 0 && f.bonus && (!f.user || !member(f.id)?.bag.windUsed);
      delete b!.turnMode;
      delete b!.request;
      delete b!.pending;
    }
    function next() {
      for (let n = 0; n < units.length * 11; n++) {
        b!.index = (b!.index + 1) % units.length;
        if (!b!.index) b!.round++;
        const f = units[b!.index];
        if (f.sleep) {
          if (--f.sleep === 0) delete f.sleep;
          continue;
        }
        if (!f.dead && !f.stable && (f.monster || member(f.id)?.active)) break;
      }
      begin();
    }
    function spent() {
      if (!b!.actions.length && !b!.bonus && !b!.surge && !b!.cunning) {
        if (
          actor.monster &&
          (actor.disengaged || actor.dash) &&
          (b!.moved ?? 0) <
            speed(book.get(actor.monster)!) * (actor.dash ? 2 : 1)
        )
          return;
        next();
      }
    }
    function health(f: Fighter, delta: number, crit = false) {
      if (delta < 0) delete f.sleep;
      const old = f.hp;
      f.hp = Math.min(f.max, Math.max(0, old + delta));
      if (f.user) b!.undo[f.id].hp += f.hp - old;
      if (f.hp) {
        f.success = f.failure = 0;
        f.stable = false;
        f.dead = false;
      } else if (delta < 0) {
        if (!old) {
          f.stable = false;
          f.failure += crit ? 2 : 1;
        }
        if (f.monster || -delta - old >= f.max || f.failure >= 3) f.dead = true;
      }
    }
    let note = "";
    if (op === "start" || editing) {
      owner();
      if (!editing) {
        check(
          b.phase === "draft" &&
            !rows.some(
              (x) =>
                x.phase === "active" &&
                locationKey(x.location) === locationKey(b.location),
            ) &&
            (autoStart ||
              !(
                await q(
                  "SELECT data->>'location' AS location FROM challenges WHERE room=$1 AND data->>'phase'='active' AND data->>'queued' IS DISTINCT FROM 'true'",
                  [room],
                )
              ).some(
                (x) => locationKey(x.location) === locationKey(b.location),
              )),
          "Завершите текущее событие",
          409,
        );
        check(gate.ready(b), "Условия запуска ещё не выполнены", 409);
      }
      const exclude = cmd.exclude ?? b.exclude ?? [];
      check(Array.isArray(exclude));
      const initial = units.slice();
      const remaining = b.monsters.slice();
      const keep = cmd.keep ?? initial.map((f) => f.id);
      check(Array.isArray(keep));
      if (editing) {
        for (const f of initial) {
          if (
            f.monster &&
            keep.includes(f.id) &&
            remaining.includes(f.monster)
          ) {
            remaining.splice(remaining.indexOf(f.monster), 1);
            continue;
          }
          if (f.user && !exclude.includes(f.id)) continue;
          units.splice(units.indexOf(f), 1);
        }
      }
      b.exclude = exclude;
      addHeroes(b, members, catalog, exclude);
      check(
        units.some((f) => f.user),
        "Добавьте героя в бой",
      );
      const rolls = new Map<string, number>(),
        count = new Map<string, number>();
      for (const f of initial)
        if (f.monster) {
          rolls.set(f.monster, f.die);
          count.set(
            f.monster,
            Math.max(
              count.get(f.monster) ?? 0,
              Number(f.name.split("№").at(-1)) || 0,
            ),
          );
        }
      for (const key of remaining) {
        const m = book.get(key)!,
          dex = mod(m.stats[1]),
          d = rolls.get(key) ?? die(),
          n = (count.get(key) ?? 0) + 1;
        rolls.set(key, d);
        count.set(key, n);
        units.push({
          ...base,
          id: randomUUID(),
          monster: key,
          light: key === "will-o-wisp" ? 5 : undefined,
          icon: m.icon,
          name: m.name + " №" + n,
          hp: m.hp,
          max: m.hp,
          ac: m.ac,
          initiative: d + dex,
          dex,
          die: d,
          attacks: m.attacks,
          sequence: m.sequence,
          bonus: m.bonus,
        });
      }
      if (!editing)
        units.sort((a, b) => b.initiative - a.initiative || b.dex - a.dex);
      if (b.opening === "outcome") {
        const result = gate.result(b.after);
        check(
          result === "success" || result === "failure",
          "Для преимущества нужна завершённая проверка со сложностью",
        );
        b.dynamicOpening = true;
        b.opening = result === "success" ? "heroes" : "monsters";
      }
      if (editing) {
        const same = units.indexOf(actor);
        b.index = same >= 0 ? same : Math.min(b.index, units.length - 1);
        if (same < 0) begin();
        note = "Изменён состав боя · " + b.title;
      } else {
        delete b.announced;
        b.phase = "active";
        b.round = 1;
        begin();
        note = "Начало боя · " + b.title;
      }
    } else if (op === "cancel" || op === "reset" || op === "delete") {
      owner();
      if (op !== "cancel") check(b.phase === "active", "Бой уже закрыт");
      for (const [hero, u] of Object.entries(b.undo)) {
        const [row] = await q(
          "SELECT v.hp,v.bag,c.data FROM vitality v JOIN characters c ON c.id=v.hero WHERE room=$1 AND hero=$2 FOR UPDATE",
          [room, hero],
        );
        const bag: Bag = row.bag;
        bag.surgeUsed = u.surgeUsed;
        bag.windUsed = u.wind;
        bag.mageArmor = u.mageArmor;
        bag.antitoxinUntil = u.antitoxin;
        for (const [key, amount] of Object.entries(u.higher ?? {}))
          setCharges(
            bag,
            +key,
            Math.min(limits(row.data)[+key - 1], remaining(bag, +key) + amount),
          );
        bag.slots = Math.max(
          0,
          Math.min(slotMax(row.data), bag.slots - u.slots),
        );
        for (const { item, event, original } of u.items.toReversed()) {
          if (original && bag.original)
            bag.original[item] = (bag.original[item] ?? 0) + 1;
          bag.items[item] = (bag.items[item] ?? 0) + 1;
          if (event) {
            bag.finds ??= {};
            const lots = (bag.finds[item] ??= []);
            const lot = lots.find((l) => l.event === event);
            if (lot) lot.qty++;
            else lots.push({ event, qty: 1 });
          }
        }
        await q(
          "UPDATE vitality SET hp=$1,dead=false,bag=$2 WHERE room=$3 AND hero=$4",
          [
            Math.min(row.data.hp, Math.max(0, row.hp - u.hp)),
            JSON.stringify(bag),
            room,
            hero,
          ],
        );
      }
      if (op === "delete") {
        await q("DELETE FROM battles WHERE room=$1 AND id=$2", [room, id]);
        await log(
          room,
          "Удалён бой · " + b.title,
          undefined,
          locationKey(b.location),
        );
        return [];
      }
      if (op === "reset") {
        if (b.dynamicOpening) b.opening = "outcome";
        delete b.dynamicOpening;
        delete b.onEntry;
        clearTurn(b);
        delete b.endsAt;
        delete b.resolution;
        Object.assign(b, {
          phase: "draft",
          round: 0,
          index: 0,
          actions: [],
          bonus: false,
          fighters: [],
          last: "",
          undo: {},
          revision: b.revision + 1,
        });
        delete b.request;
        delete b.pending;
        delete b.turnMode;
        await q("UPDATE battles SET data=$1 WHERE room=$2 AND id=$3", [
          JSON.stringify(b),
          room,
          id,
        ]);
        await log(
          room,
          "Бой возвращён в планы · " + b.title,
          undefined,
          locationKey(b.location),
        );
        return [];
      }
      b.phase = "cancelled";
      note = "Бой отменён · " + b.title;
    } else {
      check(b.phase === "active", "Бой не начат");
      if (actor.sleep && !["finish", "adjust", "end", "move"].includes(op))
        check(false, "Участник спит", 409);
      if (op === "request") {
        check(
          actor.user && controls(actor) && actor.hp && !b.pending && !b.request,
          "Недоступно",
          403,
        );
        const action = cmd.actionType;
        check(!target?.ethereal, "Цель на Эфирном плане");
        check(["attack", "use", "bonus", "cast"].includes(action));
        if (action === "cast") {
          const m = member(actor.id)!;
          check(
            !actor.gear?.blocked,
            "Снимите доспех или щит без владения для использования магии",
          );
          const spell = spellbook(m.character, m.bag).spells.find(
            (s) => s.id === cmd!.spell,
          );
          const circle = cmd.circle ?? spell?.level;
          check(
            spell &&
              b.actions.includes("*") &&
              Number.isInteger(circle) &&
              (spell.level
                ? circle >= spell.level &&
                  circle <= limits(m.character).length &&
                  remaining(m.bag, circle) > 0
                : circle === 0),
            "Заклинание недоступно",
          );
          check(
            target &&
              !target.dead &&
              (spell.id === "armor"
                ? !!target.user
                : spell.kind === "manual" ||
                  !!target.user === (spell.kind === "heal")),
            "Выберите подходящую цель",
          );
          cmd.circle = circle;
          if (spell.id === "missile" || spell.id === "sleep") {
            const darts = spell.id === "missile";
            const ids =
              cmd.targets ?? Array(darts ? circle + 2 : 1).fill(target.id);
            check(
              Array.isArray(ids) &&
                ids.length > 0 &&
                ids[0] === target.id &&
                (darts
                  ? ids.length === circle + 2
                  : ids.length <= units.length &&
                    new Set(ids).size === ids.length) &&
                ids.every((id) =>
                  units.some(
                    (f) =>
                      f.id === id &&
                      !f.dead &&
                      !f.ethereal &&
                      (!darts || !!f.monster),
                  ),
                ),
              "Проверьте число и доступность целей",
            );
            cmd.targets = ids;
          } else delete cmd.targets;
          check(["normal", "adv", "dis"].includes(cmd.mode));
        }
        if (action === "attack")
          check(
            target?.monster &&
              !target.dead &&
              Number.isInteger(cmd.attack) &&
              actor.attacks[cmd.attack] &&
              canAttack(b, actor.attacks[cmd.attack]) &&
              ["normal", "adv", "dis"].includes(cmd.mode),
          );
        if (action === "use")
          check(
            target?.user &&
              !target.dead &&
              b.actions.includes("*") &&
              catalog.some((i) => i.id === cmd!.item && i.usable) &&
              member(actor.id)!.bag.items[cmd.item],
          );
        if (action === "bonus") check(b.bonus);
        b.request = {
          op: action,
          sneak: action === "attack" && cmd.sneak === true,
          circle: action === "cast" ? cmd.circle : undefined,
          targets: action === "cast" ? cmd.targets : undefined,
          spell: action === "cast" ? cmd.spell : undefined,
          target: target?.id,
          item: action === "use" ? cmd.item : undefined,
          attack: action === "attack" ? cmd.attack : undefined,
          mode:
            action === "attack" || action === "cast"
              ? effectiveMode(
                  b,
                  actor,
                  target,
                  b.turnMode ?? (advantage(b, actor) ? "adv" : "normal"),
                  action === "attack" &&
                    closeAttack(actor.attacks[cmd.attack]?.key),
                  action === "attack",
                )
              : undefined,
        };
        note = actor.name + " · ожидается бросок мастера";

        if (cmd.digital === true) op = "resolve";
      }
      const digital = op === "resolve";
      if (op === "request") {
        // The player opted for a physical roll recorded by the master.
      } else if (op === "surge" || op === "cunning") {
        const m = member(actor.id);
        check(
          m && actor.hp && controls(actor) && !b.request && !b.pending,
          "Не ваш ход",
          403,
        );
        if (op === "surge") {
          check(
            b.surge && !b.actions.length,
            "Сначала используйте основное действие",
            409,
          );
          b.surge = false;
          b.actions = ["*"];
          m.bag.surgeUsed = (m.bag.surgeUsed ?? 0) + 1;
          await q("UPDATE vitality SET bag=$1 WHERE room=$2 AND hero=$3", [
            JSON.stringify(m.bag),
            room,
            actor.id,
          ]);
          note = actor.name + " · Всплеск действий";
        } else {
          check(
            b.cunning && ["dash", "disengage", "hide"].includes(cmd.power),
            "Бонусное действие недоступно",
          );
          b.cunning = false;
          if (cmd.power === "hide") {
            check(cmd.confirmed === true, "Подтвердите проверку Скрытности");
            actor.hiddenFrom = units.filter((x) => x.monster).map((x) => x.id);
          }
          if (cmd.power === "dash") actor.dash = true;
          if (cmd.power === "disengage") actor.disengaged = true;
          note =
            actor.name +
            " · Хитрое действие · " +
            (cmd.power === "hide"
              ? "Засада"
              : cmd.power === "dash"
                ? "Рывок"
                : "Отход");
          spent();
        }
      } else if (op === "wake") {
        check(
          controls(actor) &&
            actor.hp &&
            !actor.ethereal &&
            target?.sleep &&
            !target.ethereal &&
            b.actions.includes("*") &&
            !b.pending &&
            !b.request,
          "Нельзя разбудить цель",
          409,
        );
        delete target.sleep;
        note = actor.name + " будит " + target.name;
        b.actions = [];
        spent();
      } else if (op === "mode") {
        owner();
        check(
          actor.user &&
            !b.pending &&
            ["normal", "adv", "dis"].includes(cmd.mode),
        );
        b.turnMode = cmd.mode;
        if (b.request && b.request.mode)
          b.request.mode = effectiveMode(
            b,
            actor,
            units.find((f) => f.id === b.request!.target),
            cmd.mode,
            b.request.op === "attack" &&
              closeAttack(actor.attacks[b.request.attack!]?.key),
            b.request.op === "attack",
          );
        note =
          actor.name +
          " · " +
          (
            {
              adv: "преимущество",
              dis: "помеха",
              normal: "обычный бросок",
            } as Record<string, string>
          )[cmd.mode];
      } else if (op === "finish") {
        owner();
        if (
          !b.resolution &&
          (cmd.resolution === "victory" || cmd.resolution === "defeat")
        )
          b.resolution = cmd.resolution;
        b.phase = "done";
        note =
          (b.resolution === "victory"
            ? "Победа"
            : b.resolution === "defeat"
              ? "Поражение"
              : "Бой завершён") +
          " · " +
          b.title;
      } else if (op === "adjust") {
        owner();
        check(
          target &&
            Number.isInteger(cmd.delta) &&
            cmd.delta &&
            Math.abs(cmd.delta) <= 999,
        );
        health(target, cmd.delta);
        note = target.name + " · коррекция " + signed(cmd.delta) + " ОЗ";
      } else if (op === "move") {
        owner();
        check(target && [1, -1].includes(cmd.direction) && !b.pending);
        const from = units.indexOf(target),
          to = from + cmd.direction;
        check(units[to]);
        units.splice(from, 1);
        units.splice(to, 0, target);
        b.index = units.indexOf(actor);
        note = "Изменена очередь · " + target.name;
      } else if (op === "stand") {
        check(
          actor.prone &&
            actor.hp &&
            controls(actor) &&
            !b.pending &&
            !b.request,
          "Нельзя встать",
          403,
        );
        actor.prone = false;
        note = actor.name + " · встаёт, тратит половину скорости";
      } else if (op === "travel") {
        owner();
        check(actor.monster && actor.hp && !b.pending && !actor.ethereal);
        const max = speed(book.get(actor.monster)!) * (actor.dash ? 2 : 1);
        check(
          Number.isInteger(cmd.feet) &&
            cmd.feet > 0 &&
            cmd.feet + (b.moved ?? 0) <= max,
          "Недостаточно перемещения",
        );
        b.moved = (b.moved ?? 0) + cmd.feet;
        note =
          actor.name +
          " · перемещение " +
          cmd.feet +
          " фт." +
          (actor.disengaged ? " · без провоцирования атак" : "");
        spent();
      } else if (op === "opportunity") {
        owner();
        check(
          actor.monster &&
            actor.hp &&
            !actor.disengaged &&
            !actor.ethereal &&
            !b.pending &&
            target?.user &&
            target.hp &&
            !target.sleep &&
            target.reaction &&
            !actor.hiddenFrom?.includes(target.id) &&
            cmd.confirm === true,
          "Провоцированная атака недоступна",
        );
        const weapon = target.attacks.find((a) => closeAttack(a.key));
        check(weapon, "Нет оружия ближнего боя");
        const mode = effectiveMode(b, target, actor, "normal");
        const reactions = mode === "normal" ? [die()] : [die(), die()];
        b.fx = {
          kind: "attack",
          title: "Провоцированная атака",
          values: reactions,
          mode,
          target: actor.id,
        };
        const r = hit(reactions, mode, weapon.bonus, actor.ac);
        target.reaction = false;
        const formula = r.critical ? critical(weapon.formula) : weapon.formula;
        const damage = r.hit
          ? Math.max(
              0,
              /^\d+$/.test(formula)
                ? Number(formula)
                : rolled(formula, throwDice(formula))!,
            )
          : 0;
        if (damage) health(actor, -damage);
        note =
          target.name +
          " · провоцированная атака → " +
          actor.name +
          " · " +
          r.result +
          signed(weapon.bonus) +
          (r.hit ? " · урон " + damage : " · промах");
        if (actor.dead) next();
      } else if (op === "reveal") {
        owner();
        check(target?.hiddenFrom?.length, "Цель не скрыта");
        delete target.hiddenFrom;
        note = target.name + " · обнаружен";
      } else if (op === "reaction") {
        check(
          target &&
            controls(target) &&
            target.hp &&
            target.reaction &&
            !target.dead,
          "Реакция недоступна",
          403,
        );
        target.reaction = false;
        note = target.name + " · реакция";
      } else if (op === "withdraw") {
        check(
          master || (controls(actor) && actor.hp && !b.pending),
          "Не ваш ход",
          403,
        );
        delete b.request;
        note = "Действие отозвано";
      } else if (op === "end") {
        check(
          master || (controls(actor) && actor.hp && !b.pending),
          "Не ваш ход",
          403,
        );
        next();
        note = actor.name + " · конец хода";
      } else {
        if (digital) {
          check(actor.user && controls(actor), "Не ваш ход", 403);
          check(
            !actor.hp || b.pending || b.request,
            "Сначала выберите действие",
            409,
          );
          op = !actor.hp ? "death" : b.pending ? "damage" : b.request!.op;
          cmd = {};
        } else if (op !== "manual") owner();
        else
          check(controls(actor) && !b.request && !b.pending, "Не ваш ход", 403);
        if (actor.user && actor.hp && !b.pending && op !== "manual") {
          check(
            b.request && op === b.request.op,
            "Сначала игрок выбирает действие",
            409,
          );
          cmd = { ...cmd, ...b.request };
          target = units.find((t) => t.id === cmd!.target);
          delete b.request;
        }
        check(!actor.dead && !actor.stable, "Участник пропускает ход");
        let extra: ReturnType<typeof usePower> | undefined;
        if (op === "bonus" && actor.monster && !b.pending) {
          extra = usePower(
            b,
            actor,
            book.get(actor.monster)!,
            target,
            cmd,
            member,
            health,
          );
          if (extra.attack !== undefined) {
            op = "attack";
            cmd.attack = extra.attack;
            cmd.mode ??= "normal";
          }
        }
        if (extra && extra.attack === undefined) {
          note = extra.note;
          spent();
        } else if (!actor.hp) {
          if (digital) cmd.roll = die();
          else owner();
          check(
            op === "death" &&
              actor.user &&
              Number.isInteger(cmd.roll) &&
              cmd.roll >= 1 &&
              cmd.roll <= 20,
            "Введите к20 спасброска",
          );
          if (cmd.roll === 20) health(actor, 1);
          else if (cmd.roll >= 10) actor.success++;
          else actor.failure += cmd.roll === 1 ? 2 : 1;
          if (digital)
            b.rollFeedback = {
              total: cmd.roll,
              passed: cmd.roll >= 10,
              label: "Спасбросок от смерти",
            };
          b.fx = {
            kind: "roll",
            title: "Спасбросок от смерти",
            values: [cmd.roll],
          };
          actor.dead = actor.failure >= 3;
          actor.stable = actor.success >= 3;
          note = actor.name + " · спасбросок от смерти · " + cmd.roll;
          if (!actor.hp) next();
        } else if (b.pending) {
          const p = b.pending,
            t = units.find((x) => x.id === p.target)!;
          check(op === "damage" && t && !t.dead, "Ожидается урон");
          const faces: number[] = [];
          if (digital && !/^\d+$/.test(p.formula))
            cmd.rolls = throwDice(p.formula, faces);
          const total = /^\d+$/.test(p.formula)
            ? Number(p.formula)
            : rolled(p.formula, cmd.rolls);
          check(total !== null, "Проверьте кости урона");
          b.fx = {
            kind: p.heal ? "heal" : "damage",
            title: p.name + " → " + t.name,
            target: t.id,
            formula: p.formula,
            values: dice(p.formula) ? cmd.rolls : [],
            faces,
            total: Math.max(total, 0),
          };
          if (p.sleep) {
            const sleepers = sleepTargets(
              units.filter(
                (f) =>
                  p.sleep!.includes(f.id) &&
                  !immuneToSleep(f, member(f.id)?.character.race),
              ),
              total,
            );
            for (const f of sleepers) {
              f.sleep = 10;
              f.prone = true;
              f.reaction = false;
            }
            note =
              actor.name +
              " · Сон · " +
              total +
              " ОЗ · " +
              (sleepers.map((x) => x.name).join(", ") || "Никто не уснул");
            b.fx.kind = "magic";
            b.fx.spell = "sleep";
            b.fx.title = note;
            if (actor.sleep) b.bonus = false;
          } else if (p.darts) {
            const messages = splitDarts(p.darts).map(({ id, count }, i) => {
              const f = units.find((x) => x.id === id);
              check(f && !f.dead && !f.ethereal, "Цель больше недоступна", 409);
              const damage = cmd!.rolls[i] + count;
              health(f, -damage);
              return f.name + " × " + count + " · " + damage + " урона";
            });
            note = actor.name + " · Волшебная стрела → " + messages.join(" / ");
            b.fx.title = note;
          } else {
            const before = t.hp;
            health(t, (p.heal ? 1 : -1) * Math.max(total, 0), p.critical);
            if (
              p.melee &&
              before &&
              !t.hp &&
              ["gnoll", "giant-hyena"].includes(actor.monster ?? "")
            )
              b.rampage = true;
            note =
              actor.name +
              " → " +
              t.name +
              " · " +
              Math.max(total, 0) +
              (p.heal ? " лечения · " : " урона · ") +
              p.name +
              (Array.isArray(cmd.rolls) && cmd.rolls.length
                ? " · кости " + cmd.rolls.join(" + ")
                : "");
            if (p.heal && !before && t.hp) note += " · снова в сознании";
          }
          delete b.pending;
          spent();
        } else if (op === "cast") {
          const m = member(actor.id);
          check(
            m &&
              target &&
              !target.ethereal &&
              !target.dead &&
              b.actions.includes("*"),
            "Цель недоступна",
          );
          check(
            !actor.gear?.blocked,
            "Снимите доспех или щит без владения для использования магии",
          );
          const spell = spellbook(m.character, m.bag).spells.find(
            (s) => s.id === cmd!.spell,
          );
          check(
            spell &&
              (!spell.level || remaining(m.bag, cmd.circle ?? spell.level) > 0),
            "Нет доступных ячеек",
          );
          const circle = cmd.circle ?? spell.level;
          const { bonus, dc, formula } = spellStats(spell, m.character, circle);
          const darts: string[] | undefined =
            spell.id === "missile"
              ? (cmd.targets ?? Array(circle + 2).fill(target.id))
              : undefined;
          const sleep: string[] | undefined =
            spell.id === "sleep" ? (cmd.targets ?? [target.id]) : undefined;
          let lands = true,
            crit = false;
          const d20 = (v: number) => Number.isInteger(v) && v >= 1 && v <= 20;
          note = actor.name + " · " + spell.name + " → " + target.name;
          if (spell.kind === "attack") {
            if (digital)
              cmd.rolls = cmd.mode === "normal" ? [die()] : [die(), die()];
            check(
              Array.isArray(cmd.rolls) &&
                cmd.rolls.every(d20) &&
                cmd.rolls.length === (cmd.mode === "normal" ? 1 : 2),
              "Введите к20",
            );
            const r = hit(cmd.rolls, cmd.mode, bonus, target.ac);
            if (digital)
              b.rollFeedback = {
                total: r.result + bonus,
                passed: r.hit,
                label: r.hit ? "Попадание" : "Промах",
              };
            lands = r.hit;
            crit = r.critical;
            note +=
              " · " +
              r.result +
              signed(bonus) +
              (lands
                ? crit
                  ? " · критическое попадание"
                  : " · попадание"
                : " · промах");
            if (lands && spell.id === "shock") target.reaction = false;
          } else if (spell.kind === "save") {
            if (digital) cmd.roll = die();
            check(d20(cmd.roll), "Введите к20 спасброска");
            const save =
              cmd.roll + (book.get(target.monster!)?.dexSave ?? target.dex);
            lands = !!target.sleep || save < dc;
            if (digital)
              b.rollFeedback = {
                total: save,
                passed: lands,
                label: lands
                  ? "Враг не прошёл спасбросок"
                  : "Враг прошёл спасбросок",
              };
            note +=
              " · Ловкость " +
              save +
              " против " +
              dc +
              (lands ? " · провал" : " · успех");
          }
          b.fx = {
            kind: "magic",
            title: spell.name + " → " + target.name,
            target: target.id,
            spell: spell.id,
            values:
              spell.kind === "attack"
                ? cmd.rolls
                : spell.kind === "save"
                  ? [cmd.roll]
                  : [],
            mode: spell.kind === "attack" ? cmd.mode : undefined,
          };
          if (spell.id === "armor") {
            const recipient = member(target.id);
            check(
              recipient &&
                !catalog.some(
                  (i) =>
                    i.kind === "armor" &&
                    !i.shield &&
                    recipient.bag.equipped.includes(i.id),
                ),
              "Нужен герой без доспехов",
            );
            recipient.bag.mageArmor = true;
            target.ac =
              13 +
              mod(recipient.character.values[1]) +
              (catalog.find(
                (i) => i.shield && recipient.bag.equipped.includes(i.id),
              )?.ac ?? 0);
            note += " · КД " + target.ac + " до отдыха";
            await q("UPDATE vitality SET bag=$1 WHERE room=$2 AND hero=$3", [
              JSON.stringify(recipient.bag),
              room,
              target.id,
            ]);
          }
          if (spell.level) {
            setCharges(m.bag, circle, remaining(m.bag, circle) - 1);
            const undo = b.undo[m.character.id];
            if (circle === 1) undo.slots--;
            else {
              undo.higher ??= {};
              undo.higher[circle] = (undo.higher[circle] ?? 0) + 1;
            }
            await q("UPDATE vitality SET bag=$1 WHERE room=$2 AND hero=$3", [
              JSON.stringify(m.bag),
              room,
              m.character.id,
            ]);
          }
          b.actions = [];
          if (lands && formula)
            b.pending = {
              name: spell.name,
              target: target.id,
              darts,
              sleep,
              formula: darts
                ? missileFormula(darts)
                : crit
                  ? critical(formula)
                  : formula,
              critical: crit,
              heal: spell.kind === "heal",
            };
          else spent();
        } else if (op === "attack") {
          const a = actor.attacks[cmd.attack];
          const melee = closeAttack(a?.key) && cmd.thrown !== true;
          if (actor.monster) {
            check(["normal", "adv", "dis"].includes(cmd.mode));
            cmd.mode = effectiveMode(
              b,
              actor,
              target,
              advantage(b, actor) ? "adv" : cmd.mode,
              melee,
            );
          }
          if (digital || (extra && cmd.rolls === undefined))
            cmd.rolls = cmd.mode === "normal" ? [die()] : [die(), die()];
          check(
            Number.isInteger(cmd.attack) &&
              a &&
              (!!extra || canAttack(b, a)) &&
              !actor.ethereal &&
              !target?.ethereal &&
              target &&
              !target.dead &&
              !!actor.monster !== !!target.monster,
            "Атака недоступна",
          );
          check(
            ["normal", "adv", "dis"].includes(cmd.mode) &&
              Array.isArray(cmd.rolls) &&
              cmd.rolls.length === (cmd.mode === "normal" ? 1 : 2) &&
              cmd.rolls.every(
                (v: number) => Number.isInteger(v) && v >= 1 && v <= 20,
              ),
            "Проверьте к20",
          );
          if (!extra) {
            const h = member(actor.id)?.character;
            if (h?.classId === "fighter" && b.actions.includes("*"))
              b.actions = [
                a.key,
                ...Array([5, 11, 20].filter((n) => h.level >= n).length).fill(
                  "weapon",
                ),
              ];
            else if (b.actions.includes("*"))
              b.actions = actor.sequence.includes(a.key)
                ? [...actor.sequence]
                : [a.key];
            b.actions.splice(
              b.actions.indexOf(
                b.actions.includes("weapon") ? "weapon" : a.key,
              ),
              1,
            );
          }
          delete actor.hiddenFrom;
          const r = hit(cmd.rolls, cmd.mode, a.bonus, target.ac);
          const champion = member(actor.id)?.character;
          if (
            champion?.classId === "fighter" &&
            champion.level >= 3 &&
            r.result >= (champion.level >= 15 ? 18 : 19)
          )
            r.hit = r.critical = true;
          if (target.sleep && melee && r.hit) r.critical = true;
          if (digital)
            b.rollFeedback = {
              total: r.result + a.bonus,
              passed: r.hit,
              label: r.critical
                ? "Критическое попадание"
                : r.hit
                  ? "Попадание"
                  : "Промах",
            };
          note =
            actor.name +
            " → " +
            target.name +
            " · " +
            a.name +
            " · " +
            r.result +
            signed(a.bonus) +
            " против КД " +
            target.ac +
            " · " +
            (r.critical
              ? "критическое попадание"
              : r.hit
                ? "попадание"
                : "промах");
          if (extra) note = extra.note + " · " + note;
          b.fx = {
            kind: "attack",
            title: a.name + " → " + target.name,
            target: target.id,
            values: cmd.rolls,
            mode: cmd.mode,
          };
          const rush = charges[actor.monster ?? ""];
          if (cmd.charge === true) {
            check(
              !extra && rush && a.key === rush[1],
              "Эта атака не даёт натиск",
            );
            const distance = runningStart(actor.monster!);
            b.moved = Math.max(distance, b.moved ?? 0);
            if (r.hit) {
              const h = member(target.id)!.character;
              const saves = [savingDie(cmd.save)];
              if (target.gear?.blocked) saves.push(savingDie(cmd.secondSave));
              b.fx.extra = saves;
              const save =
                Math.min(...saves) +
                testBonus(h, { stat: 0, save: true }).modifier;
              if (save < rush[0]) target.prone = true;
              if (target.prone) b.knocked = target.id;
              note +=
                " · Сила " +
                save +
                " против " +
                rush[0] +
                (target.prone ? " · цель лежит" : " · устоял");
            }
          }
          let formula = a.formula;
          if (
            champion?.classId === "rogue" &&
            cmd.mode !== "dis" &&
            (cmd.mode === "adv" || cmd.sneak) &&
            catalog.some(
              (i) => i.id === a.key && ["best", "dex"].includes(i.stat ?? ""),
            )
          ) {
            const d = dice(formula);
            if (d) {
              formula =
                d.expression +
                "+" +
                Math.ceil(champion.level / 2) +
                "к6" +
                (d.bonus ? signed(d.bonus) : "");
              if (r.hit) note += " · Скрытая атака";
            }
          }
          if (actor.divine && melee) {
            const d = dice(formula);
            formula = d
              ? d.expression +
                "+" +
                actor.divine +
                "к6" +
                (d.bonus ? signed(d.bonus) : "")
              : actor.divine + "к6+" + formula;
            note += " · излучение +" + actor.divine + "к6";
          }
          if (r.hit)
            b.pending = {
              melee,
              target: target.id,
              formula: r.critical ? critical(formula) : formula,
              critical: r.critical,
              name: a.name,
            };
          else spent();
        } else if (op === "bonus") {
          check(b.bonus, "Бонусное действие недоступно");
          if (actor.user) {
            if (digital) cmd.roll = randomInt(1, 11);
            check(
              Number.isInteger(cmd.roll) && cmd.roll >= 1 && cmd.roll <= 10,
              "Введите к10",
            );
            const m = member(actor.id)!;
            const before = actor.hp;
            b.fx = {
              kind: "heal",
              title: "Второе дыхание",
              formula: "1к10",
              values: [cmd.roll],
              total: cmd.roll + m.character.level,
            };
            health(actor, cmd.roll + m.character.level);
            note =
              actor.name +
              " · Второе дыхание · " +
              cmd.roll +
              signed(m.character.level) +
              " · восстановлено " +
              (actor.hp - before) +
              " ОЗ";
            m.bag.windUsed = true;
            await q("UPDATE vitality SET bag=$1 WHERE room=$2 AND hero=$3", [
              JSON.stringify(m.bag),
              room,
              actor.id,
            ]);
          }
          b.bonus = false;

          spent();
        } else if (op === "use") {
          check(
            actor.user &&
              target?.user &&
              !target.dead &&
              b.actions.includes("*") &&
              use,
            "Применение недоступно",
          );
          const m = member(actor.id)!,
            recipient = member(target.id)!;
          check(catalog.some((i) => i.id === cmd!.item && i.usable));
          const count = catalog.find((i) => i.id === cmd!.item)?.dice;
          const faces: number[] = [];
          if (digital && count) cmd.roll = throwDice(count + "к4", faces)[0];
          if (count)
            b.fx = {
              kind: "heal",
              title: "Зелье",
              target: target.id,
              formula: count + "к4",
              values: [cmd.roll],
              faces,
            };
          const event = m.bag.finds?.[cmd.item]?.at(-1)?.event;
          const original = m.bag.original?.[cmd.item] === m.bag.items[cmd.item];
          const slots = recipient.bag.slots;
          await use(actor.user, {
            op: "use",
            item: cmd.item,
            userId: target.user,
            roll: cmd.roll,
            id: randomUUID(),
          });
          b.undo[actor.id].items.push({ item: cmd.item, event, original });
          b.undo[target.id].slots += recipient.bag.slots - slots;
          health(target, recipient.hp - target.hp);
          b.actions = [];
          note =
            actor.name +
            " · " +
            catalog.find((i) => i.id === cmd!.item)?.name +
            " → " +
            target.name +
            (count ? " · кости " + cmd.roll : "");
          spent();
        } else if (op === "manual") {
          check(b.actions.length);
          b.actions = [];
          note = actor.name + " · действие за столом";
          spent();
        } else check(false);
      }
      for (const f of units)
        if (f.user)
          await q(
            "UPDATE vitality SET hp=$1,dead=$2 WHERE room=$3 AND hero=$4",
            [f.hp, f.dead, room, f.id],
          );
    }
    if (
      ["attack", "cast"].includes(op) &&
      Array.isArray(cmd.rolls) &&
      cmd.rolls.length === 2
    )
      note += " · к20: " + cmd.rolls.join(" / ");
    updateEnding(b);
    if (b.phase !== "active") {
      delete b.endsAt;
      if (b.phase === "cancelled") delete b.resolution;
    }
    b.last = note;
    b.revision++;
    if (["done", "cancelled"].includes(b.phase)) {
      b.undo = {};
      b.closedAt = Date.now();
    }
    await q("UPDATE battles SET data=$1 WHERE room=$2 AND id=$3", [
      JSON.stringify(b),
      room,
      id,
    ]);
    if (b.fighters.length)
      await log(room, note, undefined, locationKey(b.location));
    return [];
  };
}
