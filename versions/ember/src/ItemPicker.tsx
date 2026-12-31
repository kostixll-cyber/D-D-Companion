import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, ArrowDownAZ, ArrowUpZA } from "lucide-react";
import { coins, denominations, kinds, type Item } from "./equipment";
import { Icon } from "./ItemArt";
import { matches } from "./Catalog";

export function ItemDialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="itemDialog"
      aria-label={title}
      ref={ref}
      onCancel={close}
    >
      <div className="itemTop">
        <h2>{title}</h2>
        <button type="button" aria-label="Закрыть" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function ItemPicker({
  catalog,
  pick,
  withCoins = false,
}: {
  catalog: Item[];
  pick: (id: string) => void;
  withCoins?: boolean;
}) {
  const [query, search] = useState(""),
    [category, filter] = useState("all"),
    [reverse, sort] = useState(false);
  const categories = {
    all: "Всё",
    ...kinds,
    ...(withCoins ? { coin: "Монеты" } : {}),
  };
  const options = [
    ...catalog,
    ...(withCoins
      ? denominations.map((id) => ({
          id,
          name: coins[id],
          kind: "coin" as const,
        }))
      : []),
  ]
    .filter(
      (i) => (category === "all" || i.kind === category) && matches(i, query),
    )
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, "ru", { numeric: true }) *
        (reverse ? -1 : 1),
    );
  const Arrow = reverse ? ArrowUpZA : ArrowDownAZ;
  return (
    <>
      <div className="itemSearchBar">
        <input
          aria-label="Поиск по названию"
          type="search"
          placeholder="Поиск по названию"
          value={query}
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
        />
        <button
          type="button"
          aria-label="Сортировка по алфавиту"
          aria-pressed={reverse}
          onClick={() => sort(!reverse)}
        >
          <Arrow />
          {reverse ? "Я–А" : "А–Я"}
        </button>
      </div>
      <div className="filters">
        {Object.entries(categories).map(([id, label]) => (
          <button
            type="button"
            key={id}
            aria-pressed={category === id}
            onClick={() => filter(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="itemResults" key={category + ":" + reverse + query}>
        {options.map((i) => (
          <button
            type="button"
            key={i.id}
            data-option={i.id}
            onClick={() => pick(i.id)}
          >
            {i.kind === "coin" ? (
              <span className={"coin " + i.id}>{i.name[0]}</span>
            ) : (
              <Icon item={i} />
            )}
            <span>
              {i.name}
              <small>
                {i.kind === "coin"
                  ? "Монеты"
                  : [kinds[i.kind], i.source].filter(Boolean).join(" · ")}
              </small>
            </span>
          </button>
        ))}
        {!options.length && (
          <p>
            Предметы не найдены. Проверьте название или выберите другую
            категорию.
          </p>
        )}
      </div>
    </>
  );
}
