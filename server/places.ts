import { randomUUID } from "node:crypto";
import { canJoin, sharedLineup } from "./checks.js";
import type { Query } from "./accounts.js";
import {
  adjacent,
  locationKey,
  parentOf,
  separator,
  type PlaceInfo,
} from "../src/rooms.js";
import { gates } from "./gates.js";

function ensure(
  ok: unknown,
  msg = "Проверьте локацию",
  status = 400,
): asserts ok {
  if (!ok) throw Object.assign(Error(msg), { statusCode: status });
}
function field(value: unknown, max = 4000) {
  ensure(
    typeof value === "string" && value.length <= max,
    "Проверьте длину текста",
  );
  return value.trim();
}
// Apply the same path mapping to live state, history and undo snapshots in the room transaction.
async function remap(q: Query, id: string, changes: Map<string, string>) {
  // Match exact paths even on PostgreSQL installations with a C locale.
  const args = [id, JSON.stringify(Object.fromEntries(changes))];
  const normalized = [
    id,
    JSON.stringify(
      Object.fromEntries(
        [...changes].map(([from, to]) => [locationKey(from), locationKey(to)]),
      ),
    ),
  ];
  const lookup = "jsonb_each_text($2::jsonb) AS paths(src,dest)";
  await q(
    `WITH moved AS (DELETE FROM room_trails WHERE room=$1 AND path IN (SELECT src FROM ${lookup}) RETURNING hero,path)
    INSERT INTO room_trails(room,hero,path) SELECT $1,hero,dest FROM moved JOIN ${lookup} ON path=src WHERE dest<>'' ON CONFLICT DO NOTHING`,
    args,
  );
  await q(
    `UPDATE vitality SET place=dest FROM ${lookup} WHERE room=$1 AND place=src`,
    args,
  );
  await q(
    `UPDATE room_events SET place=dest FROM ${lookup} WHERE room=$1 AND place=src`,
    normalized,
  );
  // Older free-form location names can differ in whitespace and case.
  const aliases = await q(
    "SELECT DISTINCT data->>'location' path FROM challenges WHERE room=$1 UNION SELECT data->>'location' FROM battles WHERE room=$1 UNION SELECT previous->>'location' FROM battle_steps WHERE battle IN (SELECT id FROM battles WHERE room=$1)",
    [id],
  );
  const byKey = new Map(
    [...changes].map(([from, to]) => [locationKey(from), to]),
  );
  for (const { path } of aliases) {
    const dest = byKey.get(locationKey(path));
    if (dest !== undefined) changes.set(path, dest);
  }
  const eventArgs = [id, JSON.stringify(Object.fromEntries(changes))];
  for (const table of ["challenges", "battles"]) {
    await q(
      `UPDATE ${table} SET data=jsonb_set(data,'{location}',to_jsonb(dest)) FROM ${lookup} WHERE room=$1 AND data->>'location'=src`,
      eventArgs,
    );
  }
  await q(
    `UPDATE battle_steps SET previous=jsonb_set(previous,'{location}',to_jsonb(dest)) FROM ${lookup} WHERE battle IN (SELECT id FROM battles WHERE room=$1) AND previous->>'location'=src`,
    eventArgs,
  );
}
export async function locations(
  q: Query,
  r: any,
  uid: string,
  cmd: any,
  me: any,
) {
  const id = r.id,
    master = r.master === uid;
  const places: PlaceInfo[] = r.places ?? [];
  const index = new Map(places.map((p) => [locationKey(p.path), p]));
  const find = (path: string) => index.get(locationKey(path));
  let dirty = !r.places;
  function add(path: string, active: boolean) {
    let prefix = "";
    for (const name of path.split(separator)) {
      ensure(
        name.trim() && name.length <= 80,
        "Название локации должно содержать от 1 до 80 символов. Лимит — 500 локаций",
      );
      const next: string = prefix
        ? prefix + separator + name.trim()
        : name.trim();
      const known = find(next);
      prefix = known?.path ?? next;
      if (!known) {
        ensure(active || places.length < 500, "Лимит — 500 локаций");
        const entry = {
          path: prefix,
          active: find(prefix.split(separator)[0])?.active ?? active,
        };
        places.push(entry);
        index.set(locationKey(prefix), entry);
        dirty = true;
      }
    }
    return prefix;
  }
  if (!r.places) {
    const old = await q(
      "SELECT data->>'location' path,data->>'phase' phase FROM challenges WHERE room=$1 UNION SELECT data->>'location',data->>'phase' FROM battles WHERE room=$1",
      [id],
    );
    for (const row of old) if (row.path) add(row.path, true);
    const activeRoots = new Set(
      old
        .filter((x) => x.phase === "active" && x.path)
        .map((x) => find(x.path)?.path.split(separator)[0]),
    );
    for (const p of places)
      p.active = activeRoots.has(p.path.split(separator)[0]);
    const live = old.find((x) => x.path && x.phase === "active");
    if (live)
      await q("UPDATE vitality SET place=$2 WHERE room=$1", [
        id,
        find(live.path)?.path,
      ]);
  }
  const spec =
    cmd.action === "check" && cmd.op === "save"
      ? cmd.spec
      : cmd.action === "battle" && ["save", "edit"].includes(cmd.op)
        ? cmd
        : null;
  if (master && spec) {
    if (spec.location)
      spec.location = field(spec.location, 512)
        ? add(field(spec.location, 512), false)
        : "";
    if (cmd.note !== undefined) {
      const note = field(cmd.note);
      await q(
        "UPDATE rooms SET event_notes=jsonb_set(event_notes,ARRAY[$2::text],to_jsonb($3::text)) WHERE id=$1",
        [id, cmd.id, note],
      );
      r.event_notes = { ...r.event_notes, [cmd.id]: note };
    }
  }
  if (master && ["battle", "check"].includes(cmd.action) && cmd.op === "delete")
    await q("UPDATE rooms SET event_notes=event_notes-$2::text WHERE id=$1", [
      id,
      cmd.id,
    ]);
  const gate =
    places.some((p) => p.after) || (cmd.action === "place" && cmd.after)
      ? await gates(q, id, [], [])
      : null;
  function accessible(p: PlaceInfo): boolean {
    const parent = find(parentOf(p.path));
    return (
      p.active &&
      (!p.after || !!gate?.ready(p)) &&
      (!parent || accessible(parent))
    );
  }
  const locked =
    cmd.action === "place"
      ? await q(
          "SELECT data->>'location' AS location,data->'fighters' AS fighters FROM battles WHERE room=$1 AND data->>'phase'='active'",
          [id],
        )
      : [];
  function movable(path: string, user?: string) {
    ensure(
      !locked.some(
        (b) =>
          locationKey(b.location) === locationKey(path) &&
          (path || !user || b.fighters.some((f: any) => f.user === user)),
      ),
      "Дождитесь окончания боя",
      409,
    );
  }
  async function toggle(root: PlaceInfo, active: boolean) {
    ensure(!parentOf(root.path), "Меняйте активность верхней локации");
    const paths = places
      .filter((p) => p.path.split(separator)[0] === root.path)
      .map((p) => {
        if (!active) movable(p.path);
        p.active = active;
        return p.path;
      });
    if (!active)
      await q(
        "UPDATE vitality SET place=$3,moved_by_master=$4 WHERE room=$1 AND place=ANY($2::text[])",
        [
          id,
          paths,
          places.find((p) => p.active && !parentOf(p.path))?.path ?? "",
          randomUUID(),
        ],
      );
    dirty = true;
  }
  if (cmd.action === "place") {
    const path = field(cmd.path, 512);
    const target = find(path);
    if (cmd.op === "event") {
      ensure(master, "Только для мастера", 403);
      ensure(!path || target?.path === path, "Локация уже изменилась", 409);
      const combat = cmd.kind === "battle";
      ensure(combat || cmd.kind === "check");
      const table = combat ? "battles" : "challenges";
      const [row] = await q(
        `SELECT data FROM ${table} WHERE room=$1 AND id=$2 FOR UPDATE`,
        [id, cmd.id],
      );
      const event = row?.data;
      ensure(
        event &&
          ["draft", "active"].includes(event.phase) &&
          event.phase === cmd.phase &&
          (event.revision ?? 0) === cmd.revision &&
          locationKey(event.location) === locationKey(field(cmd.from, 512)),
        "Событие уже изменилось",
        409,
      );
      if (event.phase === "active") {
        ensure(!combat, "Дождитесь окончания боя", 409);
        movable(event.location ?? "");
        movable(path);
        ensure(cmd.withParty === true, "Подтвердите перенос участников");
        if (target && !target.active)
          await toggle(find(target.path.split(separator)[0])!, true);
        const heroes = sharedLineup(event)
          ? (
              await q(
                "SELECT v.hero AS id,v.place,v.bag FROM vitality v JOIN seats s ON s.room=v.room AND s.hero=v.hero WHERE s.room=$1 AND s.state='joined' AND s.active AND NOT v.dead",
                [id],
              )
            ).filter((m) => canJoin(event, { place: m.place, bag: m.bag }))
          : event.participants;
        const heroIds = heroes.map((h: any) => h.id);
        if (locked.length)
          for (const m of await q(
            "SELECT place FROM vitality WHERE room=$1 AND hero=ANY($2::uuid[])",
            [id, heroIds],
          ))
            movable(m.place);
        await q(
          "UPDATE vitality SET place=$3,moved_by_master=$4 WHERE room=$1 AND hero=ANY($2::uuid[])",
          [id, heroIds, path, randomUUID()],
        );
      }
      event.location = path;
      event.revision = (event.revision ?? 0) + 1;
      await q(`UPDATE ${table} SET data=$3 WHERE room=$1 AND id=$2`, [
        id,
        event.id,
        JSON.stringify(event),
      ]);
    } else if (cmd.op === "move") {
      ensure(!path || target);
      if (!master) {
        ensure(
          me?.active &&
            me.state === "joined" &&
            (!cmd.userId || cmd.userId === uid),
          "Нет доступа",
          403,
        );
        const [v] = await q(
          "SELECT place FROM vitality WHERE room=$1 AND hero=$2",
          [id, me.hero],
        );
        ensure(
          v &&
            adjacent(v.place, path) &&
            (!target || accessible(target) || parentOf(v.place) === path),
          "Нет прохода в эту локацию",
          403,
        );
        const battles = await q(
          "SELECT data->>'location' AS location, data->'fighters' @> $2::jsonb AS participating FROM battles WHERE room=$1 AND data->>'phase'='active'",
          [id, JSON.stringify([{ user: uid }])],
        );
        ensure(
          !battles.some(
            (b) =>
              locationKey(b.location) === locationKey(v.place) &&
              (v.place || b.participating),
          ),
          "Дождитесь окончания боя",
          409,
        );
      } else {
        for (const row of await q(
          "SELECT v.place,s.player FROM vitality v JOIN seats s ON s.room=v.room AND s.hero=v.hero WHERE s.room=$1 AND s.state='joined' AND ($2='*' OR s.player::text=$2)",
          [id, cmd.userId],
        ))
          if (row.place !== path) movable(row.place, row.player);
        if (target && !target.active)
          await toggle(find(target.path.split(separator)[0])!, true);
      }
      await q(
        "INSERT INTO room_trails(room,hero,path) SELECT v.room,v.hero,v.place FROM vitality v JOIN seats s ON s.room=v.room AND s.hero=v.hero WHERE s.room=$1 AND s.state='joined' AND ($2='*' OR s.player::text=$2) AND v.place<>'' ON CONFLICT DO NOTHING",
        [id, master ? cmd.userId : uid],
      );
      const rows = await q(
        "UPDATE vitality v SET place=$3,moved_by_master=CASE WHEN v.place<>$3 THEN $4::uuid ELSE v.moved_by_master END FROM seats s WHERE v.room=$1 AND s.room=v.room AND s.hero=v.hero AND s.state='joined' AND ($2='*' OR s.player::text=$2) RETURNING v.hero",
        [
          id,
          master ? cmd.userId : uid,
          target?.path ?? "",
          master ? randomUUID() : null,
        ],
      );
      ensure(rows.length, "Участник не найден");
    } else {
      ensure(master, "Только для мастера", 403);
      if (cmd.op === "order") {
        ensure(target && typeof cmd.to === "string");
        const siblings = places.filter(
          (p) => parentOf(p.path) === parentOf(target.path),
        );
        ensure(
          JSON.stringify(siblings.map((p) => p.path)) ===
            JSON.stringify(cmd.previous),
          "Порядок уже изменился",
          409,
        );
        const dest = siblings.findIndex((p) => p.path === cmd.to);
        ensure(dest >= 0, "Перемещать можно только в пределах одного уровня");
        const slots = siblings.map((p) => places.indexOf(p));
        siblings.splice(siblings.indexOf(target), 1);
        siblings.splice(dest, 0, target);
        slots.forEach((slot, i) => (places[slot] = siblings[i]));
        dirty = true;
      } else if (
        cmd.op === "delete" ||
        (cmd.op === "save" && cmd.name !== undefined && !cmd.create)
      ) {
        ensure(target && target.path === path, "Локация уже изменилась", 409);
        const drop = cmd.op === "delete",
          parent =
            drop || cmd.parent === undefined
              ? parentOf(path)
              : field(cmd.parent, 512);
        const container = find(parent);
        ensure(!parent || container?.path === parent, "Родитель не найден");
        ensure(
          parent !== path && !parent.startsWith(path + separator),
          "Нельзя перенести локацию внутрь самой себя",
        );
        const moving = !drop && parent !== parentOf(path);
        const name = drop ? "" : field(cmd.name, 80);
        ensure(drop || (name && !name.includes("›")), "Проверьте название");
        const next = drop ? parent : (parent ? parent + separator : "") + name;
        if (next !== path) {
          const changes = new Map<string, string>();
          for (const p of places) {
            if (p.path !== path && !p.path.startsWith(path + separator))
              continue;
            const dest =
              p === target
                ? next
                : (next ? next + separator : "") +
                  p.path.slice(path.length + separator.length);
            ensure(dest.length <= 512, "Слишком длинный путь");
            if (drop || moving) movable(p.path);
            changes.set(p.path, dest);
            p.path = dest;
            if (moving) p.active = container?.active ?? target.active;
          }
          if (drop) places.splice(places.indexOf(target), 1);
          ensure(
            new Set(places.map((p) => locationKey(p.path))).size ===
              places.length,
            "На этом уровне уже есть локация с таким названием. Сначала переименуйте её.",
            409,
          );
          await remap(q, id, changes);
          if (moving && container && !container.active) {
            const fallback =
              places.find((p) => p.active && !parentOf(p.path))?.path ?? "";
            await q(
              "UPDATE vitality SET place=$3,moved_by_master=$4 WHERE room=$1 AND place=ANY($2::text[])",
              [id, [...changes.values()], fallback, randomUUID()],
            );
          }
          dirty = true;
        }
      }
      if (cmd.op === "save") {
        ensure(path && (!cmd.create || !target), "Укажите уникальное название");
        ensure(
          target || !parentOf(path) || find(parentOf(path)),
          "Родитель не найден",
        );
        const place = target ?? find(add(path, false))!;
        place.description = field(cmd.description ?? "");
        place.note = field(cmd.note ?? "");
        const condition =
          (parentOf(place.path) || place.after) && cmd.after
            ? gate!.clean({ after: cmd.after, outcome: cmd.outcome }, "")
            : {};
        place.after = condition.after;
        place.outcome = condition.outcome;
        dirty = true;
      } else if (!["delete", "order"].includes(cmd.op)) {
        ensure(
          cmd.op === "toggle" && target && typeof cmd.active === "boolean",
        );
        await toggle(target, cmd.active);
      }
    }
  }
  if (dirty) {
    const ordered: PlaceInfo[] = [];
    function walk(parent: string) {
      for (const p of places)
        if (parentOf(p.path) === parent) {
          ordered.push(p);
          walk(p.path);
        }
    }
    walk("");
    ensure(ordered.length === places.length, "Проверьте родительскую локацию");
    places.splice(0, places.length, ...ordered);
  }
  if (dirty)
    await q("UPDATE rooms SET places=$2 WHERE id=$1", [
      id,
      JSON.stringify(places),
    ]);
  return (current: string) =>
    master
      ? places
      : places
          .filter(
            (p) =>
              p.path === current ||
              parentOf(current) === p.path ||
              (adjacent(current, p.path) && accessible(p)),
          )
          .map(({ path, active, description }) => ({
            path,
            active,
            description,
          }));
}
