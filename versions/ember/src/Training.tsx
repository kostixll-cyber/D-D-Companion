import { useState } from "react";
import {
  type Character,
  type Profile,
  type sheet,
  signed,
  stats,
} from "./rules";
import {
  expertiseOptions,
  options,
  suggested,
  paths,
  passive,
  mastery,
  skillIds,
  skills,
  talentName,
  testBonus,
  type Training,
  type Skill,
  type Talent,
} from "./skills";
import { api } from "./api";
import "./training.css";
type Hero = ReturnType<typeof sheet>;

export function TrainingEditor({
  hero: h,
  change,
}: {
  hero: Hero;
  change: (v: Training) => void;
}) {
  const t = h.training ?? suggested(h);
  const pool = expertiseOptions(h, t.skills);
  const preview = { ...h, training: t };
  return (
    <div className="trainingBlock">
      <h3>Владение навыками</h3>
      <p>
        Выбрано по классу · {t.skills.length}. Замените предложенные навыки,
        если хотите. Бонус мастерства {signed(mastery(h.level))}.
      </p>
      <div className="trainingGrid">
        {t.skills.map((id, i) => (
          <label key={i}>
            Навык {i + 1} · {stats[skills[id][1]]}
            <select
              aria-label={"Навык " + (i + 1)}
              value={id}
              onChange={(e) => {
                const next = t.skills.slice();
                next[i] = e.target.value as Skill;
                change(suggested(h, { ...t, skills: next }));
              }}
            >
              {options(h).map((key) => (
                <option
                  key={key}
                  value={key}
                  disabled={key !== id && t.skills.includes(key)}
                >
                  {talentName(key)} · {stats[skills[key][1]].slice(0, 3)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {h.race === "elf" && (
        <p>Острые чувства · Внимательность получена за расу.</p>
      )}
      {h.race === "dwarf" && (
        <p>
          Знание камня · двойной бонус мастерства к Истории при изучении
          происхождения каменной кладки.
        </p>
      )}
      {h.classId === "rogue" && (
        <>
          <h3>Компетентность плута</h3>
          <p>
            Два владения получают двойной бонус мастерства. Можно выбрать
            воровские инструменты.
          </p>
          <div className="trainingGrid">
            {t.expertise.map((id, i) => (
              <label key={i}>
                Компетентность {i + 1}
                <select
                  aria-label={"Компетентность " + (i + 1)}
                  value={id}
                  onChange={(e) =>
                    change({
                      ...t,
                      expertise: t.expertise.map((key, j) =>
                        i === j ? (e.target.value as Talent) : key,
                      ),
                    })
                  }
                >
                  {pool.map((key) => (
                    <option
                      key={key}
                      value={key}
                      disabled={key !== id && t.expertise.includes(key)}
                    >
                      {talentName(key)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </>
      )}
      <p>
        Спасброски класса ·{" "}
        {paths[h.classId].saves.map((i) => stats[i]).join(", ")}. Пассивная
        внимательность · {passive(preview)}
      </p>
    </div>
  );
}
export function LegacyTraining({
  hero,
  update,
}: {
  hero: Character;
  update: (p: Profile) => void;
}) {
  const [t, change] = useState(() => suggested(hero)),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  return (
    <details className="trainingBook legacy">
      <summary>Выбрать навыки персонажа</summary>
      <p>
        Настройка доступна один раз для всех кампаний этого героя. До сохранения
        учитываются расовые владения и спасброски класса.
      </p>
      <TrainingEditor hero={{ ...hero, training: t }} change={change} />
      <button
        type="button"
        className="primary"
        disabled={busy}
        onClick={async () => {
          if (
            !window.confirm(
              "Сохранить владения для всех кампаний героя? Изменить выбор повторно нельзя.",
            )
          )
            return;
          wait(true);
          fail("");
          try {
            update(
              await api("character", {
                op: "training",
                id: hero.id,
                training: t,
                confirm: true,
              }),
            );
          } catch (e) {
            fail((e as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        Сохранить владения
      </button>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
export function SkillSheet({ hero: h }: { hero: Hero }) {
  const tools = testBonus(h, { stat: 1, skill: "tools" });
  return (
    <details className="trainingBook">
      <summary>
        Навыки и спасброски <span>Пассивная внимательность · {passive(h)}</span>
      </summary>
      <p>
        Мастерство {signed(mastery(h.level))} ·{" "}
        {h.training
          ? "Цветом отмечены владения."
          : "Классовые навыки ещё не выбраны."}
      </p>
      <h3>Спасброски</h3>
      <div className="trainingGrid">
        {stats.map((name, stat) => {
          const v = testBonus(h, { stat, save: true });
          return (
            <div key={name} className={v.bonus ? "trained" : ""}>
              <span>
                {name}
                {v.bonus > 0 && <small>Владение</small>}
              </span>
              <b>{signed(v.modifier)}</b>
            </div>
          );
        })}
      </div>
      <h3>Навыки</h3>
      <div className="trainingGrid">
        {skillIds.map((id) => {
          const [name, stat] = skills[id],
            v = testBonus(h, { stat, skill: id });
          return (
            <div key={id} className={v.bonus ? "trained" : ""}>
              <span>
                {name}
                <small>
                  {stats[stat]}
                  {v.source && " · " + v.source}
                </small>
              </span>
              <b>{signed(v.modifier)}</b>
            </div>
          );
        })}
      </div>
      {h.classId === "rogue" && (
        <p>
          Воровские инструменты · {tools.source} · Ловкость{" "}
          {signed(tools.modifier)}
        </p>
      )}
      {h.race === "dwarf" && (
        <p>
          История каменной кладки ·{" "}
          {signed(
            testBonus(h, { stat: 3, skill: "history", stonework: true })
              .modifier,
          )}
        </p>
      )}
    </details>
  );
}
