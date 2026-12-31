import { GripVertical } from "lucide-react";
import { movePointer } from "./PlaceDrag";
import { useState } from "react";
import {
  MapPin,
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowRight,
} from "lucide-react";
import {
  fullName,
  local,
  parentOf,
  separator,
  adjacent,
  type Room,
  type PlaceInfo,
} from "./rooms";
import { classes } from "./rules";
import { MasterNote } from "./Gates";
import { Portrait } from "./Sheet";
import "./places.css";

type Props = {
  room: Room;
  uid: string;
  send: (
    action: string,
    params: Record<string, unknown>,
    after?: () => void,
  ) => Promise<void>;
};
export function Party({
  room,
  path,
  send,
}: {
  room: Room;
  path: string;
  send?: Props["send"];
}) {
  if (
    room.battles.some((b) => b.phase === "active" && local({ place: path }, b))
  )
    send = undefined;
  return (
    <div className="placeParty">
      {room.members
        .filter((m) => m.place === path)
        .map(({ character: h, active, userId }) => (
          <div
            key={h.id}
            data-hero={userId}
            onPointerDown={(e) =>
              send && movePointer(e, { userId }, room, send)
            }
          >
            {send && (
              <span className="touchGrip" title="Перетащите героя в локацию">
                <GripVertical />
              </span>
            )}
            <Portrait race={h.race} photo={h.photo} />
            <span>
              {fullName(h)}
              <small>
                {classes[h.classId].name} · {active ? "Активен" : "Неактивен"}
              </small>
            </span>
          </div>
        ))}
    </div>
  );
}
type Edit = { place?: PlaceInfo; parent: string };
export function PlaceForm({
  room,
  send,
  edit,
  close,
}: Props & { edit: Edit; close: () => void }) {
  const { place: p, parent } = edit;
  const [container, reparent] = useState(parent);
  const sources = [...room.challenges, ...room.battles].filter(
    (e) => e.phase === "draft" || e.phase === "active",
  );
  const [name, set] = useState(p?.path.split(separator).at(-1) ?? ""),
    [note, write] = useState(p?.note ?? ""),
    [description, describe] = useState(p?.description ?? ""),
    [after, requireEvent] = useState(p?.after ?? ""),
    [outcome, result] = useState(p?.outcome ?? "");
  const source = room.challenges.find((c) => c.id === after);
  return (
    <form
      className="locationFields"
      onSubmit={(e) => {
        e.preventDefault();
        void send(
          "place",
          {
            op: "save",
            create: !p,
            name: name.trim(),
            parent: container,
            path: p?.path ?? (parent ? parent + separator : "") + name.trim(),
            description,
            note,
            after,
            outcome,
          },
          close,
        );
      }}
    >
      <strong>
        {p?.path ?? (parent ? "Внутри · " + parent : "Новая локация")}
      </strong>
      <label className={p ? undefined : "wholeField"}>
        Название локации
        <input
          required
          maxLength={80}
          pattern="[^›]+"
          value={name}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {p && (
        <label>
          Родительская локация
          <select value={container} onChange={(e) => reparent(e.target.value)}>
            <option value="">Верхний уровень</option>
            {room.places
              ?.filter(
                (v) =>
                  v.path !== p.path && !v.path.startsWith(p.path + separator),
              )
              .map((v) => (
                <option key={v.path}>{v.path}</option>
              ))}
          </select>
          {container !== parent &&
            room.places?.some((v) => v.path === container && !v.active) && (
              <small>
                Ветка станет неактивной. Герои перейдут в другую активную
                локацию или за пределы локаций.
              </small>
            )}
        </label>
      )}
      <label>
        Описание для игроков
        <textarea
          rows={3}
          maxLength={4000}
          value={description}
          onChange={(e) => describe(e.target.value)}
        />
      </label>
      <MasterNote value={note} change={write} />
      {(container || p?.after) && (
        <>
          <label>
            Открыть вход после события
            <select
              value={after}
              onChange={(e) => {
                requireEvent(e.target.value);
                result("");
              }}
            >
              <option value="">Вход свободный</option>
              {after && !sources.some((e) => e.id === after) && (
                <option hidden disabled value={after}>
                  Сохранённое условие
                </option>
              )}
              {sources.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.location && c.location + " · "}
                  {c.title}
                </option>
              ))}
            </select>
          </label>
          {source && (source.mode === "story" || source.dc != null) && (
            <label>
              Условие входа
              <select value={outcome} onChange={(e) => result(e.target.value)}>
                <option value="">Любой исход</option>
                {source.mode === "story" ? (
                  source.options?.map((o) => <option key={o}>{o}</option>)
                ) : (
                  <>
                    <option value="success">Успех</option>
                    <option value="failure">Провал</option>
                  </>
                )}
              </select>
            </label>
          )}
        </>
      )}
      <div className="row">
        <button className="primary" disabled={!name.trim()}>
          Сохранить локацию
        </button>
        <button type="button" onClick={close}>
          Закрыть
        </button>
      </div>
    </form>
  );
}
export function Places(props: Props) {
  const { room, uid, send } = props,
    places = room.places ?? [];
  const [who, choose] = useState("*"),
    [to, target] = useState("");
  const mine = room.members.find((m) => m.userId === uid),
    path = mine?.place ?? "",
    current = places.find((p) => p.path === path);
  if (room.role !== "master") {
    if (!places.length && !path) return null;
    const up = parentOf(path);
    const fighting = room.battles.some(
      (b) =>
        b.phase === "active" &&
        local({ place: path }, b) &&
        (!!path || b.fighters.some((f) => f.user === uid)),
    );
    return (
      <section className="mapPanel">
        <h2>
          <MapPin />
          {path || "Вне локации"}
        </h2>
        <p>{current?.description}</p>
        <Party room={room} path={path} />
        {fighting ? (
          <small>Переходы откроются после боя</small>
        ) : (
          mine?.active && (
            <div className="row">
              {path && (
                <button onClick={() => send("place", { op: "move", path: up })}>
                  <ArrowUp />
                  {up.split(separator).at(-1) || "Вне локации"}
                </button>
              )}
              {places
                .filter((p) => p.path !== up && adjacent(path, p.path))
                .map((p) => (
                  <button
                    key={p.path}
                    onClick={() => send("place", { op: "move", path: p.path })}
                  >
                    <ArrowRight />
                    {p.path.split(separator).at(-1)}
                  </button>
                ))}
            </div>
          )
        )}
      </section>
    );
  }

  if (!places.length || !room.members.length) return null;
  const blocked = (id: string) =>
    room.members.some(
      (m) =>
        (id === "*" || id === m.userId) &&
        m.place !== to &&
        room.battles.some(
          (b) =>
            b.phase === "active" &&
            local(m, b) &&
            (m.place || b.fighters.some((f) => f.user === m.userId)),
        ),
    );
  return (
    <details className="mapPanel">
      <summary>
        <MapPin />
        Перемещение героев
      </summary>
      <div className="travel">
        <label>
          Кого переместить
          <select value={who} onChange={(e) => choose(e.target.value)}>
            <option value="*">Вся партия</option>
            {room.members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {fullName(m.character)} · {m.place || "Вне локации"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Куда переместить
          <select
            value={places.some((p) => p.path === to) ? to : ""}
            onChange={(e) => target(e.target.value)}
          >
            <option value="">Вне локации</option>
            {places.map((p) => (
              <option key={p.path} value={p.path}>
                {p.path}
                {!p.active && " · будет активирована"}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={
            blocked(who) || (!!to && !places.some((p) => p.path === to))
          }
          onClick={() => send("place", { op: "move", path: to, userId: who })}
        >
          {blocked(who) ? "Дождитесь окончания боя" : "Переместить"}
        </button>
      </div>
    </details>
  );
}
export function LocationControls({
  p,
  props,
  expand,
  collapsed,
  children,
}: {
  p: PlaceInfo;
  props: Props;
  expand: () => void;
  collapsed: boolean;
  children?: React.ReactNode;
}) {
  const { room, send } = props;
  const [editing, edit] = useState<Edit>();
  const parent = parentOf(p.path);
  return (
    <>
      <div className="placeTools mapTools">
        {!parent ? (
          <button
            aria-pressed={p.active}
            onClick={() =>
              send("place", { op: "toggle", path: p.path, active: !p.active })
            }
          >
            {p.active ? "Активна · отключить" : "Активировать"}
          </button>
        ) : (
          <small>{p.active ? "Активна" : "Неактивна"}</small>
        )}
        <button
          title="Добавить подлокацию"
          aria-label={"Добавить подлокацию · " + p.path}
          onClick={() => {
            expand();
            edit({ parent: p.path });
          }}
        >
          <Plus />
          Локация
        </button>
        {children}
        <button
          aria-label={"Изменить локацию · " + p.path}
          title="Изменить локацию"
          onClick={() => {
            expand();
            edit({ place: p, parent });
          }}
        >
          <Pencil />
        </button>
        <button
          aria-label={"Удалить локацию · " + p.path}
          title="Удалить локацию"
          onClick={() => {
            if (
              window.confirm(
                "Удалить «" +
                  p.path +
                  "» вместе с её описанием и заметками? Вложенные локации поднимутся на уровень выше. Герои и события этой локации перейдут в «" +
                  (parent || "Вне локации") +
                  "».",
              )
            )
              void send("place", { op: "delete", path: p.path });
          }}
        >
          <Trash2 />
        </button>
      </div>
      {!collapsed && (
        <div className="locationBody">
          {editing && (
            <div className="mapPanel">
              <PlaceForm
                key={editing.place ? "edit" : "child"}
                {...props}
                edit={editing}
                close={() => edit(undefined)}
              />
            </div>
          )}
          {p.description && <p>{p.description}</p>}
          {p.note && <p className="privateNote">{p.note}</p>}
          {p.after && (
            <small>
              Вход после ·{" "}
              {[...room.challenges, ...room.battles].find(
                (c) => c.id === p.after,
              )?.title ?? "событие недоступно"}{" "}
              ·{" "}
              {p.outcome === "success"
                ? "Успех"
                : p.outcome === "failure"
                  ? "Провал"
                  : p.outcome || "Любой исход"}
            </small>
          )}
        </div>
      )}
    </>
  );
}
