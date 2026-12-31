import { isCoin } from "../src/equipment.js";
import { dice } from "../src/dice.js";
import { randomUUID } from "node:crypto";
import { base, type Pack, type Item } from "../src/equipment.js";
import {
  locationKey,
  parentOf,
  separator,
  type PlaceInfo,
} from "../src/rooms.js";
import type { Monster } from "../src/battle.js";
import type { Query } from "./accounts.js";
import { custom, type economyService } from "./economy.js";
import { customMonster } from "./custom.js";
import { baseMonster, type battleService } from "./battle.js";
import type { checkService } from "./checks.js";
import { gates } from "./gates.js";

const format = "mydungeon.scenario";
type Row = Record<string, any>;
const common = "title location after outcome either requires auto".split(" ");
const fields =
  "description formula stat dc private mode tiers options tool quantity consumable success failure advantage disadvantage stealth skill save threat stonework".split(
    " ",
  );
function pick(o: Row, keys: string[]) {
  return Object.fromEntries(
    keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]),
  );
}
function need(ok: unknown, message: string): asserts ok {
  if (!ok) throw Object.assign(Error(message), { statusCode: 400 });
}
function list(value: unknown, label: string): Row[] {
  need(Array.isArray(value), label + " — нужен массив в квадратных скобках");
  value.forEach((v, i) =>
    need(
      v && typeof v === "object" && !Array.isArray(v),
      label + "[" + i + "] — нужен объект в фигурных скобках",
    ),
  );
  return value;
}
function str(
  value: unknown,
  label: string,
  max: number,
  empty = false,
): asserts value is string {
  need(
    typeof value === "string" && (empty || value.trim()) && value.length <= max,
    label +
      " — укажите текст " +
      (empty ? "до " : "от 1 до ") +
      max +
      " символов",
  );
}
function keys(value: Row, label: string, allowed: string[]) {
  for (const key of Object.keys(value))
    need(
      allowed.includes(key),
      label +
        "." +
        key.slice(0, 100) +
        " — неизвестное поле. Проверьте написание или удалите его",
    );
}
function named(path: string, name: unknown) {
  return (
    path + (typeof name === "string" ? " «" + name.slice(0, 100) + "»" : "")
  );
}
function context(err: unknown, label: string): never {
  if (err instanceof Error && (err as any).statusCode === 400)
    need(false, label + " — " + err.message);
  throw err;
}
// Work only on event definitions. Never copy a challenge, fighter or history snapshot.
function references(
  e: Row,
  label: string,
  item: (id: string, path: string) => string,
  monster: (id: string, path: string) => string,
) {
  for (const k of ["requires", "tool"])
    if (e[k] !== undefined) e[k] = item(e[k], label + "." + k);
  if (e.kind === "battle") {
    need(
      Array.isArray(e.monsters) &&
        e.monsters.length > 0 &&
        e.monsters.length <= 50,
      label + ".monsters — выберите от 1 до 50 противников",
    );
    e.monsters = e.monsters.map((id: string, i: number) =>
      monster(id, label + ".monsters[" + i + "]"),
    );
    return;
  }
  for (const k of ["tiers", "success", "failure"]) {
    if (k !== "tiers" && e[k] === undefined) continue;
    if (k !== "tiers") {
      const branch = e[k],
        part = label + "." + k;
      need(
        branch && typeof branch === "object" && !Array.isArray(branch),
        part + " — нужен объект с полями text, hp и items",
      );
      keys(branch, part, ["text", "hp", "items", "ends", "consume"]);
      str(branch.text, part + ".text", 2000, true);
      need(
        Number.isInteger(branch.hp) && Math.abs(branch.hp) <= 999,
        part + ".hp — изменение здоровья от −999 до 999",
      );
      for (const field of ["ends", "consume"])
        if (branch[field] !== undefined)
          need(
            typeof branch[field] === "boolean",
            part + "." + field + " — укажите true или false",
          );
    }
    const path = label + "." + k + (k === "tiers" ? "" : ".items");
    const entries = list(k === "tiers" ? e.tiers : e[k]?.items, path);
    need(
      entries.length <= (k === "tiers" ? 40 : 60),
      path + " — максимум " + (k === "tiers" ? 40 : 60) + " предметов",
    );
    entries.forEach((v, i) => {
      const p = path + "[" + i + "]";
      keys(v, p, ["item", "qty", "threshold"]);
      if (k === "tiers" || typeof v.item !== "string" || !isCoin(v.item))
        v.item = item(v.item, p + ".item");
      need(
        Number.isInteger(v.qty) && v.qty >= 1 && v.qty <= 999,
        p + ".qty — количество от 1 до 999",
      );
      need(
        Number.isInteger(v.threshold ?? 1) &&
          (v.threshold ?? 1) >= 1 &&
          (v.threshold ?? 1) <= 20,
        p + ".threshold — порог от 1 до 20",
      );
    });
  }
}

