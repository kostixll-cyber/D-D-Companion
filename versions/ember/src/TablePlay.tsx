import { useState, useRef, useEffect } from "react";
import { Heart, Shield, Backpack, Dices, Star } from "lucide-react";
import { LiveBattle } from "./BattlePanel";
import { EquippedHero, heroState } from "./EquipmentBoard";
import { fullName, local, type Member, type Room } from "./rooms";
import { geared, heroAttacks, penalties, slotMax } from "./equipment";
import { classes, stats, signed } from "./rules";
import { limits, charges, roman } from "./progression";
import { spellbook, spellStats } from "./magic";
import { SpellDetail } from "./Spellbook";
import { dice } from "./dice";
import { skillIds, skills, testBonus } from "./skills";
import "./tablePlay.css";

type Props = {
  room: Room;
  uid: string;
  send: (
    action: string,
    data?: Record<string, unknown>,
    after?: () => void,
  ) => Promise<void>;
  go: (page: string) => void;
};

function useLocalList(key: string) {
  const [list, set] = useState<string[]>(() => {
    try {
      const value = JSON.parse(localStorage.getItem(key) ?? "[]");
      if (Array.isArray(value) && value.every((x) => typeof x === "string"))
        return value;
    } catch {
      /* Storage can be disabled. */
    }
    return [];
  });
  return [
    list,
    (value: string[]) => {
      set(value);
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        /* Keep in memory. */
      }
    },
  ] as const;
}

export function tableRoll(
  formula: string,
  mode: number,
  disadvantage = false,
  random = Math.random,
) {
  const parsed = dice(formula);
  if (!parsed) return formula;
  const { groups, bonus } = parsed;
  const d20 =
    groups.length === 1 && groups[0].sides === 20 && groups[0].count === 1;
  const edge = d20 ? (disadvantage ? (mode === 1 ? 0 : -1) : mode) : 0;
  const faces = groups.flatMap((g) =>
    Array.from(
      { length: edge ? 2 : g.count },
      () => 1 + Math.floor(random() * g.sides),
    ),
  );
  const value =
    edge === 1
      ? Math.max(...faces)
      : edge === -1
        ? Math.min(...faces)
        : faces.reduce((a, b) => a + b, 0);
  return (
    (edge === 1
      ? "Преимущество · "
      : edge === -1
        ? "Помеха · "
        : disadvantage
          ? "Без помехи · "
          : "") +
    faces.join(edge ? " / " : " + ") +
    (bonus ? " " + signed(bonus) : "") +
    " = " +
    (value + bonus)
  );
}

export function TablePlay(props: Props) {
  const me = props.room.members.find((m) => m.userId === props.uid);
  if (!me || !me.active || props.room.role !== "player")
    return <section>Для игры за столом войдите в партию своим героем.</section>;
  return <MyTable key={props.room.id + me.character.id} {...props} me={me} />;
}

