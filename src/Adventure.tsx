import { useState, useRef, useEffect } from "react";
import {
  BookOpen,
  Dices,
  MapPin,
  Medal,
  NotebookPen,
  Users,
} from "lucide-react";
import { separator, type Room, type JournalNpc } from "./rooms";
import { paint } from "./pixelPortrait";
import {
  achievements,
  atlas,
  category,
  chapters,
  generateNpc,
  npcLook,
  sessionEvents,
} from "./adventureData";
import { landscape, pins } from "./adventureMap";
import "./adventure.css";

type Props = {
  room: Room;
  uid: string;
  send: (
    action: string,
    data?: Record<string, unknown>,
    after?: () => void,
  ) => Promise<unknown>;
  go: (page: string) => void;
  initialTab?: "npcs";
};
type Page = "map" | "history" | "diary" | "npcs";
const tabs: [Page, string][] = [
  ["map", "Карта"],
  ["history", "Летопись"],
  ["diary", "Дневник"],
  ["npcs", "NPC"],
];
const dateFormat = new Intl.DateTimeFormat("ru", {
  dateStyle: "short",
  timeStyle: "short",
});
const stamp = (date: string) => dateFormat.format(new Date(date));

export function Adventure(props: Props) {
  return <Journal key={props.room.id + props.uid} {...props} />;
}
function Journal(props: Props) {
  const { room, go } = props;
  const [page, set] = useState<Page>(props.initialTab ?? "map");
  const [draft, edit] = useState<JournalNpc>();
  const [entry, write] = useState<{ text: string; previous: string }>();
  const saved = room.journal?.diary ?? "";
  const stale = entry && entry.previous !== saved;
  return (
    <div className="adventure">
      <div role="group" aria-label="Журнал приключений" className="advTabs">
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => set(id)} aria-pressed={page === id}>
            {label}
            {(id === "diary" && entry) || (id === "npcs" && draft) ? " •" : ""}
          </button>
        ))}
      </div>
      {page === "map" && (
        <div className="room-grid">
          <MapView {...props} />
          <Feats room={room} />
        </div>
      )}
      {page === "history" && <Chronicle room={room} go={go} />}
      {page === "npcs" && <People {...props} draft={draft} edit={edit} />}
      {page === "diary" && (
        <section>
          <h2>
            <NotebookPen />
            Личный дневник
          </h2>
          <p>
            Эти записи в комнате видны только вам. Перед выходом сохраните
            изменения.
          </p>
          <label>
            Мои заметки
            <textarea
              rows={10}
              maxLength={6000}
              placeholder="Имена, обещания, догадки…"
              value={entry?.text ?? saved}
              onChange={(e) =>
                write(
                  e.target.value === saved
                    ? undefined
                    : {
                        text: e.target.value,
                        previous: entry?.previous ?? saved,
                      },
                )
              }
            />
          </label>
          <small aria-live="polite">
            {entry ? "Есть несохранённые изменения" : "Сохранено"} ·{" "}
            {(entry?.text ?? saved).length} / 6000
          </small>
          {stale && (
            <div>
              <p>
                Дневник изменён на другом устройстве. Проверьте сохранённый
                текст перед заменой.
              </p>
              <blockquote>{saved || "Пусто"}</blockquote>
              <button className="secondary" onClick={() => write(undefined)}>
                Загрузить сохранённое
              </button>
            </div>
          )}
          <button
            disabled={!entry || !room.journal}
            className="primary"
            onClick={() =>
              entry &&
              props.send(
                "journal",
                { op: "diary", text: entry.text, previous: saved },
                () =>
                  write((current) =>
                    current === entry
                      ? undefined
                      : current && { ...current, previous: entry.text },
                  ),
              )
            }
          >
            {stale ? "Заменить моей версией" : "Сохранить дневник"}
          </button>
        </section>
      )}
    </div>
  );
}

