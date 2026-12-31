import { useState } from "react";
import { type Character, stats, classes, mod } from "./rules";
import { roman, xp, gains, asi, choicesFor } from "./progression";
import { mastery, talentName } from "./skills";
import type { Member } from "./rooms";
export function Features({ h }: { h: Character }) {
  return (
    <details className="gates">
      <summary>
        Уровень {h.level} · {h.xp ?? 0} опыта · Особенности класса
      </summary>
      {Array.from({ length: h.level }, (_, i) => i + 1).map(
        (n) =>
          gains(h, n) && (
            <p key={n}>
              <b>{n} ур.</b> · {gains(h, n)}
            </p>
          ),
      )}
      <small>
        Особенности без отдельной кнопки или автоматического расчёта
        разыгрываются за столом.
      </small>
    </details>
  );
}
export function Progress({
  m,
  master,
  send,
}: {
  m: Member;
  master: boolean;
  send: (action: string, data: Record<string, unknown>) => unknown;
}) {
  const h = m.character,
    n = h.level + 1,
    points = h.xp ?? 0,
    goal = xp[h.level],
    ready = points >= goal,
    opts = choicesFor(h);
  const [feat, set] = useState(false);
  if (!goal) return <p>Достигнут 20-й уровень</p>;
  const act = (op: string, data = {}) =>
    send("progress", {
      op,
      level: h.level,
      xp: points,
      heroId: h.id,
      userId: m.userId,
      ...data,
    });
  return (
    <div className="levelBox">
      <b>
        {ready
          ? "Доступен уровень " + n
          : "До уровня " + n + " · " + (goal - points) + " опыта"}
      </b>
      <progress
        max={goal - xp[n - 2]}
        value={Math.min(goal, points) - xp[n - 2]}
      />
      <small>
        {points} / {goal} опыта
      </small>
      <p>
        +
        {Math.max(1, classes[h.classId].die / 2 + 1 + mod(h.values[2])) +
          Number(h.race === "dwarf")}{" "}
        ОЗ · +1 кость хитов · мастерство +{mastery(n)}
      </p>
      {gains(h, n) && <p>{gains(h, n)}</p>}
      {!m.active ? (
        <small>Для развития войдите в игру</small>
      ) : master ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act("award", {
              amount: Number(new FormData(e.currentTarget).get("xp")),
            });
          }}
        >
          <label>
            Опыт
            <input required name="xp" type="number" min={1} max={355000} />
          </label>
          <div className="row">
            <button>Выдать опыт</button>
            {!ready && (
              <button
                type="button"
                onClick={() => {
                  if (
                    confirm(
                      "Дать герою достаточно опыта для перехода на уровень " +
                        n +
                        "?",
                    )
                  )
                    act("milestone");
                }}
              >
                Дать следующий уровень
              </button>
            )}
          </div>
        </form>
      ) : (
        ready && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              if (
                confirm(
                  "Подтвердить повышение до уровня " +
                    n +
                    "? Изменения постоянны для всех кампаний героя.",
                )
              )
                act("level", {
                  spells: d.getAll("spell"),
                  stats: d.getAll("stat").map(Number),
                  skills: d.has("skill") ? d.getAll("skill") : undefined,
                  expert: d.getAll("expert"),
                });
            }}
          >
            {opts.spells.length > 0 && (
              <fieldset>
                <legend>В книгу · два заклинания</legend>
                {opts.spells.map((s, i) => (
                  <div key={s.id}>
                    <label className="pack-check">
                      <input
                        name="spell"
                        type="checkbox"
                        value={s.id}
                        defaultChecked={i < 2}
                      />
                      {roman[s.level]} · {s.name}
                    </label>
                    <small>{s.desc}</small>
                  </div>
                ))}
              </fieldset>
            )}
            {asi(h, n) && (
              <>
                {!h.skilled && (
                  <label className="pack-check">
                    <input
                      type="checkbox"
                      checked={feat}
                      onChange={(e) => set(e.target.checked)}
                    />
                    Умелый · три навыка вместо двух очков
                  </label>
                )}
                {feat && !h.skilled
                  ? opts.skills.map((x) => (
                      <label key={x} className="pack-check">
                        <input type="checkbox" name="skill" value={x} />
                        {talentName(x)}
                      </label>
                    ))
                  : [1, 2].map((i) => (
                      <label key={i}>
                        Характеристика +1
                        <select required name="stat" defaultValue="">
                          <option value="">Выберите</option>
                          {stats.map((s, k) => (
                            <option
                              key={s}
                              disabled={h.values[k] >= 20}
                              value={k}
                            >
                              {s} · {h.values[k]}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
              </>
            )}
            {h.classId === "rogue" &&
              n === 6 &&
              opts.expert.map((x) => (
                <label key={x} className="pack-check">
                  <input type="checkbox" name="expert" value={x} />
                  {talentName(x)}
                </label>
              ))}
            <button className="primary">Повысить уровень</button>
          </form>
        )
      )}
    </div>
  );
}
