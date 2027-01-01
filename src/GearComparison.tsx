import { dice } from "./dice";
import {
  equip,
  geared,
  heroAttacks,
  penalties,
  type Bag,
  type Item,
} from "./equipment";
import { signed, type Character } from "./rules";

type Props = { hero: Character; bag: Bag; catalog: Item[]; item: Item };

function average(formula: string) {
  const parsed = dice(formula);
  return parsed
    ? parsed.groups.reduce(
        (n, g) => n + (g.count * (1 + g.sides)) / 2,
        parsed.bonus,
      )
    : Number(formula);
}

export function compareGear({ hero, bag, catalog, item }: Props) {
  const next = { ...bag };
  const takingOff = bag.equipped.includes(item.id);
  if (takingOff) next.equipped = bag.equipped.filter((id) => id !== item.id);
  else equip(next, item, catalog);
  const replaced = catalog.filter(
    (i) =>
      i.id !== item.id &&
      bag.equipped.includes(i.id) &&
      !next.equipped.includes(i.id),
  );
  const [before, after] = [bag, next].map((b) => ({
    ac: geared(hero, b, catalog).ac,
    ...heroAttacks(hero, b, catalog)[0],
    ...penalties(hero, b, catalog),
  }));
  const rows: {
    label: string;
    from: string | number;
    to: string | number;
    diff: number;
  }[] = [];
  function add(
    label: string,
    from: string | number,
    to: string | number,
    diff = Number(to) - Number(from),
  ) {
    if (from !== to) rows.push({ label, from, to, diff });
  }
  add("КД", before.ac, after.ac);
  add("Атака", signed(before.bonus), signed(after.bonus));
  add(
    "Урон",
    before.formula,
    after.formula,
    average(after.formula) - average(before.formula),
  );
  add("Скорость, фт.", before.speed, after.speed);
  const effects = [
    before.attack !== after.attack &&
      (after.attack ? "Помеха на атаки" : "Снята помеха на атаки"),
    before.stealth !== after.stealth &&
      (after.stealth ? "Помеха на Скрытность" : "Снята помеха на Скрытность"),
    before.blocked !== after.blocked &&
      (after.blocked ? "Магия недоступна" : "Магия доступна"),
  ].filter(Boolean);
  return { takingOff, replaced, rows, effects };
}

export function GearComparison(props: Props) {
  const { takingOff, replaced, rows, effects } = compareGear(props);
  return (
    <aside className="gearCompare">
      <strong>{takingOff ? "После снятия" : "После экипировки"}</strong>
      {replaced.length > 0 && (
        <span>Будет снято · {replaced.map((i) => i.name).join(", ")}</span>
      )}
      {rows.map(({ label, from, to, diff }) => (
        <div key={label}>
          <span>{label}</span>
          <span>
            {from} → {to}
          </span>
          <span data-sign={Math.sign(diff)}>
            {label === "Урон" ? "в среднем " : ""}
            {signed(diff).replace(".", ",")}
          </span>
        </div>
      ))}
      {!!effects.length && <span>{effects.join(" · ")}</span>}
      {!rows.length && !effects.length && (
        <span>Характеристики не изменятся</span>
      )}
    </aside>
  );
}
