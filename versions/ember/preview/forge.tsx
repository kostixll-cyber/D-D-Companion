import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Check,
  Dices,
  Download,
  Grid2X2,
  ArrowLeft,
  RotateCcw,
  Swords,
  UserRound,
  ChevronDown,
} from "lucide-react";
import { ForgeEditor } from "../src/ForgeEditor";
import { RaceIcon } from "../src/RaceIcon";
import { base, startingGear, type Item } from "../src/equipment";
import {
  defaults,
  ancestry,
  jobs,
  outfit,
  paths,
  settings,
  shuffled,
  type Look,
} from "../src/portraitStyle";
import { classes } from "../src/rules";
import { liveHero } from "../src/liveHero";
import { renderAvatar } from "../src/mannequin";
import { Atlas, Sample } from "./Atlas";
import { preset } from "../src/forge";
import { rarity, rarities } from "../src/rarity";
import "../src/fonts.css";
import "./preview.css";

const get = (id: string) => base.find((i) => i.id === id)!;
const categories = ["Оружие", "Доспехи", "Щиты", "Припасы"];
const group = (i: Item) =>
  i.kind === "weapon" ? 0 : i.shield ? 2 : i.kind === "armor" ? 1 : 3;
const jobNames = jobs.map((id) => classes[id].name);

type Hero = {
  look: Look;
  items: Item[];
  armored: boolean;
  shield: boolean;
};

const examples = [
  {
    name: "Волшебник",
    look: {
      ...defaults({ race: "human", classId: "wizard" }),
      head: 4,
      cloak: 4,
      sky: 3,
      style: 0,
      weapon: 0,
      locks: 0,
    },
    items: [get("staff"), get("plate"), get("shield"), get("arcane")],
    armored: false,
    shield: false,
  },
  {
    name: "Рыцарь",
    look: {
      ...defaults({ race: "human", classId: "fighter" }),
      head: 3,
      cloak: 1,
      sky: 0,
    },
    items: [
      get("longsword"),
      {
        ...get("plate"),
        rarity: "common" as const,
        forge: { ...preset("plate", "common"), material: "steel" as const },
      },
      get("shield"),
      get("arcane"),
    ],
    armored: true,
    shield: false,
  },
  {
    name: "Лучница",
    look: {
      ...defaults({ race: "elf", classId: "rogue" }),
      head: 0,
      cloak: 2,
      hair: 10,
      locks: 2,
      style: 2,
      sex: 1,
      build: 0,
      sky: 2,
    },
    items: [
      {
        ...get("longbow"),
        rarity: "veryRare" as const,
        forge: preset("longbow", "veryRare", 0, "elf"),
      },
      get("leather"),
      get("shield"),
      get("arcane"),
    ],
    armored: true,
    shield: false,
  },
];

function wornBy({ look, items, armored, shield }: Hero) {
  return items.filter((_, n) =>
    n === 0
      ? look.weapon
      : n === 1
        ? armored
        : n === 2 && shield && !(look.weapon && items[0].twoHanded),
  );
}

function Emblem() {
  return (
    <svg
      className="emblem"
      aria-hidden="true"
      viewBox="0 0 20 24"
      shapeRendering="crispEdges"
    >
      <path
        fill="#cb5828"
        d="M3 19h-1v-8h2v3h1v-3h2V8h2V5h2V1h1v3h2v5h1v3h2v-2h1v9h-2v2h-3v1H7v-1H4v-2z"
      />
      <path
        fill="#ffad44"
        d="M5 19v-5h2v-3h2V8h2V5h1v7h2v3h2v4h-2v2H7v-2zM4 5h2v3H4zM16 3h1v2h-1z"
      />
      <path fill="#fff1ba" d="M8 21v-5h2v-3h1v4h2v4h-2v2H9v-2z" />
    </svg>
  );
}

