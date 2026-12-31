import { useId, useState } from "react";
import { Icon } from "./ItemArt";
import { kinds, type Item } from "./equipment";
type Option = {
  id: string;
  name: string;
  kind: Item["kind"] | "monster";
  source?: string;
  icon?: string;
};
const norm = (s: string) => s.toLowerCase().replaceAll("ё", "е").trim();
export function matches(i: Pick<Option, "name" | "source">, q: string) {
  return norm(i.name + " " + (i.source ?? "")).includes(norm(q));
}
export function Options({ items }: { items: Option[] }) {
  return Object.entries({ ...kinds, monster: "Монстры" }).map(([k, label]) => {
    const entries = items
      .filter((i) => i.kind === k)
      .sort((a, b) => a.name.localeCompare(b.name, "ru", { numeric: true }));
    return entries.length ? (
      <optgroup key={k} label={label}>
        {entries.map((i) => (
          <option key={i.id} value={i.id}>
            {i.name}
            {i.source ? " · " + i.source : ""}
          </option>
        ))}
      </optgroup>
    ) : null;
  });
}
export function ItemSearch({
  label,
  items,
  query,
  search,
  pick,
}: {
  label: string;
  items: Option[];
  query: string;
  search: (q: string) => void;
  pick: (id: string) => void;
}) {
  const [open, show] = useState(false),
    [active, mark] = useState(-1);
  const id = useId();
  const list = [...items].sort((a, b) =>
    a.name.localeCompare(b.name, "ru", { numeric: true }),
  );
  function select(item: Option) {
    search("");
    pick(item.id);
    show(false);
    mark(-1);
  }
  return (
    <div className="itemSearch">
      <label>
        {label}
        <input
          type="search"
          aria-label={"Поиск · " + label}
          aria-controls={id}
          aria-expanded={open}
          aria-activedescendant={open && list[active] ? id + active : undefined}
          role="combobox"
          aria-autocomplete="list"
          placeholder="Поиск по названию"
          value={query}
          onFocus={() => show(true)}
          onClick={() => show(true)}
          onBlur={() => {
            show(false);
            mark(-1);
          }}
          onChange={(e) => {
            search(e.target.value);
            show(true);
            mark(-1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && open) {
              e.preventDefault();
              e.stopPropagation();
              show(false);
            }
            if (e.key === "Enter") {
              e.preventDefault();
              const choice = list[active] ?? list[0];
              if (open && choice) select(choice);
            }
            if (["ArrowDown", "ArrowUp"].includes(e.key)) {
              e.preventDefault();
              show(true);
              const index = Math.max(
                0,
                Math.min(
                  list.length - 1,
                  active + (e.key === "ArrowDown" ? 1 : -1),
                ),
              );
              mark(index);
              requestAnimationFrame(() =>
                document
                  .getElementById(id + index)
                  ?.scrollIntoView({ block: "nearest" }),
              );
            }
          }}
        />
      </label>
      {open && (
        <div
          id={id}
          className="itemMatches"
          role="listbox"
          aria-label={label}
          onMouseDown={(e) => e.preventDefault()}
        >
          {list.map((i, n) => (
            <button
              id={id + n}
              tabIndex={-1}
              type="button"
              role="option"
              key={i.id}
              aria-selected={n === active}
              onClick={() => select(i)}
            >
              {i.kind !== "monster" && <Icon item={i} />}
              {i.name}
              {i.source ? " · " + i.source : ""}
            </button>
          ))}
          {!list.length && <small>Совпадений нет</small>}
        </div>
      )}
    </div>
  );
}
export function ItemSelect({
  catalog,
  value,
  onChange,
  label = "Предмет",
  name,
  optional = false,
}: {
  catalog: Item[];
  value?: string;
  onChange: (id: string) => void;
  label?: string;
  name?: string;
  optional?: boolean;
}) {
  const [query, search] = useState("");
  const found = catalog.filter((i) => matches(i, query));
  const selected = catalog.find((i) => i.id === value);
  return (
    <div className="catalogPicker">
      <ItemSearch
        label={label}
        query={query}
        search={search}
        items={found}
        pick={onChange}
      />
      <select
        name={name}
        aria-label={label}
        required={!optional}
        value={value ?? ""}
        onChange={(e) => {
          onChange(e.target.value);
          search("");
        }}
      >
        {optional && <option value="">Не требуется</option>}
        {selected && !found.includes(selected) && (
          <option value={value}>{selected.name} · выбрано</option>
        )}
        <Options items={found} />
      </select>
    </div>
  );
}
