import { useRef, useState } from "react";
import {
  Waypoints,
  MapPin,
  Swords,
  Dices,
  BookOpen,
  X,
  ArrowRight,
} from "lucide-react";
import {
  parentOf,
  locationKey,
  separator,
  type Room,
  type PlaceInfo,
} from "./rooms";
import type { Challenge } from "./checks";
import type { Battle } from "./battle";
import { autoLabel } from "./Gates";

type Scene = Challenge | Battle;
export function CampaignMap({
  room,
  events,
  jump,
}: {
  room: Room;
  events: Scene[];
  jump: (path: string, id?: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shown, show] = useState(false);
  const [flow, mode] = useState(true);
  const places = room.places ?? [];
  const all = [...room.challenges, ...room.battles];
  function open(path: string, id?: string) {
    dialog.current?.close();
    jump(path, id);
  }
  function link(node: Scene | PlaceInfo) {
    if (!node.after) return null;
    const source = all.find((e) => e.id === node.after);
    return (
      <small className={"edgeName " + node.outcome}>
        <ArrowRight />
        {source?.title ?? "Предыдущее событие"} · {autoLabel(node.outcome)}
        {"auto" in node && node.auto ? " · автоматически" : ""}
      </small>
    );
  }
  function area(p: PlaceInfo) {
    return (
      <button className="graphNode areaNode" onClick={() => open(p.path)}>
        <MapPin />
        <span>
          <strong>{flow ? p.path : p.path.split(separator).at(-1)}</strong>
          <small>
            {p.active ? "Активна" : "Неактивна"} · Героев{" "}
            {room.members.filter((m) => m.place === p.path).length}
          </small>
        </span>
      </button>
    );
  }
  function scene(e: Scene): React.ReactNode {
    const Icon =
      "fighters" in e ? Swords : e.mode === "story" ? BookOpen : Dices;
    const children = flow ? events.filter((n) => n.after === e.id) : [];
    const unlocks = flow ? places.filter((p) => p.after === e.id) : [];
    return (
      <li key={e.id}>
        {link(e)}
        <button
          className={"graphNode " + e.phase}
          onClick={() => open(e.location ?? "", e.id)}
        >
          <Icon />
          <span>
            <strong>{e.title}</strong>
            <small>
              {e.phase === "active" ? "В игре" : "В планах"}
              {flow ? " · " + (e.location || "Вне локации") : ""}
            </small>
            {e.requires && (
              <small>
                {e.either ? "Или предмет" : "Нужен предмет"} ·{" "}
                {room.catalog.find((i) => i.id === e.requires)?.name ??
                  "Нет в наборе"}
              </small>
            )}
          </span>
        </button>
        {!!(children.length + unlocks.length) && (
          <ul>
            {children.map(scene)}
            {unlocks.map((p) => (
              <li key={p.path}>
                {link(p)}
                {area(p)}
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  }
  function tree(p: PlaceInfo): React.ReactNode {
    const children = places.filter((c) => parentOf(c.path) === p.path);
    const local = events.filter(
      (e) => locationKey(e.location) === locationKey(p.path),
    );
    return (
      <li key={p.path}>
        {link(p)}
        {area(p)}
        {!!(children.length + local.length) && (
          <ul>
            {local.map(scene)}
            {children.map(tree)}
          </ul>
        )}
      </li>
    );
  }
  const roots = !shown
    ? []
    : events.filter((e) => !events.some((n) => n.id === e.after));
  return (
    <>
      <button
        className="addRoot"
        onClick={() => {
          show(true);
          dialog.current?.showModal();
        }}
      >
        <Waypoints />
        Диаграмма
      </button>
      <dialog
        className="campaignMap"
        ref={dialog}
        onClose={() => show(false)}
        aria-label="Диаграмма кампании"
      >
        {shown && (
          <>
            <header>
              <div className="row">
                <h2>Диаграмма кампании</h2>
                <button
                  aria-label="Закрыть диаграмму"
                  onClick={() => dialog.current?.close()}
                >
                  <X />
                </button>
              </div>
              <div className="row">
                <button aria-pressed={flow} onClick={() => mode(true)}>
                  Зависимости
                </button>
                <button aria-pressed={!flow} onClick={() => mode(false)}>
                  Локации
                </button>
              </div>
              <p>
                {flow
                  ? "Ветки показывают условия запуска событий и открытия входов."
                  : "События показаны в порядке мастера внутри каждой локации."}{" "}
                Нажмите на карточку, чтобы перейти к ней.
              </p>
            </header>
            <div className="graphCanvas">
              <ul>
                {flow ? (
                  <>
                    {roots.map(scene)}
                    {places
                      .filter(
                        (p) => p.after && !events.some((e) => e.id === p.after),
                      )
                      .map((p) => (
                        <li key={p.path}>
                          {link(p)}
                          {area(p)}
                        </li>
                      ))}
                  </>
                ) : (
                  <>
                    {places.filter((p) => !parentOf(p.path)).map(tree)}
                    {events.filter((e) => !e.location).map(scene)}
                  </>
                )}
              </ul>
              <p>
                Здесь пока нет{" "}
                {flow
                  ? "запланированных или активных событий"
                  : "локаций и событий"}
                .
              </p>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
