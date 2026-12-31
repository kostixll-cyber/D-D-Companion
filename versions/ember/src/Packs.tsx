import { ItemSearch, Options, matches } from "./Catalog";
import { MonsterEditor, createMonster } from "./MonsterEditor";
import { dice } from "./dice";
import { ForgeEditor, RarityPicker } from "./ForgeEditor";
import { compatible } from "./forge";
import { ArtPicker } from "./ItemArt";
import { useRef, useState } from "react";
import {
  PackagePlus,
  Plus,
  Trash2,
  ArrowLeft,
  Save,
  BookOpen,
} from "lucide-react";
import { api } from "./api";
import { type Item, type Pack, kinds } from "./equipment";

type Props = { packs: Pack[]; update: (p: Pack[]) => void; canForge: boolean };
function patchItem(item: Item, patch: Partial<Item>) {
  const next = { ...item, ...patch };
  if (next.kind !== "armor") delete next.shield;
  if (next.forge && !compatible(next, next.forge.model)) delete next.forge;
  return next;
}
const entry = (): Item => ({
  id: crypto.randomUUID(),
  kind: "weapon",
  name: "",
  description: "",
  damage: "1к6",
  addStat: false,
  stat: "str",
  dex: "full",
  ac: 11,
});

export function Packs({ packs, update, canForge }: Props) {
  const [draft, set] = useState<Pack>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const [query, search] = useState("");
  const [index, focus] = useState(0),
    [note, show] = useState("");
  const alternate = useRef(
    new Map<string, Item | import("./battle").Monster>(),
  );
  function edit(p: Pack) {
    alternate.current.clear();
    set(p);
    focus(p.items.length ? 0 : -1);
    search("");
    fail("");
    show("");
  }
  if (!draft)
    return (
      <section className="workshop">
        <h2>
          <BookOpen />
          Наборы снаряжения
        </h2>
        <p>Предметы и монстры обновляются во всех подключённых комнатах.</p>
        {note && (
          <p role="status" className="on">
            {note}
          </p>
        )}
        {packs.map((p) => (
          <button className="card" key={p.id} onClick={() => edit(p)}>
            <PackagePlus />
            <div>
              <b>{p.name}</b>
              <p>
                Версия {p.version} · Предметов {p.items.length} · Монстров{" "}
                {p.monsters?.length ?? 0}
              </p>
            </div>
          </button>
        ))}
        <button
          className="primary"
          onClick={() =>
            edit({ id: "", version: 0, name: "", items: [entry()] })
          }
        >
          <Plus />
          Новый набор
        </button>
      </section>
    );
  const monsters = draft.monsters ?? [];
  const monster = monsters[-index - 1];
  const item = draft.items[index];
  const list = [
    ...draft.items.map((v, i) => ({
      ...v,
      name: v.name || "Предмет " + (i + 1),
      index: i,
    })),
    ...monsters.map((v, i) => ({
      name: v.name || "Монстр " + (i + 1),
      kind: "monster" as const,
      id: v.id,
      index: -i - 1,
    })),
  ];
  const selected = list.find((v) => v.index === index);
  const fixedType =
    !!selected &&
    packs.some(
      (p) =>
        p.id === draft.id &&
        [...p.items, ...(p.monsters ?? [])].some((x) => x.id === selected.id),
    );
  const found = list.filter((i) => matches(i, query));
  const dropMonster = () => {
    const left = monsters.filter((m) => m !== monster);
    set({ ...draft, monsters: left });
    focus(draft.items.length ? 0 : -1);
    search("");
  };
  const add = () => {
    search("");
    if (draft.items.length < 50) {
      focus(draft.items.length);
      set({ ...draft, items: [...draft.items, entry()] });
    } else {
      focus(-monsters.length - 1);
      set({ ...draft, monsters: [...monsters, createMonster()] });
    }
  };
  const typeChange = (kind: string) => {
    if (fixedType) return;
    const v = item ?? monster;
    if (!v) return;
    const saved = alternate.current.get(v.id);
    if (kind === "monster" || monster) alternate.current.set(v.id, v);
    const shared = { name: v.name, id: v.id, icon: v.icon };
    if (kind === "monster") {
      focus(-monsters.length - 1);
      set({
        ...draft,
        items: draft.items.filter((i) => i !== item),
        monsters: [
          ...monsters,
          {
            ...(saved && "attacks" in saved ? saved : createMonster()),
            ...shared,
          },
        ],
      });
    } else if (monster) {
      focus(draft.items.length);
      set({
        ...draft,
        monsters: monsters.filter((m) => m !== monster),
        items: [
          ...draft.items,
          patchItem(
            {
              ...entry(),
              ...(saved && "kind" in saved ? saved : {}),
              ...shared,
            },
            { kind: kind as Item["kind"] },
          ),
        ],
      });
    } else
      change({
        kind: kind as Item["kind"],
        damage: item.damage ?? "1к6",
        stat: item.stat ?? "str",
        ac: item.ac ?? 11,
        dex: item.dex ?? "full",
      });
    search("");
  };
  const change = (patch: Partial<Item>) =>
    set({
      ...draft,
      items: draft.items.map((v, i) => (i === index ? patchItem(v, patch) : v)),
    });
  return (
    <section className="workshop">
      <button onClick={() => set(undefined)}>
        <ArrowLeft />К наборам
      </button>
      <h2>{draft.id ? "Редактирование набора" : "Новый набор"}</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            draft.monsters?.some(
              (m) =>
                !m.name.trim() ||
                m.attacks.some((a) => !a.name.trim() || !dice(a.formula)),
            )
          ) {
            focus(
              -1 -
                monsters.findIndex(
                  (m) =>
                    !m.name.trim() ||
                    m.attacks.some((a) => !a.name.trim() || !dice(a.formula)),
                ),
            );
            fail("Проверьте имена и атаки монстров");
            return;
          }
          const invalid = draft.items.findIndex((i) => !i.name.trim());
          if (invalid >= 0) {
            focus(invalid);
            fail("Заполните название каждого предмета");
            return;
          }
          const bad = draft.items.findIndex(
            (i) => i.kind === "weapon" && !dice(i.damage),
          );
          if (bad >= 0) {
            focus(bad);
            fail("Проверьте формулу урона");
            return;
          }
          wait(true);
          fail("");
          try {
            const result = await api<{ sets: Pack[] }>("sets", {
              ...draft,
              id: draft.id || undefined,
            });
            update(result.sets);
            set(undefined);
            show("Набор сохранён · версия " + (draft.version + 1));
          } catch (err) {
            fail((err as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        <fieldset disabled={busy}>
          <label>
            Название набора
            <input
              name="packName"
              required
              value={draft.name}
              maxLength={70}
              onChange={(e) => set({ ...draft, name: e.target.value })}
            />
          </label>
          <div className="packBrowser">
            <ItemSearch
              label={"Состав набора · " + list.length}
              query={query}
              search={search}
              items={found}
              pick={(id) => {
                const target = list.find((i) => i.id === id);
                if (target) focus(target.index);
              }}
            />
            <select
              aria-label="Состав набора"
              value={selected?.id ?? ""}
              onChange={(e) => {
                const target = list.find((i) => i.id === e.target.value);
                if (target) {
                  focus(target.index);
                  search("");
                }
              }}
            >
              {!selected && <option value="">Пустой набор</option>}
              {selected && !found.includes(selected) && (
                <option value={selected.id}>{selected.name} · выбрано</option>
              )}
              <Options items={found} />
            </select>

            <button type="button" disabled={list.length >= 100} onClick={add}>
              <Plus />
              Добавить предмет или монстра
            </button>
          </div>
          {selected && (
            <label>
              Тип
              <select
                name="kind"
                disabled={fixedType}
                title={
                  fixedType
                    ? "Тип сохранённого элемента изменить нельзя"
                    : undefined
                }
                value={selected.kind}
                onChange={(e) => typeChange(e.target.value)}
              >
                {Object.entries(kinds)
                  .filter(([k]) => k !== "potion")
                  .map(([k, name]) => (
                    <option
                      key={k}
                      value={k}
                      disabled={!!monster && draft.items.length >= 50}
                    >
                      {name}
                    </option>
                  ))}
                <option
                  value="monster"
                  disabled={!!item && monsters.length >= 50}
                >
                  Монстр
                </option>
              </select>
            </label>
          )}
          {item && (
            <>
              <label>
                Название предмета
                <input
                  name="itemName"
                  value={item.name}
                  maxLength={70}
                  required
                  onChange={(e) => change({ name: e.target.value })}
                />
              </label>
              {item.kind === "armor" && (
                <label className="pack-check">
                  <input
                    type="checkbox"
                    checked={!!item.shield}
                    onChange={(e) =>
                      change({
                        shield: e.target.checked,
                        ac: e.target.checked ? 2 : 11,
                      })
                    }
                  />
                  Щит
                </label>
              )}
              {canForge && (item.kind === "weapon" || item.kind === "armor") ? (
                <ForgeEditor
                  key={"forge-" + item.id}
                  item={item}
                  change={change}
                />
              ) : (
                <>
                  <RarityPicker item={item} change={change} />
                  {!canForge &&
                    (item.kind === "weapon" || item.kind === "armor") && (
                      <p>Создайте комнату, чтобы открыть Кузницу мастера.</p>
                    )}
                </>
              )}
              <ArtPicker key={item.id} item={item} change={change} />
              {item.kind === "weapon" && (
                <>
                  <div className="pair">
                    <label>
                      Урон
                      <input
                        name="damage"
                        required
                        value={item.damage ?? "1к6"}
                        onChange={(e) =>
                          change({
                            damage: e.target.value.replace(/[kdд]/gi, "к"),
                          })
                        }
                      />
                    </label>
                    <label>
                      Характеристика
                      <select
                        value={item.stat ?? "str"}
                        onChange={(e) =>
                          change({ stat: e.target.value as Item["stat"] })
                        }
                      >
                        <option value="str">Сила</option>
                        <option value="dex">Ловкость</option>
                        <option value="best">Лучший модификатор</option>
                      </select>
                    </label>
                  </div>
                  <p>
                    {dice(item.damage)?.formula ?? "Пример — 2к6+1к4+4"} ·
                    постоянный бонус применяется один раз
                  </p>
                  <label className="pack-check">
                    <input
                      type="checkbox"
                      checked={item.addStat !== false}
                      onChange={(e) => change({ addStat: e.target.checked })}
                    />
                    Добавить модификатор характеристики к урону
                  </label>
                  <label className="pack-check">
                    <input
                      type="checkbox"
                      checked={!!item.twoHanded}
                      onChange={(e) => change({ twoHanded: e.target.checked })}
                    />
                    Двуручное оружие
                  </label>
                </>
              )}
              {item.kind === "armor" && (
                <>
                  <div className="pair">
                    <label>
                      {item.shield ? "Бонус КД" : "Класс доспеха"}
                      <input
                        name="ac"
                        type="number"
                        min={1}
                        max={30}
                        required
                        value={item.ac ?? 11}
                        onChange={(e) => change({ ac: Number(e.target.value) })}
                      />
                    </label>
                    {!item.shield && (
                      <label>
                        Ловкость
                        <select
                          value={item.dex ?? "full"}
                          onChange={(e) =>
                            change({ dex: e.target.value as Item["dex"] })
                          }
                        >
                          <option value="full">Полностью</option>
                          <option value="limited">До +2</option>
                          <option value="none">Не добавлять</option>
                        </select>
                      </label>
                    )}
                  </div>
                </>
              )}
              {item.kind === "weapon" && (
                <>
                  <label>
                    Владение оружием
                    <select
                      value={item.training ?? "martial"}
                      onChange={(e) =>
                        change({ training: e.target.value as Item["training"] })
                      }
                    >
                      <option value="simple">Простое</option>
                      <option value="martial">Воинское</option>
                      <option value="free">Без требований</option>
                    </select>
                  </label>
                  <label className="pack-check">
                    <input
                      type="checkbox"
                      checked={!!item.heavy}
                      onChange={(e) => change({ heavy: e.target.checked })}
                    />
                    Тяжёлое · помеха для Маленьких существ
                  </label>
                </>
              )}
              {item.kind === "armor" && (
                <>
                  <label>
                    Сила для полной скорости
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={item.minStrength ?? 0}
                      onChange={(e) =>
                        change({ minStrength: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label className="pack-check">
                    <input
                      type="checkbox"
                      checked={!!item.noisy}
                      onChange={(e) => change({ noisy: e.target.checked })}
                    />
                    Помеха на Скрытность
                  </label>
                  <label className="pack-check">
                    <input
                      type="checkbox"
                      checked={item.training === "free"}
                      onChange={(e) =>
                        change({
                          training: e.target.checked ? "free" : undefined,
                        })
                      }
                    />
                    Не требует владения
                  </label>
                  <p>
                    Тип владения определяется щитом или учётом Ловкости. Полная
                    — лёгкая броня, до +2 — средняя, без Ловкости — тяжёлая.
                  </p>
                </>
              )}
              {item.kind === "supply" && (
                <label className="pack-check">
                  <input
                    type="checkbox"
                    checked={!!item.usable}
                    onChange={(e) => change({ usable: e.target.checked })}
                  />
                  Можно использовать из рюкзака
                </label>
              )}
              <label>
                Описание
                <input
                  maxLength={300}
                  value={item.description}
                  onChange={(e) => change({ description: e.target.value })}
                />
              </label>
              {draft.items.length > 0 && (
                <button
                  type="button"
                  className="danger"
                  onClick={() => {
                    set({
                      ...draft,
                      items: draft.items.filter((_, i) => i !== index),
                    });
                    focus(draft.items.length > 1 ? 0 : -1);
                    search("");
                  }}
                >
                  <Trash2 />
                  Удалить предмет
                </button>
              )}
            </>
          )}
          {monster && (
            <MonsterEditor
              m={monster}
              remove={dropMonster}
              patch={(patch) =>
                set({
                  ...draft,
                  monsters: monsters.map((m) =>
                    m === monster ? { ...m, ...patch } : m,
                  ),
                })
              }
            />
          )}
          {error && <p role="alert">{error}</p>}
          {draft.id && <p>Изменения появятся во всех подключённых комнатах.</p>}
          <button className="primary">
            <Save />
            Сохранить набор
          </button>
        </fieldset>
      </form>
    </section>
  );
}
