import { useState } from "react";
import { dice, rolled } from "./dice";
import { signed } from "./rules";
export function DiceFields({
  formula,
  modifier = 0,
  name = "dice",
  generated,
  labels,
}: {
  formula: string;
  modifier?: number;
  name?: string;
  labels?: string[];
  generated?: number[];
}) {
  const parsed = dice(formula);
  const [entry, set] = useState<string[]>(generated?.map(String) ?? []);
  if (!parsed) return <p role="alert">Пример формулы — 2к6+1к4+4</p>;
  const result = rolled(formula, entry.map(Number));
  return (
    <>
      <div className="rolls">
        {parsed.groups.map((g, i) => (
          <label key={i}>
            {labels?.[i] && labels[i] + " · "}Сумма {g.label}
            <input
              name={name}
              inputMode="numeric"
              type="number"
              placeholder={g.count + "–" + g.count * g.sides}
              required
              min={g.count}
              max={g.count * g.sides}
              value={entry[i] ?? ""}
              onChange={(e) => {
                const values = parsed.groups.map((_, j) => entry[j] ?? "");
                values[i] = e.target.value;
                set(values);
              }}
            />
          </label>
        ))}
      </div>
      <p>
        Бонус формулы {signed(parsed.bonus)}
        {modifier !== 0 ? " · Характеристика " + signed(modifier) : ""}
        {result !== null && <b> · Итог {result + modifier}</b>}
      </p>
    </>
  );
}
export const sums = (form: HTMLFormElement) =>
  new FormData(form).getAll("dice").map(Number);
