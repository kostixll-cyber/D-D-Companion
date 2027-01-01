import { useLayoutEffect, useRef } from "react";
import { Check, Shield } from "lucide-react";
import { base, startingGear, type Item, type Bag } from "./equipment";
import { Icon } from "./ItemArt";
import { paintMannequin } from "./mannequin";
import {
  classes,
  races,
  defaultPhysique,
  type Choices,
  type Physique,
} from "./rules";
import "./gearPreview.css";

type Gear = Pick<Bag, "items" | "equipped">;
type Props = Pick<Choices, "race" | "physique"> & {
  gear: Gear;
  catalog: Item[];
};

const sexes = { male: "Мужской", female: "Женский" };

export function FantasyButton({
  active,
  disabled,
  toggle,
}: {
  active: boolean;
  disabled?: boolean;
  toggle: () => void;
}) {
  return (
    <button
      type="button"
      className="fitFantasy"
      aria-pressed={active}
      aria-label="Грязные фантазии"
      disabled={disabled}
      onClick={toggle}
      title="Меняет внешний вид героя и его пиксельный портрет"
    >
      Грязные фантазии <small>18+</small>
      <span aria-hidden="true" />
    </button>
  );
}

export function PhysiqueControls({
  value = defaultPhysique,
  change,
  sexOnly = false,
  character = false,
}: {
  value?: Physique;
  change: (value: Physique) => void;
  sexOnly?: boolean;
  character?: boolean;
}) {
  return (
    <div className="fitOptions">
      <div className="fitHeading">
        {sexOnly ? "Пол персонажа" : "Комплекция"}
        {!sexOnly && (
          <span>{character ? "Взрослый герой" : "Взрослый манекен"} · 18+</span>
        )}
      </div>
      <div className="fitButtons" role="group" aria-label="Пол персонажа">
        {(["male", "female"] as const).map((sex) => (
          <button
            type="button"
            key={sex}
            aria-pressed={value.sex === sex}
            onClick={() => change({ ...value, sex })}
          >
            {sexes[sex]}
          </button>
        ))}
      </div>
    </div>
  );
}

export function GearFigure({ race, gear, catalog, physique }: Props) {
  const model = useRef<HTMLCanvasElement>(null);
  const worn = catalog.filter((i) => gear.equipped.includes(i.id));
  const carried = Object.keys(gear.items).filter((k) => gear.items[k] > 0);
  useLayoutEffect(() => {
    paintMannequin(
      model.current!.getContext("2d")!,
      race,
      worn,
      carried,
      physique,
    );
  }, [race, worn, carried, physique]);
  return (
    <div className="gearFigure">
      <canvas
        ref={model}
        width={288}
        height={336}
        role="img"
        aria-label={
          races[race].name +
          (physique
            ? " · " +
              sexes[physique.sex] +
              " манекен" +
              (physique.fantasy ? " с усиленными пропорциями" : "")
            : "") +
          " · На манекене — " +
          (worn.map((i) => i.name).join(", ") || "без экипировки")
        }
      />
    </div>
  );
}

export function GearPreview(props: Props & { ac?: number }) {
  const { gear, catalog, ac } = props;
  const entries = Object.keys(gear.items)
    .filter((id) => gear.items[id] > 0)
    .map((id) => catalog.find((i) => i.id === id))
    .filter((i): i is Item => !!i)
    .sort(
      (a, b) =>
        Number(gear.equipped.includes(b.id)) -
        Number(gear.equipped.includes(a.id)),
    );
  return (
    <div className="gearPreview">
      <div className="gearContents">
        {entries.length === 0 && <small>Рюкзак пуст</small>}
        {entries.map((item) => (
          <div className="gearEntry" key={item.id}>
            <Icon item={item} />
            <span>
              {item.name}
              {gear.items[item.id] > 1 && <b> ×{gear.items[item.id]}</b>}
            </span>
          </div>
        ))}
      </div>
      <div className="gearStand" aria-live="polite">
        <GearFigure {...props} />
        {ac !== undefined && (
          <div className="gearAC">
            <Shield size={15} /> КД {ac}
          </div>
        )}
      </div>
    </div>
  );
}

export function KitChoice({
  race,
  physique,
  classId,
  kit,
  choose,
  ac,
}: Pick<Choices, "race" | "classId" | "kit" | "physique"> & {
  choose?: (index: number) => void;
  ac?: number;
}) {
  const kits = classes[classId].kits;
  return (
    <div className="kitChoice">
      {choose && (
        <div className="kits" role="group" aria-label="Стартовый комплект">
          {kits.map((_, i) => (
            <button
              type="button"
              aria-pressed={i === kit}
              key={i}
              onClick={() => choose(i)}
            >
              {i === kit && <Check size={16} />}Комплект {i + 1}
            </button>
          ))}
        </div>
      )}
      <GearPreview
        race={race}
        physique={physique}
        gear={startingGear(kits[kit])}
        catalog={base}
        ac={ac}
      />
    </div>
  );
}
