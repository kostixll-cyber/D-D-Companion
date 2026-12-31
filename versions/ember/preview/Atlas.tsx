import React, { useState, useRef, useLayoutEffect } from "react";
import { base, type Item } from "../src/equipment";
import {
  families,
  family,
  models,
  conditions,
  themes,
  preset,
  forgeFor,
  compatible,
} from "../src/forge";
import { rarity, rarities, rarityGem, type Rarity } from "../src/rarity";
import { IconPreview } from "../src/ForgeEditor";

import { paintItem } from "../src/itemSprites";
import { drawIcon } from "../src/forgeArt";
import { paintHero } from "../src/mannequin";
import { company, type Outfit } from "./company";

export function Sample({ item, size = 48 }: { item: Item; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.clearRect(0, 0, size, size);
    if (item.kind === "potion" || item.kind === "supply") {
      c.save();
      c.scale(size / 24, size / 24);
      paintItem(c, item.id, true);
      c.restore();
    } else drawIcon(c, item, size);
  }, [item, size]);
  return <canvas aria-hidden width={size} height={size} ref={ref} />;
}

function OutfitCard({
  outfit,
  apply,
}: {
  outfit: Outfit;
  apply: (value: Outfit) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    paintHero(ref.current!.getContext("2d")!, outfit.look, outfit.worn);
  }, [outfit]);
  return (
    <button type="button" onClick={() => apply(outfit)}>
      <canvas ref={ref} width={336} height={336} aria-hidden />
      <span>{outfit.name}</span>
      <small>{outfit.worn.map((i) => i.name).join(" · ")}</small>
    </button>
  );
}
const modes = [
  "Стили",
  "Редкости",
  "Износ",
  "Семейство",
  "Каталог",
  "Комплекты",
];
export function Atlas({
  initial,
  tryOn,
  apply,
}: {
  initial: Item;
  tryOn: (item: Item) => void;
  apply: (outfit: Outfit) => void;
}) {
  const wearable = initial.kind === "armor" || initial.kind === "weapon";
  const first = wearable ? initial : base.find((i) => i.id === "longbow")!;
  const [model, choose] = useState(forgeFor(first).model);
  const [theme, style] = useState(forgeFor(first).theme ?? "classic");
  const [rank, grade] = useState<Rarity>(rarity(first));
  const [condition, wear] = useState(forgeFor(first).condition);
  const [mode, show] = useState(wearable ? 5 : 4);
  const [filter, search] = useState("");
  const group = family(model);
  const modelsInGroup = Object.keys(models).filter(
    (id) => family(id) === group,
  );
  const make = (key = model, r = rank, t = theme, c = condition): Item => {
    const source: Record<string, string> = {
      saber: "scimitar",
      katana: "longsword",
      twinaxe: "greataxe",
      wand: "staff",
      orb: "staff",
      grimoire: "staff",
    };
    const ref =
      base.find((i) => i.id === (source[key] ?? key)) ??
      base.find((i) => compatible(i, key))!;
    return {
      ...ref,
      name: models[key],
      rarity: r,
      forge: { ...preset(key, r, 0, t, forgeFor(first).shape), condition: c },
    };
  };
  const sets: [string, Item][] =
    mode === 0
      ? Object.entries(themes).map(([k, v]) => [v, make(model, rank, k)])
      : mode === 1
        ? (Object.keys(rarities) as Rarity[]).map((r) => [
            rarities[r],
            make(model, r),
          ])
        : mode === 2
          ? conditions.map((v, i) => [v, make(model, rank, theme, i)])
          : mode === 3
            ? modelsInGroup.map((k) => [models[k], make(k)])
            : base
                .filter((i) =>
                  i.name
                    .toLowerCase()
                    .replaceAll("ё", "е")
                    .includes(filter.trim().toLowerCase().replaceAll("ё", "е")),
                )
                .map((i) => [i.name, i]);
  return (
    <section className="atlas">
      <div className="atlasModes">
        {modes.map((m, i) => (
          <button
            type="button"
            key={m}
            aria-pressed={i === mode}
            onClick={() => show(i)}
          >
            {m}
          </button>
        ))}
      </div>
      {mode === 5 ? (
        <>
          <h2 className="companyTitle">Снаряжение отряда</h2>
          <p>
            Выберите комплект, чтобы примерить оружие, доспехи и плащ на своём
            герое.
          </p>
          <div className="atlasGrid company">
            {company.map((outfit) => (
              <OutfitCard key={outfit.name} outfit={outfit} apply={apply} />
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="atlasControls">
            {mode === 4 ? (
              <label>
                Поиск в каталоге
                <input
                  type="search"
                  value={filter}
                  placeholder="Например, копьё"
                  onChange={(e) => search(e.target.value)}
                />
              </label>
            ) : (
              <>
                {mode === 3 ? (
                  <label>
                    Категория
                    <select
                      value={group}
                      onChange={(e) =>
                        choose(
                          Object.keys(models).find(
                            (m) => family(m) === e.target.value,
                          )!,
                        )
                      }
                    >
                      {Object.entries(families).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label>
                    Модель
                    <select
                      value={model}
                      onChange={(e) => choose(e.target.value)}
                    >
                      {Object.entries(families).map(([k, v]) => (
                        <optgroup key={k} label={v}>
                          {Object.entries(models)
                            .filter(([id]) => family(id) === k)
                            .map(([id, title]) => (
                              <option key={id} value={id}>
                                {title}
                              </option>
                            ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                )}
                {mode !== 0 && (
                  <label>
                    Стиль
                    <select
                      value={theme}
                      onChange={(e) => style(e.target.value)}
                    >
                      {Object.entries(themes).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {mode !== 1 && (
                  <label>
                    Редкость
                    <select
                      value={rank}
                      onChange={(e) => grade(e.target.value as Rarity)}
                    >
                      {Object.entries(rarities).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {mode !== 2 && (
                  <label>
                    Состояние
                    <select
                      value={condition}
                      onChange={(e) => wear(+e.target.value)}
                    >
                      {conditions.map((c, i) => (
                        <option key={c} value={i}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}
          </div>
          <h2>
            {mode === 4
              ? "Базовые предметы"
              : mode === 3
                ? families[group]
                : models[model]}{" "}
            · {sets.length}
          </h2>
          <p>
            {mode === 4
              ? "Выберите предмет, чтобы открыть его в примерочной."
              : "Нажмите на карточку, чтобы примерить предмет и изменить детали."}
          </p>
          <div className={"atlasGrid" + (mode === 4 ? " allItems" : "")}>
            {sets.map(([label, item]) => (
              <button key={label} type="button" onClick={() => tryOn(item)}>
                {mode === 4 ? (
                  <Sample item={item} size={96} />
                ) : (
                  <IconPreview item={item} size={192} />
                )}
                <span>{label}</span>
                {mode === 4 && (
                  <small style={{ color: rarityGem[rarity(item)] }}>
                    {rarities[rarity(item)]}
                  </small>
                )}
              </button>
            ))}
          </div>
          {!sets.length && <p>Совпадений нет. Попробуйте часть названия.</p>}
        </>
      )}
    </section>
  );
}
