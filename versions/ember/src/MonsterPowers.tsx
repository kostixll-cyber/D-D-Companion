import { useState } from "react";
import type { Battle, Monster } from "./battle";
import {
  abilities,
  labels,
  speed,
  type Ability,
  closeAttack,
  effectiveMode,
} from "./monsterActions";
type Props = {
  b: Battle;
  m: Monster;
  run: (op: string, data?: Record<string, unknown>) => unknown;
};
export function MonsterPowers({ b, m, run }: Props) {
  const actor = b.fighters[b.index],
    list = abilities(m);
  const [power, select] = useState<Ability>(list[0]);
  const charge = power === "pounce" || power === "trample";
  const strike = charge || power === "rampage" || power === "strike";
  const needsTarget = strike || power === "rush" || power === "consume";
  const heroes = b.fighters.filter((f) => f.user && !f.dead);
  const targets = heroes.filter((f) =>
    charge ? f.prone && f.id === b.knocked : power === "consume" ? !f.hp : true,
  );
  const [target, pick] = useState<string | undefined>(targets[0]?.id),
    [attack, choose] = useState(0);
  const victim = targets.find((t) => t.id === target) ?? targets[0];
  const available = actor.slots ?? [4, 3, 2];
  const blocked =
    power === "strike" && !actor.attacks.length
      ? "Добавьте атаку в редакторе монстра."
      : charge && !targets.length
        ? "Для добивания нужно попасть после разбега и сбить цель с ног."
        : power === "rampage" && !b.rampage
          ? "Сначала опустите ОЗ цели до нуля атакой ближнего боя."
          : power === "consume" && !targets.length
            ? "Нет живых героев с 0 ОЗ."
            : power === "divine" &&
                (!b.actions.length || !available.some(Boolean))
              ? "Нет доступной атаки или ячеек."
              : strike && actor.ethereal
                ? "Сначала вернитесь на Материальный план."
                : "";
  const mode = effectiveMode(
    b,
    actor,
    victim,
    b.round === 1 && b.opening === "monsters" ? "adv" : "normal",
    power !== "strike" || closeAttack(actor.attacks[attack]?.key),
  );
  const max = speed(m) * (actor.dash ? 2 : 1) - (b.moved ?? 0);
  const confirm =
    power === "hide"
      ? m.id === "shadow"
        ? "Тень в темноте или тусклом свете"
        : "Есть укрытие или цель не видит монстра"
      : power === "consume"
        ? "Цель в пределах 5 футов"
        : power === "rush"
          ? "Монстр движется к видимому врагу"
          : "";
  return (
    <>
      {b.bonus && list.length > 0 && (
        <div className="monsterPowers">
          {list.length > 1 && (
            <div className="row">
              {list.map((v) => (
                <button
                  key={v}
                  aria-pressed={power === v}
                  onClick={() => {
                    select(v);
                    pick(undefined);
                  }}
                >
                  {labels[v]}
                </button>
              ))}
            </div>
          )}
          {blocked ? (
            <p>{blocked}</p>
          ) : (
            <form
              key={power}
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                const n = (k: string) =>
                  d.get(k) ? Number(d.get(k)) : undefined;
                run("bonus", {
                  power,
                  target: needsTarget ? victim?.id : undefined,
                  level: n("level"),
                  confirm: d.has("confirmed"),
                  feet: n("feet"),
                  radius: n("radius"),
                  roll: n("roll"),
                  heal: n("heal"),
                  attack,
                  rolls: n("hit") ? d.getAll("hit").map(Number) : undefined,
                });
              }}
            >
              {needsTarget && (
                <label>
                  Цель способности
                  <select
                    required
                    value={victim?.id ?? ""}
                    onChange={(e) => pick(e.target.value)}
                  >
                    {targets.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {power === "strike" && (
                <label>
                  Дополнительная атака
                  <select
                    required
                    value={attack}
                    onChange={(e) => choose(Number(e.target.value))}
                  >
                    {actor.attacks.map((a, i) => (
                      <option key={i} value={i}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {power === "divine" && (
                <label>
                  Ячейка заклинания
                  <select name="level" required>
                    {available.map((n, i) => (
                      <option key={i} disabled={!n} value={i + 1}>
                        {i + 1} круг · осталось {n} · +{i + 3}к6
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {power === "radius" && (
                <label>
                  Радиус света, фт.
                  <input
                    required
                    type="number"
                    min={5}
                    max={20}
                    name="radius"
                    defaultValue={actor.light ?? 5}
                  />
                </label>
              )}
              {(power === "rush" || power === "rampage") && (
                <label>
                  Перемещение, фт.
                  <input
                    required
                    type="number"
                    name="feet"
                    min={power === "rush" ? 1 : 0}
                    max={power === "rush" ? speed(m) : Math.floor(speed(m) / 2)}
                    defaultValue={power === "rush" ? speed(m) : 0}
                  />
                </label>
              )}
              {confirm && (
                <label className="pack-check">
                  <input type="checkbox" required name="confirmed" />
                  {confirm}
                </label>
              )}
              {(power === "hide" || power === "consume") && (
                <label>
                  {power === "hide" ? "Скрытность" : "Телосложение цели"} · к20
                  <input
                    type="number"
                    min={1}
                    max={20}
                    name="roll"
                    placeholder="Бросит сервер"
                  />
                </label>
              )}
              {power === "consume" && (
                <label>
                  Лечение при гибели · 3к6
                  <input
                    name="heal"
                    type="number"
                    min={3}
                    max={18}
                    placeholder="Бросит сервер"
                  />
                </label>
              )}
              {strike && (
                <details key={mode}>
                  <summary>
                    Бросок атаки ·{" "}
                    {mode === "normal"
                      ? "к20"
                      : mode === "adv"
                        ? "2к20 с преимуществом"
                        : "2к20 с помехой"}
                  </summary>
                  {Array.from({ length: mode === "normal" ? 1 : 2 }, (_, i) => (
                    <input
                      key={i}
                      type="number"
                      aria-label={"Кубик атаки " + (i + 1)}
                      name="hit"
                      min={1}
                      max={20}
                      placeholder="Бросит сервер"
                    />
                  ))}
                </details>
              )}
              <button className="primary">
                {power === "phase"
                  ? actor.ethereal
                    ? "Вернуться на Материальный план"
                    : "Перейти на Эфирный план"
                  : power === "light"
                    ? actor.light
                      ? "Погасить пламя"
                      : "Зажечь пламя"
                    : labels[power] + " · применить"}
              </button>
            </form>
          )}
        </div>
      )}
      {actor.hiddenFrom?.length ? (
        <button onClick={() => run("reveal", { target: actor.id })}>
          Снять скрытность
        </button>
      ) : null}
      {!actor.ethereal && (
        <details>
          <summary>Перемещение · осталось {max} фт.</summary>
          <p>
            Пройдено {(b.moved ?? 0) + (actor.bonusMove?.feet ?? 0)} фт. за ход.
            Провоцированную атаку применяйте перед выходом из зоны досягаемости.
          </p>
          {max > 0 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run("travel", {
                  feet: Number(new FormData(e.currentTarget).get("distance")),
                });
              }}
            >
              <input
                required
                aria-label="Пройдено футов"
                type="number"
                name="distance"
                min={1}
                max={max}
                defaultValue={Math.min(max, 5)}
              />
              <button>Переместиться</button>
            </form>
          )}
          {actor.disengaged ? (
            <p>Отход · перемещение не провоцирует атак</p>
          ) : (
            heroes
              .filter(
                (f) =>
                  f.reaction &&
                  f.hp &&
                  !actor.hiddenFrom?.includes(f.id) &&
                  f.attacks.some((a) => closeAttack(a.key)),
              )
              .map((f) => (
                <button
                  key={f.id}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Монстр покидает зону досягаемости героя? Потратить реакцию и бросить атаку на сервере?",
                      )
                    )
                      run("opportunity", { target: f.id, confirm: true });
                  }}
                >
                  Провоцированная атака · {f.name}
                </button>
              ))
          )}
        </details>
      )}
    </>
  );
}