function MyTable({ room, me, send, go, uid }: Props & { me: Member }) {
  const { character: h, bag } = me;
  const battle = room.battles.find((b) => b.phase === "active" && local(me, b));
  const fighter = battle?.fighters.find((f) => f.id === h.id);
  const hp = fighter?.hp ?? me.hp;
  const concentrating =
    room.desk?.conditions?.[h.id]?.includes("Концентрация") ?? false;
  const previous = useRef({ hp, concentrating });
  const [checksDue, queueChecks] = useState<number[]>([]);
  useEffect(() => {
    const loss = previous.current.hp - hp;
    if (!concentrating || hp <= 0) queueChecks([]);
    else if (previous.current.concentrating && loss > 0)
      queueChecks((list) => [...list, Math.max(10, Math.floor(loss / 2))]);
    previous.current = { hp, concentrating };
  }, [hp, concentrating]);
  const gear = fighter?.gear ?? penalties(h, bag, room.catalog);
  const worn = room.catalog.filter((i) => bag.equipped.includes(i.id));
  const state = heroState(me, room);
  const slots = limits(h);
  const storage = "table:" + room.id + ":" + h.id;
  const [favorites, pin] = useLocalList(storage + ":pins");
  const [history, record] = useLocalList(storage + ":rolls");
  const [mode, chooseMode] = useState(0);
  const [tab, open] = useState("Броски");
  const [focus, inspect] = useState("");
  const command = useRef({ key: "", id: "" });
  const [feedback, report] = useState("");
  function spend(
    op: string,
    data: Record<string, string | number>,
    message: string,
  ) {
    const key = JSON.stringify([op, data]);
    if (command.current.key !== key)
      command.current = { key, id: crypto.randomUUID() };
    report("");
    send(
      "economy",
      { op, ...data, actorId: h.id, id: command.current.id },
      () => {
        command.current.key = "";
        report(message);
        inspect("");
      },
    );
  }
  function roll(name: string, formula: string, dis = false) {
    record(
      [name + " · " + tableRoll(formula, mode, dis), ...history].slice(0, 12),
    );
  }
  function option(
    id: string,
    name: string,
    label: string,
    run: () => void,
    detail?: React.ReactNode,
  ) {
    const active = favorites.includes(id);
    const stat = id.startsWith("stat");
    return (
      <div key={id} className="tableOption">
        <button
          onClick={run}
          aria-label={stat ? name + " " + label : undefined}
        >
          {stat ? (
            <span>
              {name.slice(0, 3).toUpperCase()}
              <span>{name.slice(3).toUpperCase()}</span>
            </span>
          ) : (
            <span>{name}</span>
          )}
          <b>{label}</b>
        </button>
        <button
          aria-pressed={active}
          aria-label={(active ? "Из избранного · " : "В избранное · ") + name}
          onClick={() =>
            pin(active ? favorites.filter((x) => x !== id) : [...favorites, id])
          }
        >
          <Star fill={active ? "currentColor" : "none"} />
        </button>
        {focus === id && detail && <div>{detail}</div>}
      </div>
    );
  }
  function check(
    name: string,
    stat: number,
    skill?: keyof typeof skills,
    save = false,
  ) {
    const { modifier } = testBonus(h, { stat, skill, save });
    const dis =
      (stat < 2 && gear.blocked) || (skill === "stealth" && gear.stealth);
    const title = (save ? "Спасбросок · " : "") + name;
    return option(
      skill ?? (save ? "save" : "stat") + stat,
      title,
      signed(modifier) + (dis ? " ↓" : ""),
      () => roll(title, "1к20" + signed(modifier), dis),
    );
  }
  const checks = stats.map((s, i) => check(s, i));
  const saves = stats.map((s, i) => check(s, i, undefined, true));
  const talents = skillIds.map((id) => check(skills[id][0], skills[id][1], id));
  const weapons = heroAttacks(h, bag, room.catalog);
  const attacks = weapons.map((a) =>
    option(
      "weapon-" + a.key,
      a.name,
      "к20" + signed(a.bonus) + (gear.attack ? " ↓" : ""),
      () => roll(a.name, "1к20" + signed(a.bonus), gear.attack),
    ),
  );
  const damage = weapons.map((a) =>
    option("damage-" + a.key, "Урон · " + a.name, a.formula, () =>
      roll(a.name + " · урон", a.formula),
    ),
  );
  const blocked = !!battle || state.dead || state.down;
  const potions = room.catalog
    .filter((i) => i.kind === "potion" && i.usable && bag.items[i.id])
    .map((i) => {
      const id = "potion-" + i.id;
      const issue = battle
        ? "В бою используйте «Предмет» в свой ход."
        : i.dice && hp >= h.hp
          ? "Здоровье уже полное."
          : i.id === "arcane" && bag.slots >= slotMax(h)
            ? "Нет потраченных ячеек I круга."
            : i.dice && room.potions.some((p) => p.actor === h.id)
              ? "Ждём броска мастера."
              : "";
      return option(
        id,
        i.name,
        "× " + bag.items[i.id],
        () => inspect(focus === id ? "" : id),
        <>
          <p>{i.description}</p>
          {issue ? (
            <p>{issue}</p>
          ) : (
            <button
              className="secondary"
              disabled={blocked}
              onClick={() =>
                spend(
                  "use",
                  { item: i.id, userId: uid, characterId: h.id },
                  i.dice ? "Запрос отправлен мастеру" : i.name + " · применено",
                )
              }
            >
              {i.dice ? "Выпить · бросок мастера" : "Выпить зелье"}
            </button>
          )}
        </>,
      );
    });
  const { spells } = spellbook(h, bag);
  const magic = spells
    .filter((s) => tab === "Магия" || favorites.includes("spell-" + s.id))
    .map((s) => {
      const id = "spell-" + s.id;
      const { formula, bonus } = spellStats(s, h);
      return option(
        id,
        s.name,
        s.level ? roman[s.level] : "Заговор",
        () => inspect(focus === id ? "" : id),
        <>
          <p>{s.desc}</p>
          <SpellDetail s={s} h={h} />
          {s.kind === "attack" && (
            <button
              className="secondary"
              onClick={() => roll(s.name, "1к20" + signed(bonus))}
            >
              Атака · к20{signed(bonus)}
            </button>
          )}
          {formula && (
            <button className="secondary" onClick={() => roll(s.name, formula)}>
              Результат · {formula}
            </button>
          )}
          {s.level > 0 && !battle && (
            <button
              className="secondary"
              disabled={
                blocked ||
                gear.blocked ||
                !charges(bag, s.level) ||
                (s.id === "armor" &&
                  (bag.mageArmor ||
                    worn.some((i) => i.kind === "armor" && !i.shield)))
              }
              onClick={() =>
                spend(
                  "spendSlot",
                  { spell: s.id, circle: s.level },
                  s.name + " · ячейка потрачена",
                )
              }
            >
              {s.id === "armor"
                ? "Наложить на себя · 1 ячейка"
                : "Потратить ячейку · " + roman[s.level]}
            </button>
          )}
        </>,
      );
    });
  const actions = [...attacks, ...damage, ...potions];
  const options = [...checks, ...saves, ...talents, ...actions, ...magic];
  const pinned = options.filter((x) => favorites.includes(String(x.key)));
  return (
    <div className="tablePlay">
      <section className="tableHero">
        <EquippedHero
          key={h.id + h.photo}
          hero={h}
          worn={worn}
          state={{ ...state, labels: "" }}
        />
        <div>
          <small>
            {classes[h.classId].name} · Ур. {h.level}
            {me.place && " · " + me.place}
          </small>
          <h2>{fullName(h)}</h2>
          <div className="tableVitals">
            <span>
              <Heart />
              {hp} / {h.hp} ОЗ
            </span>
            <span>
              <Shield />
              КД {fighter?.ac ?? geared(h, bag, room.catalog).ac}
            </span>
          </div>
          <progress
            style={{ color: hp * 2 <= h.hp ? "#ff986e" : "#5cdcb3" }}
            aria-label="Здоровье"
            value={hp}
            max={h.hp}
          />
          {state.labels && <small className="tableMarks">{state.labels}</small>}
          {!!slots.length && (
            <small>
              Ячейки ·{" "}
              {slots
                .map(
                  (max, i) =>
                    roman[i + 1] + " " + charges(bag, i + 1) + "/" + max,
                )
                .join(" · ")}
            </small>
          )}
          {h.classId === "fighter" && (
            <small>
              Второе дыхание {bag.windUsed ? "—" : "✓"}
              {h.level >= 2 &&
                " · Всплеск × " +
                  ((h.level >= 17 ? 2 : 1) - (bag.surgeUsed ?? 0))}
            </small>
          )}
          {gear.blocked && (
            <small>Нет владения бронёй или щитом. Магия недоступна.</small>
          )}
          {concentrating && hp > 0 && (
            <small>
              При уроне проверьте концентрацию спасброском Телосложения.
            </small>
          )}
          {state.poisoned && (
            <small>
              Отравление · учтите помеху вручную при атаках и проверках.
            </small>
          )}
        </div>
        <button aria-label="Открыть инвентарь" onClick={() => go("inventory")}>
          <Backpack />
        </button>
      </section>
      {concentrating && hp > 0 && checksDue.length > 0 && (
        <section aria-live="polite">
          <h2>Концентрация · Сл {checksDue[0]}</h2>
          <p>
            Потеря ОЗ. Проверьте Телосложение для каждого источника урона. В
            очереди {checksDue.length}.
          </p>
          <div className="row">
            <button
              onClick={() => {
                const { modifier } = testBonus(h, { stat: 2, save: true });
                roll(
                  "Концентрация · Сл " + checksDue[0],
                  "1к20" + signed(modifier),
                );
                queueChecks((list) => list.slice(1));
              }}
            >
              Бросить спасбросок
            </button>
            <button onClick={() => queueChecks((list) => list.slice(1))}>
              Уже проверено
            </button>
          </div>
        </section>
      )}
      {battle && (
        <LiveBattle
          key={battle.id}
          room={room}
          b={battle}
          uid={uid}
          send={send}
          favorites={favorites}
          compact
          busy={false}
          edit={() => {}}
          book={[]}
        />
      )}
      <section className="tableDice">
        <div className="combatActions">
          {["Броски", "Действия", ...(spells.length ? ["Магия"] : [])].map(
            (t) => (
              <button
                key={t}
                aria-pressed={tab === t}
                onClick={() => {
                  open(t);
                  inspect("");
                  report("");
                }}
              >
                {t}
              </button>
            ),
          )}
        </div>
        <div className="tableMode">
          <button aria-label="Бросить к20" onClick={() => roll("к20", "1к20")}>
            <Dices />
            к20
          </button>
          <select
            aria-label="Режим броска"
            value={mode}
            onChange={(e) => chooseMode(+e.target.value)}
          >
            <option value="0">Обычный бросок</option>
            <option value="1">С преимуществом</option>
            <option value="-1">С помехой</option>
          </select>
        </div>
        <output>{history[0] ?? "Личные броски · видны только вам"}</output>
        {history.length > 0 && (
          <details>
            <summary>История бросков · {history.length}</summary>
            {history.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
            <button onClick={() => record([])}>Очистить историю</button>
          </details>
        )}
        {feedback && <p role="status">{feedback}</p>}
        {tab === "Броски" ? (
          <>
            {pinned.length > 0 ? (
              <>
                <h3>Избранное</h3>
                <div className="tableOptions">{pinned}</div>
              </>
            ) : (
              <small>Нажмите ☆, чтобы закрепить действие или бросок.</small>
            )}
            <h3>Характеристики</h3>
            <div className="tableOptions tableStats">{checks}</div>
            <details>
              <summary>Спасброски</summary>
              <div className="tableOptions">{saves}</div>
            </details>
            <details>
              <summary>Навыки</summary>
              <div className="tableOptions">{talents}</div>
            </details>
            {(gear.stealth || gear.blocked) && (
              <small>
                ↓ Помеха от снаряжения на{" "}
                {gear.blocked
                  ? "проверки и спасброски Силы и Ловкости"
                  : "Скрытность"}
                . Преимущество её отменяет.
              </small>
            )}
          </>
        ) : (
          <>
            <p>
              {battle
                ? "Действия в бою выполняйте в карточке хода."
                : "Бросок не расходует предмет или ячейку."}
            </p>
            <div className="tableOptions">
              {tab === "Магия" ? magic : actions}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
