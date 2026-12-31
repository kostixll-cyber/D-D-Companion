import { customAbilities, labels, type Ability } from "./monsterActions";
import { BonusHint } from "./BonusHint";
import type { Monster, Attack } from "./battle";
import { dice } from "./dice";
import { stats, mod, signed } from "./rules";
import { ArtPicker } from "./ItemArt";

import { skills as catalog } from "./skills";
const skills: string[][] = stats.map((_, i) =>
  Object.values(catalog)
    .filter(([, stat]) => stat === i)
    .map(([name]) => name),
);
const attack = (): Attack => ({
  key: "0",
  name: "Удар",
  bonus: 3,
  formula: "1к6+1",
  type: "дробящий",
});
export const createMonster = (): Monster => ({
  id: crypto.randomUUID(),
  name: "",
  en: "",
  cr: 1,
  hp: 10,
  ac: 12,
  stats: [10, 10, 10, 10, 10, 10],
  speed: "30 фт.",
  skills: [],
  features: [],
  resist: [],
  attacks: [attack()],
  sequence: [],
  bonus: false,
});
export function MonsterEditor({
  m,
  patch,
  remove,
}: {
  m: Monster;
  patch: (p: Partial<Monster>) => void;
  remove: () => void;
}) {
  const used = m.skills.map((s) =>
    / [+-]?\d+$/.test(s) ? s.replace(/ [+-]?\d+$/, "") : "",
  );
  return (
    <div className="monsterWorkshop" key={m.id}>
      <label>
        Название монстра
        <input
          name="monsterName"
          value={m.name}
          maxLength={80}
          required
          onChange={(e) => patch({ name: e.target.value })}
        />
      </label>
      <ArtPicker
        item={{ kind: "monster", icon: m.icon }}
        change={({ icon }) => patch({ icon })}
      />
      <div className="pair">
        {(["hp", "ac", "cr"] as const).map((key, i) => (
          <label key={key}>
            {["Здоровье", "Класс доспеха", "Показатель опасности"][i]}
            <input
              type="number"
              required
              min={key === "cr" ? 0 : 1}
              max={key === "hp" ? 9999 : 50}
              step={key === "cr" ? 0.125 : 1}
              value={m[key]}
              onChange={(e) => patch({ [key]: Number(e.target.value) })}
            />
          </label>
        ))}
        <label>
          Скорость
          <input
            value={m.speed}
            required
            maxLength={80}
            onChange={(e) => patch({ speed: e.target.value })}
          />
        </label>
      </div>
      <div className="pair">
        {stats.map((s, i) => (
          <label key={s}>
            {s}
            <input
              type="number"
              required
              min={1}
              max={30}
              value={m.stats[i]}
              onChange={(e) =>
                patch({
                  stats: m.stats.map((v, j) =>
                    j === i ? Number(e.target.value) : v,
                  ),
                })
              }
            />
          </label>
        ))}
      </div>
      <h3>Навыки</h3>
      <p>
        Для проверок за столом бросьте к20 и прибавьте указанный итоговый бонус.
        В атаках он не учитывается.
      </p>
      {m.skills.map((v, i) => {
        const name = used[i],
          stat = skills.findIndex((group) => group.includes(name));
        const change = (value: string) =>
          patch({ skills: m.skills.map((x, j) => (j === i ? value : x)) });
        return (
          <div className="row skillRow" key={stat >= 0 ? name : i}>
            {stat >= 0 ? (
              <label>
                {name} · {stats[stat]}
                <input
                  aria-label={"Бонус · " + name}
                  type="number"
                  min={-30}
                  max={60}
                  required
                  defaultValue={v.slice(name.length + 1).replace("+", "")}
                  onChange={(e) =>
                    change(name + " " + signed(Number(e.target.value)))
                  }
                />
              </label>
            ) : (
              <label>
                Запись мастера
                <input
                  value={v}
                  maxLength={180}
                  required
                  onChange={(e) => change(e.target.value)}
                />
              </label>
            )}
            <button
              type="button"
              onClick={() =>
                patch({ skills: m.skills.filter((_, j) => i !== j) })
              }
            >
              Убрать
            </button>
          </div>
        );
      })}
      <label>
        Добавить навык
        <select
          value=""
          disabled={m.skills.length >= 30}
          onChange={(e) => {
            const name = e.target.value,
              idx = skills.findIndex((g) => g.includes(name));
            if (idx >= 0)
              patch({
                skills: [
                  ...m.skills,
                  name +
                    " " +
                    signed(
                      mod(m.stats[idx]) + Math.max(2, Math.ceil(m.cr / 4) + 1),
                    ),
                ],
              });
          }}
        >
          <option value="">Выберите навык</option>
          {skills.map((group, i) =>
            group.length ? (
              <optgroup key={i} label={stats[i]}>
                {group.map((name) => (
                  <option disabled={used.includes(name)} key={name}>
                    {name}
                  </option>
                ))}
              </optgroup>
            ) : null,
          )}
        </select>
      </label>
      <p>
        Начальное значение — модификатор характеристики плюс бонус мастерства по
        опасности. Бонус можно изменить вручную.
      </p>
      <label>
        Особенности
        <input
          value={m.features.join(" ")}
          maxLength={1200}
          onChange={(e) =>
            patch({ features: e.target.value ? [e.target.value] : [] })
          }
        />
      </label>
      <div className="bonusLabel">
        <label className="pack-check">
          <input
            type="checkbox"
            checked={m.bonus}
            onChange={(e) => patch({ bonus: e.target.checked })}
          />
          Бонусное действие
        </label>
        <BonusHint editor />
      </div>
      {m.bonus && (
        <label>
          Вид бонусного действия
          <select
            value={m.ability ?? "dash"}
            onChange={(e) => patch({ ability: e.target.value as Ability })}
          >
            {customAbilities.map((id) => (
              <option key={id} value={id}>
                {labels[id]}
              </option>
            ))}
          </select>
        </label>
      )}
      {m.attacks.map((a, i) => {
        const set = (v: Partial<Attack>) =>
          patch({
            attacks: m.attacks.map((x, j) => (j === i ? { ...x, ...v } : x)),
          });
        return (
          <div key={i}>
            <h3>Атака {i + 1}</h3>
            <div className="pair">
              <label>
                Название атаки
                <input
                  value={a.name}
                  required
                  maxLength={80}
                  onChange={(e) => set({ name: e.target.value })}
                />
              </label>
              <label>
                Бонус к попаданию
                <input
                  type="number"
                  min={-20}
                  max={50}
                  required
                  value={a.bonus}
                  onChange={(e) => set({ bonus: Number(e.target.value) })}
                />
              </label>
              <label>
                Формула урона
                <input
                  name="monsterDamage"
                  required
                  value={a.formula}
                  onChange={(e) => set({ formula: e.target.value })}
                />
              </label>
              <label>
                Тип урона
                <input
                  maxLength={60}
                  value={a.type ?? ""}
                  onChange={(e) => set({ type: e.target.value })}
                />
              </label>
            </div>
            {!dice(a.formula) && <p role="alert">Пример формулы — 2к6+1к4+4</p>}
            <button
              type="button"
              onClick={() =>
                patch({
                  attacks: m.attacks.filter((_, k) => k !== i),
                  sequence: [],
                })
              }
            >
              Убрать атаку
            </button>
          </div>
        );
      })}
      <button
        type="button"
        disabled={m.attacks.length >= 12}
        onClick={() =>
          patch({ attacks: [...m.attacks, attack()], sequence: [] })
        }
      >
        Добавить атаку
      </button>
      {m.attacks.length > 1 && m.attacks.length <= 10 && (
        <label className="pack-check">
          <input
            type="checkbox"
            checked={!!m.sequence.length}
            onChange={(e) =>
              patch({
                sequence: e.target.checked
                  ? m.attacks.map((_, i) => String(i))
                  : [],
              })
            }
          />
          Мультиатака · по одной каждой за ход
        </label>
      )}
      <button type="button" className="danger" onClick={remove}>
        Удалить монстра
      </button>
    </div>
  );
}