function MapView({ room, uid, go }: Props) {
  const [selected, select] = useState<string>();
  const [offset, turn] = useState(0);
  const { places, focus, neighbors } = atlas(room, uid, selected);
  const start = offset < neighbors.length ? offset : 0;
  const nodes = focus ? [focus, ...neighbors.slice(start, start + 4)] : [];
  const image = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = image.current?.getContext("2d");
    if (ctx) landscape(ctx, nodes.length);
  }, [nodes.length]);
  function center(path?: string) {
    select(path);
    turn(0);
  }
  return (
    <section>
      <h2>
        <MapPin />
        Карта путешествия <small>День {room.day}</small>
      </h2>
      <div className="advMap">
        <canvas width="160" height="108" ref={image} aria-hidden="true" />
        {nodes.map((node, i) => (
          <button
            key={node.path}
            className="advMark"
            data-status={node.status}
            title={node.label + " · " + node.status}
            style={{
              left: (pins[i][0] / 160) * 100 + "%",
              top: (pins[i][1] / 108) * 100 + "%",
            }}
            onClick={() => center(i ? node.path : undefined)}
            aria-label={
              i ? node.label + " · " + node.status : "Вернуться к началу карты"
            }
          >
            <span>
              {node.status === "Неизведано"
                ? "? "
                : node.status === "Посещено"
                  ? "✓ "
                  : node.status === "Закрыто"
                    ? "× "
                    : "◆ "}
              {node.label.split(separator).at(-1)}
            </span>
          </button>
        ))}
      </div>
      {neighbors.length > 4 && (
        <button className="more" onClick={() => turn(start + 4)}>
          Другие пути · {Math.floor(start / 4) + 1} /{" "}
          {Math.ceil(neighbors.length / 4)}
        </button>
      )}
      {focus ? (
        <>
          <h3>{focus.label}</h3>
          <small>
            {focus.status} · Мест на карте {places.length}
          </small>
          {focus.description && <p>{focus.description}</p>}
          <div className="advKey">
            <span>◆ {room.role === "master" ? "Здесь герои" : "Вы здесь"}</span>
            <span>✓ Посещено</span>
            <span>? Неизведано</span>
            {room.role === "master" && <span>× Закрыто</span>}
          </div>
          {room.role === "master" && (
            <label>
              В центре карты
              <select
                value={focus.path}
                onChange={(e) => center(e.target.value)}
              >
                {places.map((p) => (
                  <option key={p.path}>{p.path}</option>
                ))}
              </select>
            </label>
          )}
          {selected && (
            <button className="more" onClick={() => center()}>
              К началу карты
            </button>
          )}
        </>
      ) : (
        <p>Карта появится, когда откроется первая локация.</p>
      )}
      <button className="secondary" onClick={() => go("checks")}>
        К локациям и событиям
      </button>
    </section>
  );
}

function Feats({ room }: { room: Room }) {
  const feats = achievements(room.events, room.members);
  return (
    <section>
      <h2>
        <Medal />
        Достижения отряда <small>{feats.length}</small>
      </h2>
      {!feats.length && (
        <p>
          Здесь появятся победы, критические попадания героев и спасения
          союзников.
        </p>
      )}
      {feats.map(({ title, hint, event }) => (
        <div key={title} className="advFeat">
          <Medal />
          <div>
            <b>{title}</b>
            <small>{hint}</small>
            <details>
              <summary>{stamp(event.at)}</summary>
              {event.text}
            </details>
          </div>
        </div>
      ))}
      <p>
        По последним доступным записям. Состав отряда и локация влияют на
        список.
      </p>
    </section>
  );
}

function Chronicle({ room, go }: Pick<Props, "room" | "go">) {
  const [id, choose] = useState("");
  const [group, filter] = useState("");
  const [limit, more] = useState(12);
  const session = room.sessions.find((s) => s.id === id);
  const events = sessionEvents(room.events, session);
  const groups = chapters(events);
  const visible = group ? (groups[group] ?? []) : events;
  return (
    <div className="room-grid advHistory">
      <section>
        <h2>
          <BookOpen />
          Летопись приключений
        </h2>
        <label>
          Период
          <select
            value={id}
            onChange={(e) => {
              choose(e.target.value);
              filter("");
              more(12);
            }}
          >
            <option value="">Все доступные записи</option>
            {room.sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.ended ? "Сессия" : "Сейчас"} · {stamp(s.started)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Раздел
          <select
            value={group}
            onChange={(e) => {
              filter(e.target.value);
              more(12);
            }}
          >
            <option value="">Все разделы · {events.length}</option>
            {group && !groups[group] && (
              <option value={group}>{group} · 0</option>
            )}
            {Object.entries(groups).map(([name, items]) => (
              <option key={name} value={name}>
                {name} · {items.length}
              </option>
            ))}
          </select>
        </label>
        {visible.slice(0, limit).map((e) => (
          <div className="advStory" key={e.id}>
            <div>
              <b>{category(e)}</b>
              <time>{stamp(e.at)}</time>
            </div>
            {e.text}
          </div>
        ))}
        {!visible.length && <p>Здесь пока нет записей.</p>}
        {visible.length > limit && (
          <button className="more" onClick={() => more(limit + 12)}>
            Показать ещё
          </button>
        )}
      </section>
      <section>
        <h2>Итоги сессии</h2>
        <Recap room={room} selected={session} />
        <button className="secondary" onClick={() => go("log")}>
          К истории и сессиям
        </button>
      </section>
    </div>
  );
}
function Recap({
  room,
  selected,
}: {
  room: Room;
  selected?: Room["sessions"][number];
}) {
  const current = selected ?? room.sessions[0];
  if (!current) return <p>Мастер ещё не начал сессию.</p>;
  const entries = sessionEvents(room.events, current);
  const groups = chapters(entries);
  return (
    <>
      <b>
        {current.ended ? "Завершена" : "Идёт"} · {stamp(current.started)}
      </b>
      {current.ended && current.summary && (
        <blockquote>{current.summary}</blockquote>
      )}
      <p>
        По доступной ленте за сессию, до 100 последних записей. У игроков видны
        общие события и текущая локация.
      </p>
      {Object.entries(groups).map(([name, items]) => (
        <div className="advTotal" key={name}>
          {name}
          <b>{items.length}</b>
        </div>
      ))}
      {!entries.length && <p>Нет доступных событий за этот период.</p>}
      {entries
        .filter((e) =>
          /^(Победа|Поражение|Завершена проверка|Длительный отдых) · | · новый уровень /.test(
            e.text,
          ),
        )
        .slice(0, 4)
        .reverse()
        .map((e) => (
          <p key={e.id}>{e.text}</p>
        ))}
    </>
  );
}
function Face({ seed }: { seed: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) paint(ctx, npcLook(seed));
  }, [seed]);
  return <canvas aria-hidden="true" ref={ref} width="64" height="64" />;
}