export async function exportScenario(q: Query, r: Row, places: PlaceInfo[]) {
  const rows = await q(
    "SELECT id,data,created,'check' kind FROM challenges WHERE room=$1 AND data->>'phase' IN ('draft','active') UNION ALL SELECT id,data,created,'battle' FROM battles WHERE room=$1 AND data->>'phase' IN ('draft','active') ORDER BY created,id",
    [r.id],
  );
  const included = new Set(rows.map((row) => row.id));
  function remaining<T extends Row>(copy: T) {
    if (copy.after && !included.has(copy.after)) {
      delete copy.after;
      delete copy.outcome;
      delete copy.auto;
      delete copy.either;
    }
    return copy;
  }
  const rank = new Map<string, number>(
    r.event_order.map((id: string, i: number) => [id, i]),
  );
  rows.sort(
    (a, b) => (rank.get(a.id) ?? rank.size) - (rank.get(b.id) ?? rank.size),
  );
  const items = new Set<string>(),
    monsters = new Set<string>();
  const events = rows.map(({ id, data, kind }) => {
    const e: Row = {
      id,
      kind,
      ...pick(data, common),
      note: r.event_notes[id] ?? "",
    };
    if (kind === "battle")
      Object.assign(e, {
        monsters: data.monsters,
        opening: data.dynamicOpening ? "outcome" : data.opening,
      });
    else Object.assign(e, pick(data, fields));
    remaining(e);
    if (!e.after && e.opening === "outcome") e.opening = "none";
    references(
      e,
      e.title,
      (id) => {
        items.add(id);
        return id;
      },
      (id) => {
        monsters.add(id);
        return id;
      },
    );
    return e;
  });
  const collections = (r.packs as Pack[])
    .map((p) => ({
      id: p.id,
      name: p.name,
      version: p.version,
      items: p.items.filter((i) => items.has(i.id)),
      monsters: (p.monsters ?? []).filter((m) => monsters.has(m.id)),
    }))
    .filter((p) => p.items.length || p.monsters.length);
  return {
    format,
    version: 1,
    locations: places.map((p) =>
      remaining(pick(p, ["path", "description", "note", "after", "outcome"])),
    ),
    events,
    collections,
  };
}

