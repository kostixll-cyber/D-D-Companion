import { local } from "./rooms";
import { ItemSelect } from "./Catalog";
import type { Gate } from "./checks";
import type { Room } from "./rooms";
export function Gates({
  room,
  id,
  value,
  change,
  auto,
  toggle,
  battle,
  expanded,
  children,
  label = "Условия запуска",
}: {
  room: Room;
  id: string;
  value: Gate;
  change: (g: Gate) => void;
  auto?: boolean;
  toggle: (checked: boolean) => void;
  battle?: boolean;
  expanded?: boolean;
  children?: React.ReactNode;
  label?: string;
}) {
  const events = [...room.challenges, ...room.battles].filter(
    (e) => e.id !== id && (e.phase === "draft" || e.phase === "active"),
  );
  const source =
    room.challenges.find((c) => c.id === value.after) ??
    (value.after ? room.pastChecks?.[value.after] : undefined);
  return (
    <details
      className="gates"
      open={expanded}
      data-quick={expanded || undefined}
    >
      <summary>
        {label}
        {value.after || value.requires ? " · заданы" : ""}
      </summary>
      <label>
        Завершённое событие
        <select
          value={value.after ?? ""}
          onChange={(e) => change({ after: e.target.value, outcome: "" })}
        >
          <option value="">Не требуется</option>
          {value.after && !events.some((e) => e.id === value.after) && (
            <option hidden disabled value={value.after}>
              {source?.title ?? "Сохранённое условие"}
            </option>
          )}
          {events.map((c) => (
            <option key={c.id} value={c.id}>
              {c.location ? c.location + " · " : ""}
              {c.title}
            </option>
          ))}
        </select>
      </label>
      {value.after && (
        <label className="pack-check">
          <input
            type="checkbox"
            checked={!!auto}
            onChange={(e) => toggle(e.target.checked)}
          />
          {battle
            ? "Начать бой автоматически после события"
            : "Начать автоматически после события"}
        </label>
      )}
      {source?.mode !== "story" && source?.dc === null && (
        <small>
          Для выбора исхода задайте сложность проверки «{source.title}».
        </small>
      )}
      {source && (source.mode === "story" || source.dc !== null) && (
        <label>
          Исход события
          <select
            value={value.outcome ?? ""}
            onChange={(e) => change({ outcome: e.target.value })}
          >
            <option value="">Любой</option>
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
      <ItemSelect
        name="requires"
        label="Предмет у активного героя"
        catalog={room.catalog}
        value={value.requires}
        optional
        onChange={(requires) => change({ requires })}
      />
      {children}
      {value.after &&
        value.requires &&
        !(value as { consumable?: boolean }).consumable && (
          <label>
            Применить
            <select
              value={value.either ? "or" : "and"}
              onChange={(e) => change({ either: e.target.value === "or" })}
            >
              <option value="and">Оба условия</option>
              <option value="or">Любое условие</option>
            </select>
          </label>
        )}
    </details>
  );
}
export function autoLabel(outcome?: string) {
  return outcome === "success"
    ? "Успешно"
    : outcome === "failure"
      ? "Провалено"
      : outcome || "Любой исход";
}
export function failedOutcome(room: Room, value: Gate) {
  if (!value.after || !value.outcome) return;
  const source =
    room.challenges.find((e) => e.id === value.after) ??
    room.pastChecks?.[value.after];
  if (source?.phase !== "done" || source.result === value.outcome) return;
  const describe = (result?: string) =>
    !result
      ? "нет результата"
      : source.mode === "story"
        ? result
        : result === "success"
          ? "успех"
          : "провал";
  return (
    "«" +
    source.title +
    "» — " +
    describe(source.result) +
    ". Нужный исход — " +
    describe(value.outcome) +
    "."
  );
}
export function unmet(room: Room, value: Gate) {
  const after = [...room.challenges, ...room.battles].find(
    (e) => e.id === value.after,
  );
  const missing = [];
  if (value.after && after && after.phase !== "done")
    missing.push("завершить «" + (after?.title ?? "недоступное событие") + "»");
  else if (failedOutcome(room, value))
    missing.push(
      "получить другой исход события «" +
        (after?.title ?? room.pastChecks?.[value.after!]?.title) +
        "»",
    );
  if (
    value.requires &&
    !room.members.some(
      (m) =>
        local(m, value) &&
        m.active &&
        !m.dead &&
        m.bag.items[value.requires!] > 0,
    )
  )
    missing.push(
      "получить «" +
        room.catalog.find((i) => i.id === value.requires)?.name +
        "»",
    );
  if (
    !missing.length ||
    (value.either &&
      missing.length < Number(!!value.after) + Number(!!value.requires))
  )
    return "";
  return "Нужно " + missing.join(value.either ? " или " : " и ");
}
export function Missing({ room, value }: { room: Room; value: Gate }) {
  const reason = unmet(room, value);
  return reason ? <p className="eventReason">{reason}</p> : null;
}
export function Location({
  value,
  change,
}: {
  value?: string;
  change: (s: string) => void;
}) {
  return (
    <label>
      Локация
      <input
        list="locations"
        placeholder="Вне локации"
        value={value ?? ""}
        maxLength={512}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
export function MasterNote({
  value,
  change,
}: {
  value: string;
  change: (v: string) => void;
}) {
  return (
    <label>
      Комментарий мастера · только для вас
      <textarea
        maxLength={4000}
        rows={3}
        value={value}
        onChange={(e) => change(e.target.value)}
        placeholder="Заметки к сцене"
      />
    </label>
  );
}
