import { coins, isCoin } from "./equipment";
import { useState } from "react";
import { Pencil, Trash2, Plus, Check } from "lucide-react";
import { ItemPicker, ItemDialog } from "./ItemPicker";
import type { Tier } from "./checks";
import type { Item } from "./equipment";
export function Rewards({
  items,
  catalog,
  change,
}: {
  items: Tier[];
  catalog: Item[];
  change: (items: Tier[]) => void;
}) {
  const [edit, open] = useState(-1);
  const [picker, show] = useState<number | null>(null);
  const rows = items.map((t, i) => ({ t, i }));
  rows.sort((a, b) => b.t.threshold - a.t.threshold);
  return (
    <div className="rewards">
      {rows.map(({ t, i }) => {
        const name = isCoin(t.item)
          ? coins[t.item]
          : (catalog.find((x) => x.id === t.item)?.name ??
            "Предмет недоступен");
        const set = (v: Partial<Tier>) =>
          change(items.map((x, j) => (j === i ? { ...x, ...v } : x)));
        const valid =
          t.qty >= 1 &&
          t.qty <= 999 &&
          Number.isInteger(t.qty) &&
          t.threshold >= 1 &&
          t.threshold <= 20 &&
          Number.isInteger(t.threshold);
        return (
          <div key={i} className="rewardRow">
            {edit === i ? (
              <div className="rewardEditor">
                <button type="button" onClick={() => show(i)}>
                  <Pencil />
                  {name}
                </button>
                <div className="row">
                  <label>
                    Количество
                    <input
                      required
                      type="number"
                      min={1}
                      max={999}
                      value={t.qty || ""}
                      onChange={(e) => set({ qty: Number(e.target.value) })}
                    />
                  </label>
                  <label>
                    Порог нахождения
                    <input
                      required
                      type="number"
                      min={1}
                      max={20}
                      value={t.threshold || ""}
                      onChange={(e) =>
                        set({ threshold: Number(e.target.value) })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    disabled={!valid}
                    onClick={() => open(-1)}
                  >
                    <Check />
                    Готово
                  </button>
                </div>
              </div>
            ) : (
              <>
                <span>
                  {name} × {t.qty}
                </span>
                <strong>≥ {t.threshold}</strong>
                <button
                  type="button"
                  disabled={edit !== -1}
                  aria-label={"Изменить · " + name}
                  onClick={() => open(i)}
                >
                  <Pencil />
                </button>
              </>
            )}
            <button
              type="button"
              aria-label={"Удалить · " + name}
              onClick={() => {
                change(items.filter((_, j) => i !== j));
                if (edit >= i) open(edit === i ? -1 : edit - 1);
              }}
            >
              <Trash2 />
            </button>
          </div>
        );
      })}
      <button
        type="button"
        disabled={edit !== -1 || items.length >= 60}
        onClick={() => show(items.length)}
      >
        <Plus />
        Добавить предмет
      </button>
      {picker !== null && (
        <ItemDialog title="Выберите предмет" close={() => show(null)}>
          <ItemPicker
            withCoins
            catalog={catalog}
            pick={(item) => {
              if (picker === items.length)
                change([...items, { threshold: 1, qty: 1, item }]);
              else
                change(
                  items.map((t, i) => (i === picker ? { ...t, item } : t)),
                );
              open(picker);
              show(null);
            }}
          />
        </ItemDialog>
      )}
    </div>
  );
}
