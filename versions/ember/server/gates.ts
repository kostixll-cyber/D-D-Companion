import { local, locationKey } from "../src/rooms.js";
import type { Gate } from "../src/checks.js";
import type { Member } from "../src/rooms.js";
import type { Query } from "./accounts.js";
import type { Item } from "../src/equipment.js";
export async function gates(
  q: Query,
  room: string,
  members: Member[],
  catalog: Item[],
) {
  const events = await q(
    "SELECT id,data->>'phase' phase,data->>'after' parent,data->>'result' result,data->'options' options,data->>'dc' dc FROM challenges WHERE room=$1 UNION ALL SELECT id,data->>'phase',data->>'after',NULL,NULL,NULL FROM battles WHERE room=$1",
    [room],
  );
  function clean(g: Gate, id: string): Gate {
    const seen = new Set([id]);
    let parent = g.after;
    while (parent) {
      const e = events.find((e) => e.id === parent);
      if (!e || seen.has(parent) || e.phase === "cancelled")
        throw Object.assign(Error("Проверьте цепочку событий"), {
          statusCode: 400,
        });
      seen.add(parent);
      parent = e.parent;
    }
    if (g.requires && !catalog.some((i) => i.id === g.requires))
      throw Object.assign(Error("Предмет условия не найден"), {
        statusCode: 400,
      });
    const source = events.find((e) => e.id === g.after);
    if (
      g.location !== undefined &&
      (typeof g.location !== "string" || g.location.length > 512)
    )
      throw Object.assign(Error("Проверьте локацию"), { statusCode: 400 });
    if (
      g.outcome &&
      !(
        source?.options ?? (source?.dc != null ? ["success", "failure"] : [])
      ).includes(g.outcome)
    )
      throw Object.assign(Error("Проверьте исход условия"), {
        statusCode: 400,
      });
    return {
      location: g.location?.trim() || undefined,
      outcome: g.outcome || undefined,
      after: g.after || undefined,
      requires: g.requires || undefined,
      either: g.either === true,
    };
  }
  function ready(g: Gate) {
    const checks = [];
    if (g.after)
      checks.push(
        events.some(
          (e) =>
            e.id === g.after &&
            e.phase === "done" &&
            (!g.outcome || e.result === g.outcome),
        ),
      );
    if (g.requires)
      checks.push(
        members.some(
          (m) =>
            local(m, g) && m.active && !m.dead && m.bag.items[g.requires!] > 0,
        ),
      );
    return (
      !checks.length ||
      (g.either ? checks.some(Boolean) : checks.every(Boolean))
    );
  }
  return {
    clean,
    ready,
    result: (id?: string) =>
      events.find((e) => e.id === id && e.phase === "done")?.result,
  };
}
