import { limits, growSlots } from "./progression";
import { mastery } from "./skills";
import { dice } from "./dice";
import { mod, signed, type Character } from "./rules";
export const coins = {
  cp: "Медные",
  sp: "Серебряные",
  ep: "Электрумовые",
  gp: "Золотые",
  pp: "Платиновые",
};
export type Coin = keyof typeof coins;
export const denominations = Object.keys(coins) as Coin[];
export const rates = { cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000 };
export type Wallet = Record<Coin, number>;
export const kinds = {
  weapon: "Оружие",
  armor: "Броня",
  supply: "Расходники",
  potion: "Зелья",
};
export type Item = {
  forge?: import("./forge").Forge;
  rarity?: import("./rarity").Rarity;
  training?: "simple" | "martial" | "free";
  heavy?: boolean;
  minStrength?: number;
  noisy?: boolean;
  usable?: boolean;
  icon?: string;
  addStat?: boolean;
  id: string;
  name: string;
  kind: keyof typeof kinds;
  description: string;
  source?: string;
  damage?: string;
  stat?: "str" | "dex" | "best";
  twoHanded?: boolean;
  ac?: number;
  dex?: "none" | "full" | "limited";
  shield?: boolean;
  dice?: number;
  bonus?: number;
};
export type Pack = {
  monsters?: import("./battle").Monster[];
  id: string;
  name: string;
  version: number;
  items: Item[];
};
export type Bag = {
  waivers?: string[];
  original?: Record<string, number>;
  prepared?: string[];
  elfSpell?: string;
  spentDice?: number;
  recovered?: boolean;
  surgeUsed?: number;
  windUsed?: boolean;
  finds?: Record<string, { event: string; qty: number }[]>;
  items: Record<string, number>;
  equipped: string[];
  mageArmor?: boolean;
  higher?: Record<number, number>;
  slots: number;
  antitoxinUntil?: number;
};
export type Trade = {
  id: string;
  from: string;
  to: string;
  requester: string;
  item: string;
  qty: number;
  expires: number;
  fromHero: string;
  toHero: string;
};
export const slotMax = (h: Character) => limits(h)[0] ?? 0;
export const isCoin = (id: string): id is Coin => Object.hasOwn(coins, id);
function armor(
  id: string,
  name: string,
  ac: number,
  dex: Item["dex"] = "none",
): Item {
  return {
    id,
    name,
    kind: "armor",
    description:
      id === "shield"
        ? "Занимает одну руку"
        : "КД " +
          ac +
          { none: "", full: " + ЛОВ", limited: " + ЛОВ (до +2)" }[dex],
    ac,
    dex,
    shield: id === "shield",
    minStrength:
      id === "chain" ? 13 : ["splint", "plate"].includes(id) ? 15 : 0,
    noisy: [
      "padded",
      "scale",
      "halfplate",
      "ring",
      "chain",
      "splint",
      "plate",
    ].includes(id),
  };
}
function weapon(
  id: string,
  name: string,
  damage: string,
  stat: Item["stat"] = "str",
  twoHanded = false,
): Item {
  return {
    id,
    name,
    damage,
    stat,
    twoHanded,
    heavy: [
      "glaive",
      "greataxe",
      "greatsword",
      "halberd",
      "maul",
      "pike",
      "heavycrossbow",
      "longbow",
    ].includes(id),
    kind: "weapon",
    description:
      damage +
      " · " +
      { str: "Сила", dex: "Ловкость", best: "Сила или Ловкость" }[stat] +
      (twoHanded ? " · Двуручное" : ""),
  };
}
export const base: Item[] = [
  {
    id: "healing",
    name: "Зелье лечения",
    kind: "potion",
    usable: true,
    dice: 2,
    bonus: 2,
    description: "Восстанавливает 2к4 + 2 ОЗ",
  },
  {
    id: "greater",
    name: "Зелье большого лечения",
    kind: "potion",
    usable: true,
    dice: 4,
    bonus: 4,
    description: "Восстанавливает 4к4 + 4 ОЗ",
  },
  {
    id: "superior",
    name: "Зелье отличного лечения",
    kind: "potion",
    usable: true,
    dice: 8,
    bonus: 8,
    description: "Восстанавливает 8к4 + 8 ОЗ",
  },
  {
    id: "supreme",
    name: "Зелье высшего лечения",
    kind: "potion",
    usable: true,
    dice: 10,
    bonus: 20,
    description: "Восстанавливает 10к4 + 20 ОЗ",
  },
  {
    id: "antitoxin",
    name: "Противоядие",
    kind: "potion",
    usable: true,
    description: "На час даёт преимущество на спасброски против яда",
  },
  {
    id: "arcane",
    name: "Зелье магического восстановления",
    kind: "potion",
    usable: true,
    description: "Возвращает одну израсходованную ячейку 1-го уровня",
    source: "Домашнее правило",
  },
  armor("shield", "Щит", 2),
  armor("padded", "Стёганый доспех", 11, "full"),
  armor("leather", "Кожаный доспех", 11, "full"),
  armor("studded", "Проклёпанная кожа", 12, "full"),
  armor("hide", "Шкурный доспех", 12, "limited"),
  armor("chainshirt", "Кольчужная рубаха", 13, "limited"),
  armor("scale", "Чешуйчатый доспех", 14, "limited"),
  armor("breastplate", "Кираса", 14, "limited"),
  armor("halfplate", "Полулаты", 15, "limited"),
  armor("ring", "Кольчатый доспех", 14),
  armor("chain", "Кольчуга", 16),
  armor("splint", "Наборный доспех", 17),
  armor("plate", "Латы", 18),
  weapon("club", "Дубинка", "1к4"),
  weapon("dagger", "Кинжал", "1к4", "best"),
  weapon("greatclub", "Палица", "1к8", "str", true),
  weapon("axe", "Ручной топор", "1к6"),
  weapon("javelin", "Метательное копьё", "1к6"),
  weapon("hammer", "Лёгкий молот", "1к4"),
  weapon("mace", "Булава", "1к6"),
  weapon("staff", "Боевой посох", "1к6"),
  weapon("sickle", "Серп", "1к4"),
  weapon("spear", "Копьё", "1к6"),
  weapon("lightcrossbow", "Лёгкий арбалет", "1к8", "dex", true),
  weapon("dart", "Дротик", "1к4", "best"),
  weapon("shortbow", "Короткий лук", "1к6", "dex", true),
  weapon("sling", "Праща", "1к4", "dex"),
  weapon("battleaxe", "Боевой топор", "1к8"),
  weapon("flail", "Цеп", "1к8"),
  weapon("glaive", "Глефа", "1к10", "str", true),
  weapon("greataxe", "Секира", "1к12", "str", true),
  weapon("greatsword", "Двуручный меч", "2к6", "str", true),
  weapon("halberd", "Алебарда", "1к10", "str", true),
  weapon("lance", "Длинное копьё", "1к12", "str", true),
  weapon("longsword", "Длинный меч", "1к8"),
  weapon("maul", "Молот", "2к6", "str", true),
  weapon("morningstar", "Моргенштерн", "1к8"),
  weapon("pike", "Пика", "1к10", "str", true),
  weapon("rapier", "Рапира", "1к8", "best"),
  weapon("scimitar", "Скимитар", "1к6", "best"),
  weapon("shortsword", "Короткий меч", "1к6", "best"),
  weapon("trident", "Трезубец", "1к6"),
  weapon("pick", "Боевая кирка", "1к8"),
  weapon("warhammer", "Боевой молот", "1к8"),
  weapon("whip", "Кнут", "1к4", "best"),
  weapon("handcrossbow", "Ручной арбалет", "1к6", "dex"),
  weapon("heavycrossbow", "Тяжёлый арбалет", "1к10", "dex", true),
  weapon("longbow", "Длинный лук", "1к8", "dex", true),
  ...Object.entries({
    arrow: "Стрела",
    bolt: "Болт",
    torch: "Факел",
    rations: "Паёк на день",
    rope: "Пеньковая верёвка",
    oil: "Масло",
    water: "Бурдюк",
    kit: "Комплект целителя",
    explorer: "Набор путешественника",
    delver: "Набор исследователя подземелий",
    priest: "Набор священника",
    scholar: "Набор учёного",
    burglar: "Набор взломщика",
    tools: "Воровские инструменты",
    symbol: "Священный символ",
    book: "Книга заклинаний",
    focus: "Магическая фокусировка",
  }).map(([id, name]): Item => ({
    id,
    name,
    kind: "supply",
    usable: ["arrow", "bolt", "torch", "rations", "oil"].includes(id),
    description: "Снаряжение и припасы",
  })),
];
// The preview and a new character's bag must agree on quantities and occupied hands.
export function startingGear(names: string[]): Pick<Bag, "items" | "equipped"> {
  const items: Bag["items"] = {};
  const stacks: Record<string, [string, number]> = {
    "20 стрел": ["arrow", 20],
    "20 болтов": ["bolt", 20],
    "Два ручных топора": ["axe", 2],
    "Два кинжала": ["dagger", 2],
  };
  for (const name of names) {
    const [id, count] = stacks[name] ?? [
      base.find((i) => i.name === name)!.id,
      1,
    ];
    items[id] = count;
  }
  const available = base.filter((i) => items[i.id]);
  const equipped = available.filter((i) => i.kind === "armor").map((i) => i.id);
  const first = names
    .map((n) =>
      available.find(
        (i) =>
          i.name === n &&
          i.kind === "weapon" &&
          (!i.twoHanded || !items.shield),
      ),
    )
    .find(Boolean);
  if (first) equipped.push(first.id);
  return { items, equipped };
}
export function starter(h: Character): Bag {
  const bag: Bag = { ...startingGear(h.items), slots: slotMax(h) };
  // An empty selection means the owner deliberately removed everything.
  if (h.loadout) {
    bag.equipped = [];
    for (const id of h.loadout) {
      const item = base.find((i) => i.id === id);
      if (item && bag.items[id] > 0 && wearable(item)) equip(bag, item, base);
    }
  }
  growSlots(bag, h);
  bag.original = { ...bag.items };
  return bag;
}
export function wearable(item: Item) {
  return item.kind === "weapon" || item.kind === "armor";
}
export function saveLoadout(hero: Character, bag = starter(hero)) {
  // Keep the original kit names, including stacks, for future rooms.
  const { ac, attacks } = geared(hero, bag, base);
  Object.assign(hero, { ac, attacks, loadout: bag.equipped });
}
export function equip(b: Bag, item: Item, catalog: Item[]) {
  b.equipped = b.equipped.filter((id) => {
    const other = catalog.find((i) => i.id === id)!;
    if (item.kind === other.kind)
      return item.kind === "armor" && !!item.shield !== !!other.shield;
    return !(
      (item.twoHanded && other.shield) ||
      (item.shield && other.twoHanded)
    );
  });
  b.equipped.push(item.id);
}
export function proficiency(h: Character, b: Bag, i: Item) {
  const simple = [
    "club",
    "dagger",
    "greatclub",
    "axe",
    "javelin",
    "hammer",
    "mace",
    "staff",
    "sickle",
    "spear",
    "lightcrossbow",
    "dart",
    "shortbow",
    "sling",
  ];
  const trained =
    i.training === "free" ||
    h.classId === "fighter" ||
    (h.classId === "wizard"
      ? ["dagger", "dart", "sling", "staff", "lightcrossbow"].includes(i.id)
      : i.training === "simple" ||
        simple.includes(i.id) ||
        (h.classId === "rogue" &&
          ["rapier", "handcrossbow", "longsword", "shortsword"].includes(
            i.id,
          ))) ||
    (h.race === "elf" &&
      ["longsword", "shortsword", "shortbow", "longbow"].includes(i.id)) ||
    (h.race === "dwarf" &&
      ["battleaxe", "axe", "hammer", "warhammer"].includes(i.id));

  const exempt = !!b.waivers?.includes(i.id);
  const group = i.shield
    ? "Щит"
    : i.dex === "none"
      ? "Тяжёлая броня"
      : i.dex === "limited"
        ? "Средняя броня"
        : "Лёгкая броня";
  const armor =
    h.classId === "fighter" ||
    h.classId === "cleric" ||
    (h.classId === "rogue" && !i.shield && i.dex === "full") ||
    i.training === "free";
  const known = !!(exempt || (i.kind === "weapon" ? trained : armor));
  const slow =
    !exempt && h.values[0] < (i.minStrength ?? 0) && h.race !== "dwarf";
  const heavy = !exempt && i.heavy && h.race === "halfling";
  const blocked = i.kind === "armor" && !known;
  const stealth = !exempt && i.noisy;
  return {
    trained: known,
    slow,
    heavy,
    blocked,
    stealth,
    info: [
      i.kind === "armor"
        ? group
        : i.training === "simple" || simple.includes(i.id)
          ? "Простое оружие"
          : i.training === "free"
            ? "Без требований"
            : "Воинское оружие",
      exempt
        ? "Ограничения сняты мастером"
        : known
          ? "Есть владение"
          : blocked
            ? "Нет владения. Помеха на атаки, проверки и спасброски Силы и Ловкости. Магия недоступна"
            : "Без бонуса мастерства к атаке",
      !exempt && i.minStrength
        ? "Сила " + i.minStrength + " (у героя " + h.values[0] + ")"
        : null,
      slow && "Скорость −10 фт.",
      heavy && "Тяжёлое оружие · помеха на атаку",
      stealth && "Помеха на Скрытность",
    ]
      .filter(Boolean)
      .join(" · "),
  };
}
export function penalties(h: Character, b: Bag, catalog: Item[]) {
  const worn = catalog
    .filter((i) => b.equipped.includes(i.id))
    .map((i) => proficiency(h, b, i));
  const blocked = worn.some((i) => i.blocked);
  return {
    blocked,
    stealth: worn.some((i) => i.stealth),
    attack: blocked || worn.some((i) => i.heavy),
    speed:
      (["halfling", "dwarf"].includes(h.race) ? 25 : 30) -
      (worn.some((i) => i.slow) ? 10 : 0),
  };
}
export function geared(h: Character, b: Bag, catalog: Item[]) {
  const dex = mod(h.values[1]),
    str = mod(h.values[0]);
  const equipment = catalog.filter((i) => b.equipped.includes(i.id));
  const body = equipment.find((i) => i.kind === "armor" && !i.shield);
  const ac =
    (body?.ac ?? (b.mageArmor ? 13 : 10)) +
    (body?.dex === "none"
      ? 0
      : body?.dex === "limited"
        ? Math.min(2, dex)
        : dex) +
    (equipment.find((i) => i.shield)?.ac ?? 0);
  const attacks = heroAttacks(h, b, catalog).map(
    (a) => a.name + " · к20" + signed(a.bonus) + " / " + a.formula,
  );
  return {
    ...h,
    ac,
    attacks,
    items: catalog
      .filter((i) => b.items[i.id])
      .map((i) => i.name + (b.items[i.id] > 1 ? " × " + b.items[i.id] : "")),
  };
}
export function heroAttacks(h: Character, b: Bag, catalog: Item[]) {
  const dex = mod(h.values[1]),
    str = mod(h.values[0]);
  const equipment = catalog.filter((i) => b.equipped.includes(i.id));
  const attacks = equipment
    .filter((i) => i.kind === "weapon")
    .map((i) => {
      const m =
        i.stat === "dex" ? dex : i.stat === "best" ? Math.max(str, dex) : str;
      const trained = proficiency(h, b, i).trained;
      const parsed = dice(i.damage)!;
      const extra = parsed.bonus + (i.addStat === false ? 0 : m);
      return {
        key: i.id,
        name: i.name,
        bonus: m + (trained ? mastery(h.level) : 0),
        formula: parsed.expression + (extra ? signed(extra) : ""),
      };
    });
  if (!attacks.length)
    attacks.push({
      key: "unarmed",
      name: "Без оружия",
      bonus: str + mastery(h.level),
      formula: String(Math.max(0, 1 + str)),
    });
  return attacks;
}