function People({
  room,
  send,
  draft,
  edit,
}: Props & { draft?: JournalNpc; edit: (d?: JournalNpc) => void }) {
  const [query, search] = useState("");
  const master = room.role === "master";
  const npcs = room.journal?.npcs ?? [];
  const visible = npcs.filter((n) =>
    [n.name, n.attitude, n.place, n.notes]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  if (master && draft) {
    const existing = npcs.some((n) => n.id === draft.id);
    return (
      <section>
        <h2>
          <Face seed={draft.seed} />
          {existing ? "Изменить NPC" : "Новый NPC"}
        </h2>
        <p>
          После публикации имя, место и все заметки увидят игроки. Секреты
          храните в личном дневнике.
        </p>
        {!existing && (
          <button className="secondary" onClick={() => edit(generateNpc())}>
            <Dices />
            Создать другой вариант
          </button>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send("journal", { op: "npc", npc: draft }, () => {
              search("");
              edit();
            });
          }}
        >
          <label>
            Имя
            <input
              required
              maxLength={60}
              value={draft.name}
              onChange={(e) => edit({ ...draft, name: e.target.value })}
            />
          </label>
          <label>
            Отношение к отряду
            <input
              maxLength={40}
              value={draft.attitude}
              onChange={(e) => edit({ ...draft, attitude: e.target.value })}
            />
          </label>
          <label>
            Место встречи
            <input
              list="advPlaces"
              maxLength={200}
              value={draft.place}
              onChange={(e) => edit({ ...draft, place: e.target.value })}
            />
          </label>
          <datalist id="advPlaces">
            {room.places
              ?.filter((p) => p.active)
              .map((p) => (
                <option key={p.path} value={p.path} />
              ))}
          </datalist>
          <label>
            Заметки
            <textarea
              rows={4}
              maxLength={500}
              value={draft.notes}
              onChange={(e) => edit({ ...draft, notes: e.target.value })}
            />
          </label>
          <div className="advButtons">
            <button className="primary" disabled={!draft.name.trim()}>
              {existing ? "Сохранить изменения" : "Опубликовать NPC"}
            </button>
            <button type="button" onClick={() => edit()}>
              Отмена
            </button>
            {existing && (
              <button
                className="danger"
                type="button"
                onClick={() => {
                  if (
                    confirm("Удалить NPC «" + draft.name + "» у всей группы?")
                  )
                    void send(
                      "journal",
                      { op: "removeNpc", id: draft.id },
                      () => edit(),
                    );
                }}
              >
                Удалить
              </button>
            )}
          </div>
        </form>
      </section>
    );
  }
  return (
    <section>
      <h2>
        <Users />
        Энциклопедия NPC <small>{npcs.length}</small>
      </h2>
      {master &&
        (npcs.length < 40 ? (
          <button className="primary" onClick={() => edit(generateNpc())}>
            <Dices />
            Сгенерировать NPC
          </button>
        ) : (
          <p>В энциклопедии уже 40 записей.</p>
        ))}
      {npcs.length > 0 && (
        <input
          aria-label="Поиск NPC"
          type="search"
          placeholder="Имя, место, заметки…"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      )}
      {!visible.length && (
        <p>
          {npcs.length
            ? "Ничего не найдено."
            : "Здесь появятся знакомые, которых мастер добавит в приключение."}
        </p>
      )}
      {visible.map((n) => (
        <article className="advNpc" key={n.id}>
          <Face seed={n.seed} />
          <div>
            <b>{n.name}</b>
            <small>{[n.attitude, n.place].filter(Boolean).join(" · ")}</small>
          </div>
          {master && (
            <button className="more" onClick={() => edit(n)}>
              Изменить
            </button>
          )}
          {n.notes && <p>{n.notes}</p>}
        </article>
      ))}
    </section>
  );
}