function Miniature({ example }: { example: Hero }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const portrait = renderAvatar(
      { ...example.look, frame: 0 },
      112,
      wornBy(example),
    );
    ref.current!.getContext("2d")!.drawImage(portrait, 0, 0);
  }, [example]);
  return <canvas aria-hidden ref={ref} width={112} height={112} />;
}

function Stage({ hero }: { hero: Hero }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const portrait = useRef<HTMLCanvasElement>(null);
  const card = useRef<HTMLElement>(null);
  const { look } = hero;
  const worn = useMemo(() => wornBy(hero), [hero]);
  useLayoutEffect(() => {
    const c = portrait.current!;
    c.getContext("2d")!.drawImage(renderAvatar(look, c.width, worn), 0, 0);
    return liveHero(ref.current!, look, worn, undefined, false, true);
  }, [look, worn]);
  // The mobile stage keeps its original layout height. Only the picture shrinks
  // as its top edge scrolls offscreen, so controls never jump under a fingertip.
  useLayoutEffect(() => {
    const el = card.current!;
    const sync = () => {
      const offset = Math.min(0, el.getBoundingClientRect().top);
      el.style.setProperty("--offset", offset + "px");
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);
  const save = () => {
    const link = document.createElement("a");
    link.href = renderAvatar(look, 672, worn).toDataURL("image/png");
    link.download = "MyDungeon-Угли-портрет.png";
    link.click();
  };
  return (
    <section ref={card} className="heroCard">
      <div className="frame">
        <div className="dais">
          <canvas
            ref={ref}
            width={336}
            height={336}
            aria-label="Герой в выбранной экипировке"
          />
          <canvas
            className="portraitBadge"
            ref={portrait}
            width={168}
            height={168}
            aria-label="Портрет героя"
          />
        </div>
      </div>
      <div className="actions">
        <button
          className="save"
          onClick={save}
          aria-label="Скачать PNG"
          title="Скачать PNG · 672 × 672"
        >
          <Download />
          Скачать портрет · PNG
        </button>
      </div>
    </section>
  );
}

const palettes = [
  ["locks", "Волосы"],
  ["cloak", "Одежда"],
  ["skin", "Кожа"],
  ["eyes", "Глаза"],
] as const;
function Appearance({
  look,
  update,
  reset,
}: {
  look: Look;
  update: (patch: Partial<Look>) => void;
  reset: () => void;
}) {
  const field = (
    key: keyof Look,
    label: string,
    options: readonly string[],
  ) => (
    <label className="field">
      {label}
      <select
        aria-label={label}
        value={look[key]}
        onChange={(e) => {
          const n = Number(e.target.value);
          update(
            key === "job"
              ? outfit(n, 0)
              : key === "style"
                ? outfit(look.job, n)
                : { [key]: n },
          );
        }}
      >
        {options.map((name, i) => (
          <option value={i} key={i}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <section className="appearance">
      <div className="sectionTitle">
        <h2>Облик</h2>
        <button
          onClick={() =>
            update({ ...shuffled(look, true), weapon: look.weapon })
          }
        >
          <Dices />
          Случайный облик
        </button>
        <button
          title="Сбросить облик"
          aria-label="Сбросить облик"
          onClick={reset}
        >
          <RotateCcw />
        </button>
      </div>
      <div className="racePicker" role="group" aria-label="Раса">
        {ancestry.map((race, n) => (
          <button
            key={race}
            aria-label={settings.race[n]}
            aria-pressed={look.race === n}
            onClick={() => update({ race: n })}
          >
            <RaceIcon race={race} className="miniRace" />
            {settings.race[n]}
          </button>
        ))}
      </div>
      <div className="picker">
        {field("sex", "Пол", settings.sex)}
        {field("build", "Комплекция", settings.build)}
        {field("job", "Класс", jobNames)}
        {field("style", "Путь", paths[look.job])}
        {field("sky", "Фон", settings.sky)}
        {field("head", "Головной убор", settings.head)}
        {field("hair", "Причёска", settings.hair)}
        {field("face", "Форма лица", settings.face)}
        {field("beard", "Борода", settings.beard)}
        {field("mark", "Особая примета", settings.mark)}
        {field("mood", "Настроение", settings.mood)}
      </div>
      <div className="palettes">
        {palettes.map(([key, title]) => (
          <div key={key} role="group" aria-label={title} className="palette">
            <div>
              {title}
              <span> · {settings[key][look[key]][0]}</span>
            </div>
            <div className="chips">
              {settings[key].map(([name, ...colors], i) => (
                <button
                  key={i}
                  title={name}
                  aria-label={title + " · " + name}
                  aria-pressed={look[key] === i}
                  onClick={() => update({ [key]: i })}
                >
                  <span
                    style={{
                      background:
                        "linear-gradient(135deg,#" +
                        colors.at(-1) +
                        " 0 24%,#" +
                        colors.at(-2) +
                        " 24% 76%,#" +
                        colors[0] +
                        " 76%)",
                    }}
                  />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Gallery() {
  const [atlas, showAtlas] = useState(false);
  const [gear, showGear] = useState(false);
  const [current, choose] = useState(0);
  const [heroes, set] = useState<Hero[]>(examples);
  const [index, focus] = useState(0);
  const hero = heroes[current];
  const { look, items } = hero;
  const item = items[index];
  const active = wornBy(hero);
  const locked = !!(look.weapon && items[0].twoHanded);
  const patch = (p: Partial<Hero>) =>
    set(heroes.map((h, n) => (n === current ? { ...h, ...p } : h)));
  const update = (p: Partial<Look>) => patch({ look: { ...look, ...p } });
  const equip = (n: number, on: boolean): Partial<Hero> =>
    n === 0
      ? { look: { ...look, weapon: Number(on) } }
      : n === 1
        ? { armored: on }
        : n === 2
          ? { shield: on }
          : {};
  const tryOn = (next: Item) => {
    const slot = group(next);
    patch({
      items: items.map((it, n) => (n === slot ? next : it)),
      ...equip(slot, true),
    });
    focus(slot);
  };
  const kits = classes[jobs[look.job]].kits;
  const fitKit = (garb: number) => {
    const equipped = startingGear(kits[garb]).equipped.map(get);
    const slots = items.map(
      (it, n) => equipped.find((i) => group(i) === n) ?? it,
    );
    patch({
      items: slots,
      look: { ...look, garb, weapon: Number(equipped.includes(slots[0])) },
      armored: equipped.includes(slots[1]),
      shield: equipped.includes(slots[2]),
    });
    focus(0);
  };
  return (
    <>
      <header className="topline">
        <h1>
          <Emblem />
          MyDungeon <span>Угли</span>
        </h1>
        <button
          onClick={() => {
            showAtlas(!atlas);
            window.scrollTo(0, 0);
          }}
        >
          {atlas ? (
            <>
              <ArrowLeft />
              Назад
            </>
          ) : (
            <>
              <Grid2X2 />
              Витрина
            </>
          )}
        </button>
      </header>
      {atlas ? (
        <Atlas
          initial={item}
          apply={({ look: sample, worn }) => {
            patch({
              look: { ...look, cloak: sample.cloak, weapon: 1 },
              items: items.map(
                (it, n) => worn.find((piece) => group(piece) === n) ?? it,
              ),
              armored: true,
              shield: worn.some((piece) => piece.shield),
            });
            focus(1);
            showAtlas(false);
            showGear(true);
            window.scrollTo(0, 0);
          }}
          tryOn={(value) => {
            tryOn(value);
            showAtlas(false);
            showGear(true);
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <main>
          <div className="preview">
            <div className="examples" role="group" aria-label="Готовые образы">
              {examples.map((example, i) => (
                <button
                  key={i}
                  aria-pressed={current === i}
                  onClick={() => {
                    choose(i);
                    focus(0);
                  }}
                >
                  <Miniature example={example} />
                  {example.name}
                </button>
              ))}
            </div>
            <Stage hero={hero} />
          </div>
          <div className="controls">
            <div
              className="switch"
              role="group"
              aria-label="Раздел примерочной"
            >
              <button aria-pressed={!gear} onClick={() => showGear(false)}>
                <UserRound />
                Герой
              </button>
              <button aria-pressed={gear} onClick={() => showGear(true)}>
                <Swords />
                Экипировка
              </button>
            </div>
            {!gear ? (
              <Appearance
                look={look}
                update={update}
                reset={() =>
                  update({
                    ...examples[current].look,
                    fantasy: look.fantasy,
                    weapon: look.weapon,
                    garb: look.garb,
                  })
                }
              />
            ) : (
              <section className="bench">
                <div className="sectionTitle">
                  <h2>Снаряжение</h2>
                  <label className="applyKit">
                    Набор класса
                    <ChevronDown />
                    <select
                      aria-label="Набор класса"
                      value=""
                      onChange={(e) => fitKit(+e.target.value)}
                    >
                      <option disabled value="">
                        Надеть набор · {jobNames[look.job]}
                      </option>
                      {kits.map((names, i) => (
                        <option key={i} value={i}>
                          {settings.garb[i]} · {names.slice(0, 3).join(", ")}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="fantasy">
                  <input
                    type="checkbox"
                    checked={!!look.fantasy}
                    onChange={(e) =>
                      update({ fantasy: Number(e.target.checked) })
                    }
                  />
                  Грязные фантазии
                </label>
                <nav aria-label="Снаряжение">
                  {categories.map((name, i) => (
                    <button
                      aria-pressed={i === index}
                      key={name}
                      onClick={() => focus(i)}
                    >
                      <Sample item={items[i]} />
                      {name}
                      {active.includes(items[i]) && (
                        <Check aria-label="Надето" />
                      )}
                    </button>
                  ))}
                </nav>
                <div className="gearFields">
                  <label className="catalog field">
                    Базовый предмет
                    <select
                      value={item.id}
                      onChange={(e) => tryOn(get(e.target.value))}
                    >
                      {base
                        .filter((i) => group(i) === index)
                        .map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  {index !== 3 && (
                    <>
                      <label className="catalog field">
                        Название
                        <input
                          name="itemName"
                          type="text"
                          maxLength={70}
                          value={item.name}
                          onChange={(e) =>
                            patch({
                              items: items.map((it, n) =>
                                n === index
                                  ? { ...it, name: e.target.value }
                                  : it,
                              ),
                            })
                          }
                        />
                      </label>
                      <button
                        className="toggle"
                        disabled={index === 2 && locked}
                        onClick={() =>
                          patch(equip(index, !active.includes(item)))
                        }
                      >
                        {index === 2 && locked
                          ? "Недоступно"
                          : active.includes(item)
                            ? ["Убрать оружие", "Снять доспехи", "Снять щит"][
                                index
                              ]
                            : ["Взять оружие", "Надеть доспехи", "Надеть щит"][
                                index
                              ]}
                      </button>
                    </>
                  )}
                </div>
                {index === 2 && locked && (
                  <p>
                    Для щита уберите двуручное оружие или замените его
                    одноручным.
                  </p>
                )}
                {index === 3 ? (
                  <div className="supply">
                    <Sample item={item} size={192} />
                    <h2>{item.name}</h2>
                    <p>{rarities[rarity(item)]} · В рюкзаке</p>
                    <p>{item.description}</p>
                  </div>
                ) : (
                  <ForgeEditor
                    key={current + "-" + item.id}
                    item={item}
                    change={(p) => tryOn({ ...item, ...p })}
                  />
                )}
              </section>
            )}
          </div>
        </main>
      )}
      <footer>
        Примерочная · Изменения хранятся до закрытия или обновления страницы
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Gallery />);
