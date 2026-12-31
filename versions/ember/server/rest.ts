import { growSlots, limits, charges, setCharges } from "../src/progression.js";
import type { Query } from "./accounts.js";
import type { Member } from "../src/rooms.js";
import { classes, mod } from "../src/rules.js";
import { slotMax } from "../src/equipment.js";
export async function rest(
  q: Query,
  room: string,
  members: Member[],
  day: number,
  rests: number,
  b: Record<string, any>,
) {
  function requireOk(v: unknown, msg: string) {
    if (!v) throw Object.assign(Error(msg), { statusCode: 400 });
  }
  const long = b.op === "long";
  requireOk(
    b.day === day &&
      b.rests === rests &&
      (long || (b.op === "short" && rests < 2)),
    "Проверьте день и число отдыхов",
  );
  const eligible = members.filter((m) => m.active && !m.dead && m.hp > 0);
  requireOk(eligible.length, "Нет активных героев в сознании");
  const results: string[] = [];
  await q(
    "UPDATE vitality SET bag=bag-'mageArmor' WHERE room=$1 AND bag ? 'mageArmor'",
    [room],
  );
  for (const m of eligible) {
    const h = m.character,
      bag = m.bag;
    delete bag.mageArmor;
    const before = m.hp;
    if (long) {
      m.hp = h.hp;
      bag.spentDice = Math.max(
        0,
        (bag.spentDice ?? 0) - Math.max(1, Math.floor(h.level / 2)),
      );
      growSlots(bag, h);
      bag.recovered = false;
      delete bag.antitoxinUntil;
    } else {
      const entry = b.heroes?.[h.id],
        rolls = entry?.rolls ?? [];
      requireOk(
        Array.isArray(rolls) && rolls.length <= h.level - (bag.spentDice ?? 0),
        "Недостаточно костей хитов",
      );
      for (const roll of rolls) {
        requireOk(
          Number.isInteger(roll) && roll >= 1 && roll <= classes[h.classId].die,
          "Проверьте бросок кости хитов",
        );
        m.hp = Math.min(h.hp, m.hp + Math.max(0, roll + mod(h.values[2])));
        bag.spentDice = (bag.spentDice ?? 0) + 1;
      }
      if (rolls.length)
        results.push(
          h.firstName +
            " · к" +
            classes[h.classId].die +
            " → " +
            rolls.join(", ") +
            " · +" +
            (m.hp - before) +
            " ОЗ",
        );
      if (entry?.recover || entry?.circles?.length) {
        const budget = Math.ceil(h.level / 2);
        const circles: number[] = entry.circles?.length
          ? entry.circles
          : Array(Math.min(budget, slotMax(h) - bag.slots)).fill(1);
        requireOk(
          h.classId === "wizard" &&
            !bag.recovered &&
            Array.isArray(circles) &&
            circles.length > 0 &&
            circles.length <= budget,
          "Магическое восстановление недоступно",
        );
        let cost = 0;
        for (const n of circles) {
          cost += n;
          requireOk(
            Number.isInteger(n) &&
              n >= 1 &&
              n <= 5 &&
              cost <= budget &&
              charges(bag, n) < limits(h)[n - 1],
            "Проверьте круги и стоимость восстановления",
          );
          setCharges(bag, n, charges(bag, n) + 1);
        }
        bag.recovered = true;
      }
    }
    delete bag.surgeUsed;
    bag.windUsed = false;
    await q("UPDATE vitality SET hp=$1,bag=$2 WHERE room=$3 AND hero=$4", [
      m.hp,
      JSON.stringify(bag),
      room,
      h.id,
    ]);
  }
  await q("UPDATE rooms SET rest_vote=NULL,day=$1,rests=$2 WHERE id=$3", [
    long ? day + 1 : day,
    long ? 0 : rests + 1,
    room,
  ]);
  return long
    ? "Длительный отдых · день " + (day + 1)
    : "Короткий отдых · " +
        (rests + 1) +
        " из 2" +
        (results.length ? " · " + results.join(" / ") : "");
}
