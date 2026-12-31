import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Anvil,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Dices,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import type { Item } from "./equipment";
import {
  bladeEdges,
  fittings,
  fitGrade,
  canUse,
  canEtch,
  wearGuide,
  type BladeEdge,
  compatible,
  conditions,
  families,
  family,
  forgeFor,
  materials,
  models,
  motifs,
  preset,
  themes,
  type Forge,
} from "./forge";
import { drawIcon } from "./forgeArt";
import { paintMannequin } from "./mannequin";
import { animateArtifacts } from "./itemMagic";
import { rarity, rarities, rarityGem, isRarity, type Rarity } from "./rarity";
import { defaultPhysique, races, type Choices } from "./rules";
import "./forgeEditor.css";

type Props = { item: Item; change: (patch: Partial<Item>) => void };

export function RarityPicker({ item, change }: Props) {
  return (
    <label>
      Редкость предмета
      <select
        name="rarity"
        value={rarity(item)}
        onChange={({ target: { value } }) => {
          if (isRarity(value)) change({ rarity: value });
        }}
      >
        {Object.entries(rarities).map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function IconPreview({
  item,
  size = 96,
}: {
  item: Item;
  size?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    drawIcon(ctx, item, size);
    ctx.restore();
    if (size >= 192)
      return animateArtifacts(
        ctx.canvas,
        [{ item, x: 32, y: 30 }],
        64,
        64,
        1.3,
      );
  }, [
    item.id,
    item.kind,
    item.shield,
    rarity(item),
    JSON.stringify(item.forge),
    size,
  ]);
  return <canvas ref={ref} width={size} height={size} aria-hidden="true" />;
}

function Fitting({ item }: { item: Item }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [race, choose] = useState<Choices["race"]>("human");
  const [physique, fit] = useState(defaultPhysique);
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    const mounts = paintMannequin(ctx, race, [item], [], physique);
    return animateArtifacts(ctx.canvas, mounts, 96, 112, 0.82);
  }, [
    item.id,
    item.kind,
    item.shield,
    rarity(item),
    JSON.stringify(item.forge),
    race,
    physique,
  ]);
  return (
    <div className="forgeStage">
      <div
        role="img"
        aria-label={"Крупный план · " + models[item.forge!.model]}
      >
        <IconPreview item={item} size={256} />
      </div>
      <canvas
        ref={ref}
        width={288}
        height={336}
        role="img"
        aria-label={"Примерка · " + races[race].name}
      />
      <div className="forgeCaption">{models[item.forge!.model]}</div>
      <div className="forgeRace">
        <span aria-hidden="true">
          {races[race].name} · {physique.sex === "male" ? "М" : "Ж"}{" "}
          <ChevronDown />
        </span>
        <select
          aria-label="Манекен для примерки"
          value={race + "-" + physique.sex}
          onChange={(e) => {
            const [race, sex] = e.target.value.split("-");
            choose(race as Choices["race"]);
            fit({ ...physique, sex: sex as typeof physique.sex });
          }}
        >
          {Object.entries(races).map(([id, r]) => (
            <optgroup key={id} label={r.name}>
              <option value={id + "-male"}>{r.name} · М</option>
              <option value={id + "-female"}>{r.name} · Ж</option>
            </optgroup>
          ))}
        </select>
      </div>
    </div>
  );
}

const controls = [
  "length",
  "width",
  "curve",
  "guard",
  "grip",
  "pommel",
] as const;
function partNames(model: string) {
  switch (family(model)) {
    case "light":
    case "medium":
    case "heavy":
      return ["Длина", "Ширина", "Крой", "Наплечники", "Пояс", "Эмблема"];
    case "bow":
    case "crossbow":
      return [
        "Размах",
        "Ширина плеч",
        "Изгиб",
        "Наконечники",
        "Обмотка",
        "Накладки",
      ];
    case "blade":
      return [
        "Длина клинка",
        "Ширина клинка",
        "Изгиб",
        "Гарда",
        "Обмотка",
        "Навершие",
      ];
    case "shield":
      return ["Высота", "Ширина", "Заострение", "Кант", "Узор", "Бляха"];
    default:
      if (model === "grimoire")
        return ["Высота", "Ширина", "Скос", "Застёжка", "Огранка", "Эмблема"];
      if (model === "orb")
        return ["Высота", "Ширина", "Грани", "Оправа", "Огранка", "Застёжка"];
      return [
        "Длина",
        "Ширина",
        model === "whip" || model === "sling" ? "Изгиб" : "Заострение",
        "Оправа",
        "Обмотка",
        "Навершие",
      ];
  }
}