export async function importScenario(
  q: Query,
  r: Row,
  uid: string,
  file: Row,
  economy: Awaited<ReturnType<typeof economyService>>,
  checks: Awaited<ReturnType<typeof checkService>>,
  battle: Awaited<ReturnType<typeof battleService>>,
) {
  need(
    file?.format === format,
    "Поле format должно быть «" + format + "». Выберите JSON сценария",
  );
  need(file.version === 1, "Поле version — поддерживается только версия 1");
  keys(file, "Сценарий", [
    "format",
    "version",
    "events",
    "collections",
    "locations",
  ]);
  const events = list(file.events, "events"),
    locations = list(file.locations, "locations");
  need(
    locations.length <= 500,
    "locations — в комнате может быть до 500 локаций",
  );
  const ids = new Map<string, string>(),
    notes: Record<string, string> = {};
  const current: Pack[] = (await economy.sets(uid)).sets;
  const attach = new Set<string>(r.packs.map((p: Pack) => p.id));
  const assets = new Map<
    string,
    { pack: string; entry: Row; label: string; kind: string }
  >();
  list(file.collections, "collections").forEach((pack, i) => {
    const path = named("collections[" + i + "]", pack.name);
    str(pack.id, path + ".id", 100);
    for (const kind of ["items", "monsters"])
      list(pack[kind], path + "." + kind).forEach((entry, j) => {
        const label = named(path + "." + kind + "[" + j + "]", entry.name);
        str(entry.id, label + ".id", 100);
        need(
          !assets.has(entry.id) &&
            !base.some((b) => b.id === entry.id) &&
            !baseMonster(entry.id),
          label + ".id — идентификатор уже занят",
        );
        assets.set(entry.id, { pack: pack.id, entry, label, kind });
      });
  });
  const missingItems: Item[] = [],
    missingMonsters: Monster[] = [],
    resolved = new Map<string, string>();
  const name = "Восстановлено · " + r.name.slice(0, 50);
  function resolve(kind: "items" | "monsters") {
    return (id: string, path: string) => {
      str(id, path, 100);
      if (kind === "items" ? base.some((i) => i.id === id) : baseMonster(id))
        return id;
      const asset = assets.get(id);
      need(
        asset?.kind === kind,
        path +
          " — " +
          (kind === "items" ? "предмет" : "монстр") +
          " «" +
          id +
          "» не найден. Проверьте id в collections",
      );
      if (resolved.has(id)) return resolved.get(id)!;
      if (
        current
          .find((p) => p.id === asset.pack)
          ?.[kind]?.some((v) => v.id === id)
      ) {
        attach.add(asset.pack);
        resolved.set(id, id);
        return id;
      }
      try {
        const restored =
          kind === "items"
            ? custom(asset.entry as Item, name)
            : customMonster(asset.entry as Monster, []);
        if (kind === "items") missingItems.push(restored as Item);
        else missingMonsters.push(restored as Monster);
        resolved.set(id, restored.id);
        return restored.id;
      } catch (err) {
        context(err, asset.label);
      }
    };
  }
  const places = new Map<string, string>();
  const paths = locations.map((l, i) => {
    const label = named("locations[" + i + "]", l.path);
    keys(l, label, ["path", "note", "description", "after", "outcome"]);
    str(l.path, label + ".path", 512);
    need(
      l.path
        .split(separator)
        .every(
          (n: string) =>
            n.trim() && n === n.trim() && n.length <= 80 && !n.includes("›"),
        ),
      label + ".path — название до 80 символов, разделитель уровней « › »",
    );
    need(
      !places.has(locationKey(l.path)),
      label + ".path — локация повторяется",
    );
    places.set(locationKey(l.path), l.path);
    for (const k of ["note", "description"])
      if (l[k] !== undefined) str(l[k], label + "." + k, 4000, true);
    return label;
  });
  const labels = events.map((e, i) => {
    const label = named("events[" + i + "]", e.title);
    str(e.id, label + ".id", 100);
    need(
      !ids.has(e.id),
      label + ".id — повторяется идентификатор «" + e.id + "»",
    );
    const id = randomUUID();
    ids.set(e.id, id);
    need(
      e.kind === "check" || e.kind === "battle",
      label + ".kind — укажите check или battle",
    );
    keys(e, label, [
      "id",
      "kind",
      "note",
      ...common,
      ...(e.kind === "check" ? fields : ["monsters", "opening"]),
    ]);
    str(e.title, label + ".title", 100);
    if (e.note !== undefined) {
      str(e.note, label + ".note", 4000, true);
      notes[id] = e.note;
    }
    if (e.location !== undefined) {
      str(e.location, label + ".location", 512, true);
      need(
        !e.location || places.has(locationKey(e.location)),
        label +
          ".location — локация «" +
          e.location +
          "» не найдена в locations",
      );
      e.location = places.get(locationKey(e.location));
    }
    for (const key of [
      "either",
      "auto",
      "private",
      "consumable",
      "advantage",
      "disadvantage",
      "stealth",
      "stonework",
      "save",
    ])
      if (e[key] !== undefined)
        need(
          typeof e[key] === "boolean",
          label + "." + key + " — укажите true или false",
        );
    if (e.kind === "check") {
      str(e.description, label + ".description", 1000, true);
      need(
        dice(e.formula),
        label + ".formula — неверная формула броска. Пример 1к20",
      );
      need(
        !(e.advantage && e.disadvantage),
        label + ".advantage — выберите только преимущество или помеху",
      );
      if (e.quantity !== undefined)
        need(
          Number.isInteger(e.quantity) && e.quantity >= 1 && e.quantity <= 999,
          label + ".quantity — укажите количество от 1 до 999",
        );
      need(
        Number.isInteger(e.stat) && e.stat >= 0 && e.stat < 6,
        label + ".stat — номер характеристики от 0 до 5",
      );
      need(
        e.dc === null || (Number.isInteger(e.dc) && Math.abs(e.dc) <= 999),
        label + ".dc — сложность от −999 до 999 или null",
      );
      need(
        ["check", "story", "individual", "group"].includes(e.mode),
        label + ".mode — укажите check, story, individual или group",
      );
      need(
        typeof e.private === "boolean",
        label + ".private — укажите true или false",
      );
    } else
      need(
        ["none", "heroes", "monsters", "outcome"].includes(e.opening ?? "none"),
        label + ".opening — укажите none, heroes, monsters или outcome",
      );
    references(e, label, resolve("items"), resolve("monsters"));
    return label;
  });

  function dependency(e: Row, label: string) {
    if (e.outcome !== undefined) str(e.outcome, label + ".outcome", 100);
    if (e.after === undefined) {
      need(
        !e.outcome && !e.auto,
        label + ".after — укажите предшествующее событие",
      );
      return undefined;
    }
    str(e.after, label + ".after", 100);
    need(
      ids.has(e.after),
      label +
        ".after — событие «" +
        String(e.after).slice(0, 100) +
        "» не найдено в events",
    );
    return ids.get(e.after);
  }
  const planned = events.map((e, i) => ({
    e,
    id: ids.get(e.id)!,
    after: dependency(e, labels[i]),
    label: labels[i],
  }));
  const tree = locations.map((l, i) => {
    const parent = parentOf(l.path);
    need(
      !parent || places.get(locationKey(parent)) === parent,
      paths[i] + ".path — отсутствует родительская локация «" + parent + "»",
    );
    return {
      path: l.path,
      active: false,
      description: l.description,
      note: l.note,
      after: dependency(l, paths[i]),
      outcome: l.outcome,
    };
  });
  // Room commands run in one transaction. Any failure below rolls back the replacement and restored pack.
  const restored = missingItems.length + missingMonsters.length;
  if (restored) {
    const id = randomUUID();
    await q(
      "INSERT INTO gear_sets(id,owner,name,version,items,monsters) VALUES($1,$2,$3,1,$4,$5)",
      [
        id,
        uid,
        name,
        JSON.stringify(missingItems),
        JSON.stringify(missingMonsters),
      ],
    );
    attach.add(id);
  }
  await economy.attach(uid, r.id, [...attach]);
  const catalog = [
    ...current.filter((p) => attach.has(p.id)).flatMap((p) => p.items),
    ...missingItems,
    ...base,
  ];
  await q("DELETE FROM battles WHERE room=$1", [r.id]);
  await q("DELETE FROM challenges WHERE room=$1", [r.id]);
  await q("DELETE FROM room_events WHERE room=$1 AND place IS NOT NULL", [
    r.id,
  ]);
  await q("UPDATE vitality SET place='' WHERE room=$1", [r.id]);
  const pending = new Map(planned.map((v) => [v.id, v]));
  while (pending.size) {
    const before = pending.size;
    for (const [id, { after, e, label }] of pending) {
      if (after && pending.has(after)) continue;
      try {
        const gate = { ...pick(e, common), after };
        if (e.kind === "battle")
          await battle(r.id, uid, true, [], catalog, {
            ...gate,
            op: "save",
            id,
            monsters: e.monsters,
            opening: e.opening,
          });
        else
          await checks(r.id, uid, true, [], catalog, {
            op: "save",
            id,
            spec: { ...gate, ...pick(e, fields) },
          });
        pending.delete(id);
      } catch (err) {
        context(err, label);
      }
    }
    need(
      pending.size < before,
      pending.values().next().value?.label +
        ".after — замкнутая цепочка зависимостей",
    );
  }
  const gate = await gates(q, r.id, [], catalog);
  tree.forEach((l, i) => {
    try {
      gate.clean(l, "");
    } catch (err) {
      context(err, paths[i] + ".outcome");
    }
  });
  await q(
    "UPDATE rooms SET places=$1,event_order=$2,event_notes=$3 WHERE id=$4",
    [
      JSON.stringify(tree),
      JSON.stringify([...ids.values()]),
      JSON.stringify(notes),
      r.id,
    ],
  );
  return restored;
}
