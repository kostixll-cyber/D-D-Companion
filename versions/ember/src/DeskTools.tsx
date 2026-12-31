import { useState } from "react";
import {
  MessagesSquare,
  EyeOff,
  Gift,
  Vote,
  Sparkles,
  BookOpen,
  UsersRound,
} from "lucide-react";
import { conditions, fullName, type Room } from "./rooms";
import { dice } from "./dice";
import { Icon } from "./ItemArt";
import { rarities, rarity } from "./rarity";
import { chooseReward } from "./deskLoot";
import "./deskTools.css";

type Props = {
  room: Room;
  go: (page: string) => void;
  send: (
    action: string,
    params: Record<string, unknown>,
    after?: () => void,
  ) => Promise<unknown>;
};
const time = (s: string) =>
  new Date(s).toLocaleString("ru", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
export function DeskTools(props: Props) {
  const { room, go } = props;
  const gm = room.role === "master";
  return (
    <div className="deskGrid">
      {gm && (
        <nav aria-label="К инструменту" className="deskJump">
          {[
            ["letters", "Записки"],
            ["poll", "Голосование"],
            ["dice", "Кости"],
            ["marks", "Эффекты"],
            ["loot", "Добыча"],
            ["help", "Памятка"],
          ].map(([id, title]) => (
            <button
              key={id}
              onClick={() =>
                document
                  .getElementById("desk-" + id)
                  ?.scrollIntoView({ block: "start" })
              }
            >
              {title}
            </button>
          ))}
        </nav>
      )}
      <div>
        <Letters {...props} />
        <Poll {...props} />
        {gm && <Secrets {...props} />}
      </div>
      {gm && (
        <div>
          <Marks {...props} />
          <Treasury {...props} />
          <section id="desk-help">
            <h2>
              <BookOpen />
              Памятка мастера
            </h2>
            <button onClick={() => go("npcs")}>
              <UsersRound />
              Создать NPC в журнале
            </button>
            <details>
              <summary>Сложность проверки</summary>
              <p>
                Очень легко · 5<br />
                Легко · 10
                <br />
                Средне · 15
                <br />
                Сложно · 20
                <br />
                Очень сложно · 25
                <br />
                Почти невозможно · 30
              </p>
              <small>
                к20 + модификатор характеристики + бонус владения, если
                применим. Достаточно достичь сложности.
              </small>
            </details>
            <details>
              <summary>Преимущество и помеха</summary>
              <p>
                Бросьте два к20. При преимуществе берите больший результат, при
                помехе — меньший. Вместе они дают обычный бросок.
              </p>
            </details>
            <details>
              <summary>Концентрация и укрытие</summary>
              <p>
                После урона сделайте спасбросок Телосложения. Сложность равна 10
                или половине урона с округлением вниз, если она больше.
                Проверяйте каждый источник отдельно.
              </p>
              <p>
                Укрытие наполовину даёт +2 к КД и спасброскам Ловкости, на три
                четверти даёт +5.
              </p>
            </details>
            <details>
              <summary>Достижения</summary>
              <p>
                Для отметки победы над боссом укажите «Босс» в названии боя.
                Подвиги группы собраны на карте в журнале.
              </p>
            </details>
          </section>
        </div>
      )}
    </div>
  );
}
function Letters({ room, send }: Props) {
  const gm = room.role === "master";
  const [text, write] = useState("");
  const [to, pick] = useState(room.members[0]?.userId ?? "");
  const target = room.members.find((m) => m.userId === to);
  return (
    <section id="desk-letters">
      <h2>
        <MessagesSquare />
        {gm ? "Личное сообщение" : "От мастера"}
      </h2>
      {gm &&
        (room.members.length ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (target && text.trim())
                void send("desk", { op: "message", text, to }, () => write(""));
            }}
          >
            <label>
              Получатель
              <select
                value={target ? to : ""}
                required
                onChange={(e) => pick(e.target.value)}
              >
                <option value="" disabled>
                  Выберите игрока
                </option>
                {room.members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {fullName(m.character)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Тайная записка
              <textarea
                rows={3}
                maxLength={500}
                required
                value={text}
                onChange={(e) => write(e.target.value)}
                placeholder="Что замечает только этот герой?"
              />
            </label>
            <button className="primary" disabled={!target || !text.trim()}>
              Отправить игроку
            </button>
          </form>
        ) : (
          <p>Пока нет участников.</p>
        ))}
      {room.desk?.messages?.length ? (
        <div className="deskFeed">
          {room.desk.messages.map((msg) => {
            const recipient = room.members.find((m) => m.userId === msg.to);
            return (
              <article key={msg.id}>
                <small>
                  {gm
                    ? (recipient ? fullName(recipient.character) : "Участник") +
                      " · "
                    : ""}
                  {time(msg.at)}
                </small>
                <p>{msg.text}</p>
              </article>
            );
          })}
        </div>
      ) : (
        !gm && (
          <small>
            {room.desk?.messages
              ? "Сообщений пока нет"
              : "Загружаем сообщения…"}
          </small>
        )
      )}
    </section>
  );
}
function Secrets({ room, send }: Props) {
  const [formula, type] = useState("1к20");
  return (
    <section id="desk-dice">
      <h2>
        <EyeOff />
        Тайный бросок
      </h2>
      <small>Последние 8 бросков видны только мастеру.</small>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (dice(formula)) void send("desk", { op: "secret", formula });
        }}
      >
        <label>
          Формула
          <input
            maxLength={100}
            value={formula}
            onChange={(e) => type(e.target.value)}
          />
        </label>
        <button className="primary" disabled={!dice(formula)}>
          Бросить тайно
        </button>
      </form>
      <div className="deskFeed" aria-live="polite">
        {room.desk?.rolls?.map((roll, i) => (
          <article key={roll.at + i}>
            <small>
              {time(roll.at)} · {roll.formula}
            </small>
            <p>
              <b>{roll.total}</b> · На костях {roll.faces.join(" + ")}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
function Poll({ room, send }: Props) {
  const gm = room.role === "master";
  const poll = room.desk?.poll;
  const [question, ask] = useState("");
  const [choices, set] = useState(["", ""]);
  const total = poll?.counts.reduce((a, b) => a + b, 0) ?? 0;
  const ready =
    choices.every((x) => x.trim()) &&
    new Set(choices.map((c) => c.toLowerCase().trim())).size === choices.length;
  return (
    <section id="desk-poll">
      <h2>
        <Vote />
        Голосование
      </h2>
      {poll && (
        <>
          <h3>{poll.question}</h3>
          <small>
            {poll.closed ? "Завершено" : "Идёт голосование"} · Голосов {total}
          </small>
          <div className="deskChoices">
            {poll.options.map((title, i) => (
              <button
                key={i}
                style={{
                  backgroundSize:
                    (100 * poll.counts[i]) / (total || 1) + "% 100%",
                }}
                disabled={gm || poll.closed || room.status !== "active"}
                aria-pressed={poll.mine === i}
                onClick={() =>
                  send("desk", { op: "vote", id: poll.id, index: i })
                }
              >
                <span>
                  {poll.mine === i ? "✓ " : ""}
                  {title}
                </span>{" "}
                <b>{poll.counts[i]}</b>
              </button>
            ))}
          </div>
          {!poll.closed &&
            (gm ? (
              <button
                onClick={() => send("desk", { op: "close", id: poll.id })}
              >
                Завершить голосование
              </button>
            ) : (
              <small>
                {room.status !== "active"
                  ? "Вернитесь в игру для голосования."
                  : "До завершения можно поменять голос."}
              </small>
            ))}
        </>
      )}
      {!gm && !poll && <p>Здесь появится вопрос мастера.</p>}
      {gm && (!poll || poll.closed) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (ready)
              void send(
                "desk",
                { op: "open", question, options: choices },
                () => {
                  ask("");
                  set(["", ""]);
                },
              );
          }}
        >
          <label>
            Вопрос партии
            <input
              placeholder="Куда идём дальше?"
              maxLength={150}
              required
              value={question}
              onChange={(e) => ask(e.target.value)}
            />
          </label>
          {choices.map((v, i) => (
            <input
              key={i}
              maxLength={60}
              required
              value={v}
              placeholder={"Вариант " + (i + 1)}
              aria-label={"Вариант " + (i + 1)}
              onChange={(e) =>
                set(choices.map((s, n) => (i === n ? e.target.value : s)))
              }
            />
          ))}
          <div className="row">
            {choices.length < 5 && (
              <button type="button" onClick={() => set([...choices, ""])}>
                + Вариант
              </button>
            )}
            {choices.length > 2 && (
              <button type="button" onClick={() => set(choices.slice(0, -1))}>
                Убрать последний
              </button>
            )}
          </div>
          <button className="primary" disabled={!question.trim() || !ready}>
            Начать голосование
          </button>
        </form>
      )}
    </section>
  );
}
function Marks({ room, send }: Props) {
  const [hero, choose] = useState("");
  const target =
    room.members.find((m) => m.character.id === hero) ?? room.members[0];
  return (
    <section id="desk-marks">
      <h2>
        <Sparkles />
        Состояния
      </h2>
      {target ? (
        <>
          <label>
            Герой
            <select
              value={target.character.id}
              onChange={(e) => choose(e.target.value)}
            >
              {room.members.map((m) => (
                <option key={m.character.id} value={m.character.id}>
                  {fullName(m.character)}
                </option>
              ))}
            </select>
          </label>
          <div className="deskMarks">
            {conditions.map((label) => {
              const active =
                room.desk?.conditions?.[target.character.id]?.includes(label) ??
                false;
              return (
                <button
                  key={label}
                  aria-pressed={active}
                  onClick={() =>
                    send("desk", {
                      op: "condition",
                      label,
                      hero: target.character.id,
                      enabled: !active,
                    })
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>
          <small>
            Метки видны партии. Снимите их вручную, когда эффект закончится.
            Модификаторы бросков мастер учитывает сам.
          </small>
        </>
      ) : (
        <p>Сначала пригласите героев.</p>
      )}
    </section>
  );
}
function Treasury({ room, send }: Props) {
  const [hero, choose] = useState("");
  const [draw, select] = useState<{
    item: string;
    id: string;
    hero: string;
    level: number;
  }>();
  const [receipt, show] = useState("");
  const group = room.members.filter((m) => m.active);
  const target = group.find((m) => m.character.id === hero) ?? group[0];
  const loot =
    draw &&
    target?.character.id === draw.hero &&
    draw.level === target.character.level &&
    room.catalog.find((i) => i.id === draw.item);
  return (
    <section id="desk-loot">
      <h2>
        <Gift />
        Добыча
      </h2>
      {target ? (
        <>
          <label>
            Кому достанется
            <select
              value={target.character.id}
              onChange={(e) => {
                choose(e.target.value);
                select(undefined);
                show("");
              }}
            >
              {group.map((m) => (
                <option key={m.character.id} value={m.character.id}>
                  {fullName(m.character)} · Ур. {m.character.level}
                </option>
              ))}
            </select>
          </label>
          <small>
            Случайный предмет из каталога комнаты с учётом уровня героя.
            Артефакты выдаются отдельно.
          </small>
          <button
            onClick={() => {
              const item = chooseReward(room.catalog, target.character.level);
              show("");
              if (item)
                select({
                  item: item.id,
                  id: crypto.randomUUID(),
                  hero: target.character.id,
                  level: target.character.level,
                });
            }}
          >
            {loot ? "Сменить находку" : "Подобрать добычу"}
          </button>
          {loot && draw && (
            <>
              <div className="deskPrize">
                <Icon item={loot} />
                <div>
                  <b>{loot.name}</b>
                  <small>{rarities[rarity(loot)]}</small>
                </div>
              </div>
              <p>{loot.description}</p>
              <button
                className="primary"
                onClick={() =>
                  send(
                    "economy",
                    {
                      id: draw.id,
                      op: "grant",
                      item: loot.id,
                      qty: 1,
                      userId: target.userId,
                      characterId: target.character.id,
                      reason: "Находка в приключении",
                    },
                    () => {
                      show(
                        "Выдано · " +
                          loot.name +
                          " · " +
                          fullName(target.character),
                      );
                      select(undefined);
                    },
                  )
                }
              >
                Выдать находку
              </button>
            </>
          )}
          {receipt && <p role="status">{receipt}</p>}
        </>
      ) : (
        <p>Нет активных героев.</p>
      )}
    </section>
  );
}