function FineTune({
  item,
  forge,
  update,
}: {
  item: Item;
  forge: Forge;
  update: (patch: Partial<Forge>) => void;
}) {
  const names = partNames(forge.model);
  const rank = rarity(item);
  const limits = fittings[rank];
  const [open, expand] = useState(false);
  const [showWear, show] = useState(false);
  const guards = Array.from(
    { length: limits.max - limits.min + 1 },
    (_, i) => limits.min + i,
  );
  return (
    <details
      className="forgeDetails"
      onToggle={(e) => expand(e.currentTarget.open)}
    >
      <summary>
        <SlidersHorizontal />
        Точная настройка
        <ChevronDown />
      </summary>
      {!forge.theme && (
        <small>
          Прежний образ сохранён. При правке применятся ограничения выбранной
          редкости.
        </small>
      )}
      <div className="forgeParts">
        <strong>{names[3]}</strong>
        <div
          className="forgeSamples"
          style={{
            gridTemplateColumns: "repeat(" + guards.length + ", minmax(0,1fr))",
          }}
        >
          {open &&
            guards.map((guard) => (
              <button
                type="button"
                key={guard}
                aria-label={names[3] + " " + (guard + 1)}
                aria-pressed={forge.guard === guard}
                onClick={() => update({ guard })}
              >
                <span className={"partZoom " + family(forge.model)}>
                  <IconPreview
                    item={{ ...item, forge: { ...forge, guard } }}
                    size={128}
                  />
                </span>
                {family(forge.model) === "blade"
                  ? ["Прямая", "Отвод", "Крюк", "Дуга", "Крылья", "Размах"][
                      guard
                    ]
                  : "№ " + (guard + 1)}
              </button>
            ))}
        </div>
      </div>
      <div className="forgeFields">
        <label>
          Материал
          <select
            name="forgeMaterial"
            value={forge.material}
            onChange={(e) =>
              update({ material: e.target.value as Forge["material"] })
            }
          >
            {Object.entries(materials)
              .filter(
                ([id]) =>
                  canUse(rank, id as Forge["material"]) ||
                  id === forge.material,
              )
              .map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Орнамент
          <select
            name="forgeMotif"
            value={forge.motif}
            onChange={(e) =>
              update({
                motif: e.target.value as Forge["motif"],
                ...(e.target.value === "runes"
                  ? { runes: forge.runes || 1 }
                  : e.target.value === "none"
                    ? { runes: 0 }
                    : {}),
              })
            }
          >
            {Object.entries(motifs)
              .filter(
                ([id]) =>
                  canEtch(rank, id as Forge["motif"]) || id === forge.motif,
              )
              .map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Состояние
          <select
            name="forgeCondition"
            value={forge.condition}
            onChange={(e) => update({ condition: Number(e.target.value) })}
          >
            {conditions.map((name, i) => (
              <option key={i} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Цвет отделки
          <input
            type="color"
            name="forgeColor"
            value={forge.color}
            onChange={(e) => update({ color: e.target.value })}
          />
        </label>
        {family(forge.model) === "blade" && (
          <label>
            Кромка клинка
            <select
              name="forgeEdge"
              value={forge.edge ?? "smooth"}
              onChange={(e) => update({ edge: e.target.value as BladeEdge })}
            >
              {Object.entries(bladeEdges).map(([v, name]) => (
                <option key={v} value={v}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        {limits.runes > 0 && (
          <label>
            <span>
              Число рун{" "}
              <b>
                {forge.runes ?? (forge.motif === "runes" ? 2 : 0)} /{" "}
                {limits.runes}
              </b>
            </span>
            <input
              type="range"
              min={0}
              max={limits.runes}
              name="forgeRunes"
              aria-label="Число рун"
              value={forge.runes ?? (forge.motif === "runes" ? 2 : 0)}
              onChange={(e) =>
                update({
                  runes: Number(e.target.value),
                  ...(forge.motif === "none" && Number(e.target.value) > 0
                    ? { motif: "runes" }
                    : {}),
                })
              }
            />
          </label>
        )}
        {controls.map((key, i) =>
          key === "guard" ? null : (
            <label key={key}>
              <span>
                {names[i]} <b>{forge[key]}</b>
              </span>
              <input
                type="range"
                aria-label={names[i]}
                name={"forge-" + key}
                min={key === "length" || key === "width" ? 1 : 0}
                max={key === "curve" ? 4 : 5}
                value={forge[key]}
                onChange={(e) => update({ [key]: Number(e.target.value) })}
              />
            </label>
          ),
        )}
      </div>
      <button
        className="forgeWearToggle"
        type="button"
        aria-expanded={showWear}
        onClick={() => show(!showWear)}
      >
        Сравнить износ <ChevronDown />
      </button>
      {open && showWear && (
        <div className="forgeSamples wearSamples">
          {conditions.map((name, condition) => (
            <button
              type="button"
              key={name}
              aria-pressed={forge.condition === condition}
              onClick={() => update({ condition })}
            >
              <IconPreview
                item={{ ...item, forge: { ...forge, condition } }}
                size={96}
              />
              {name}
            </button>
          ))}
        </div>
      )}
      <small>{wearGuide[forge.condition]}. Износ не меняет редкость.</small>
      {!limits.runes && (
        <small className="forgeLimit">
          Руны доступны с уровня «Очень редкий».
        </small>
      )}
      {limits.glow ? (
        <label className="forgeGlow">
          <Sparkles />
          Свечение
          <input
            type="checkbox"
            checked={forge.glow}
            onChange={(e) => update({ glow: e.target.checked })}
          />
        </label>
      ) : (
        <small className="forgeLimit">
          Свечение доступно с уровня «Легендарный».
        </small>
      )}
    </details>
  );
}

export function ForgeEditor({ item, change: save }: Props) {
  const change = (patch: Partial<Item>) =>
    save(patch.forge ? { rarity: rarity(item), ...patch } : patch);
  const gallery = useRef<HTMLDivElement>(null);
  const forge = forgeFor(item);
  const { model, seed, condition, shape } = forge;
  const [compare, setCompare] = useState(false);
  const grade = rarity(item);
  const categories = useMemo(
    () =>
      Object.entries(families)
        .map(([id, label]) => ({
          id,
          label,
          options: Object.entries(models).filter(
            ([m]) => family(m) === id && compatible(item, m),
          ),
        }))
        .filter((c) => c.options.length),
    [item.kind, item.shield],
  );
  const variants = useMemo(
    () =>
      Object.entries(themes).map(([id, name]) => ({
        id,
        name,
        item: {
          ...item,
          forge: { ...preset(model, grade, seed, id, shape), condition },
        },
      })),
    [model, grade, seed, condition, shape, item.id, item.kind, item.shield],
  );
  const selected = variants.find(
    (v) =>
      forge.edge === v.item.forge.edge &&
      (Object.keys(forge) as (keyof Forge)[]).every(
        (k) => v.item.forge[k] === forge[k],
      ),
  );
  useLayoutEffect(() => {
    const strip = gallery.current!;
    const active = strip.querySelector<HTMLButtonElement>(
      '[aria-pressed="true"]',
    );
    if (!active) return;
    const { left, right } = strip.getBoundingClientRect();
    const card = active.getBoundingClientRect();
    if (card.left < left || card.right > right) {
      strip.scrollBy({ left: card.left - left });
    }
  }, [selected?.id, forge.theme]);
  const version = (rank: Rarity) => ({
    ...preset(model, rank, seed, forge.theme ?? selected?.id, shape),
    condition,
  });
  const update = (patch: Partial<Forge>) =>
    change({ forge: fitGrade({ ...forge, ...patch }, grade) });
  const chooseModel = (next: string) => {
    if (selected)
      change({
        forge: { ...preset(next, grade, seed, selected.id, shape), condition },
      });
    else
      update({
        model: next,
        edge: family(next) === "blade" ? forge.edge : undefined,
      });
  };
  const category = family(model);
  const scroll = (direction: number) => {
    const el = gallery.current!;
    el.scrollBy({ left: direction * el.clientWidth * 0.85 });
  };
  return (
    <div className="forgeEditor" role="group" aria-label="Кузница">
      <div className="forgeHeading">
        <Anvil />
        Кузница
        <button
          type="button"
          disabled={!item.forge}
          onClick={() => change({ forge: undefined })}
        >
          <RotateCcw />
          Сбросить
        </button>
      </div>
      <div className="forgeLayout">
        <Fitting item={{ ...item, forge }} />
        <div className="forgeWorkbench">
          <div className="forgeFields">
            <label className="forgeCategory">
              Категория
              <select
                name="forgeCategory"
                value={category}
                onChange={(e) => {
                  const id = categories.find((c) => c.id === e.target.value)
                    ?.options[0][0];
                  if (id) chooseModel(id);
                }}
              >
                {categories.map(({ id: k, label: name }) => (
                  <option key={k} value={k}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Модель
              <select
                name="forgeModel"
                value={model}
                onChange={(e) => chooseModel(e.target.value)}
              >
                {categories.map(({ id, label, options }) => (
                  <optgroup key={id} label={label}>
                    {options.map(([m, name]) => (
                      <option key={m} value={m}>
                        {name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <RarityPicker
              item={item}
              change={(patch) => {
                const next = patch.rarity;
                if (!next) return;
                if (!item.forge || selected)
                  change({ rarity: next, forge: version(next) });
                else {
                  const defaults = version(next);
                  change({
                    rarity: next,
                    forge: fitGrade(
                      {
                        ...forge,
                        edge: defaults.edge ?? forge.edge,
                        guard: defaults.guard,
                        runes: defaults.runes,
                        glow: defaults.glow,
                        motif: defaults.motif,
                      },
                      next,
                    ),
                  });
                }
              }}
            />
          </div>
          {item.kind === "weapon" && (
            <label className="forgeGlow forgeShape">
              Фаллическая форма
              <input
                type="checkbox"
                name="forgeShape"
                checked={shape === "phallic"}
                onChange={(e) =>
                  update({ shape: e.target.checked ? "phallic" : undefined })
                }
              />
            </label>
          )}
          <small className="forgeInlay">
            <i aria-hidden style={{ backgroundColor: rarityGem[grade] }} />
            {fittings[grade].detail} ·{" "}
            {themes[forge.theme ?? selected?.id ?? "classic"]}
          </small>
          <details
            className="gradeCompare"
            onToggle={(e) => setCompare(e.currentTarget.open)}
          >
            <summary>
              <Sparkles /> Сравнить редкости <ChevronDown />
            </summary>
            {compare && (
              <>
                <small>
                  {selected
                    ? "Выберите отделку для этого предмета."
                    : "Карточка заново применит стиль. Состояние сохранится."}
                </small>
                <div className="gradeChoices">
                  {(Object.keys(rarities) as Rarity[]).map((rank) => {
                    const next = version(rank);
                    return (
                      <button
                        key={rank}
                        type="button"
                        aria-pressed={!!selected && rank === grade}
                        onClick={() => change({ rarity: rank, forge: next })}
                      >
                        <IconPreview
                          item={{ ...item, rarity: rank, forge: next }}
                          size={96}
                        />
                        <span style={{ color: rarityGem[rank] }} aria-hidden>
                          ◆
                        </span>
                        {rarities[rank]}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </details>
          <div className="forgeBar">
            <span>Стили</span>
            <button
              type="button"
              className="forgeRoll"
              onClick={() =>
                change({
                  forge: {
                    ...preset(
                      model,
                      grade,
                      (seed + 1 + Math.floor(Math.random() * 65535)) % 65536,
                      forge.theme ?? selected?.id,
                      shape,
                    ),
                    condition,
                  },
                })
              }
            >
              <Dices />
              Новые варианты
            </button>
            <button
              type="button"
              aria-label="Предыдущие стили"
              onClick={() => scroll(-1)}
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              aria-label="Следующие стили"
              onClick={() => scroll(1)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="forgeGallery" ref={gallery}>
            {variants.map((v) => (
              <button
                type="button"
                key={v.id}
                aria-pressed={
                  forge.theme ? forge.theme === v.id : selected === v
                }
                onClick={() => change({ forge: v.item.forge })}
              >
                <IconPreview item={v.item} />
                {v.name}
              </button>
            ))}
          </div>
          <FineTune item={item} forge={forge} update={update} />
          <small>
            Меняется только внешний вид.{" "}
            {item.icon && "Своя иконка сохранится."}
          </small>
        </div>
      </div>
    </div>
  );
}
