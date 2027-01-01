import { base, type Item } from "./equipment";
import { rarities, rarity, type Rarity } from "./rarity";

export const families = {
  blade: "Клинки",
  axe: "Топоры",
  blunt: "Ударное оружие",
  pole: "Древковое оружие",
  bow: "Луки",
  crossbow: "Арбалеты",
  magic: "Магия",
  special: "Особое оружие",
  light: "Лёгкие доспехи",
  medium: "Средние доспехи",
  heavy: "Тяжёлые доспехи",
  shield: "Щиты",
};
export type Family = keyof typeof families;
const groups: Record<Family, string> = {
  blade: "longsword shortsword greatsword dagger rapier scimitar saber katana",
  axe: "axe battleaxe greataxe twinaxe",
  blunt: "club greatclub hammer mace maul morningstar warhammer pick",
  pole: "spear javelin glaive halberd lance pike trident",
  bow: "shortbow longbow",
  crossbow: "lightcrossbow handcrossbow heavycrossbow",
  magic: "staff wand orb grimoire",
  special: "sickle dart sling flail whip",
  light: "padded leather studded",
  medium: "hide chainshirt scale breastplate halfplate",
  heavy: "ring chain splint plate",
  shield: "shield roundshield buckler tower kite heater",
};
const byModel = new Map(
  Object.entries(groups).flatMap(([key, ids]) =>
    ids.split(" ").map((id) => [id, key as Family] as const),
  ),
);
export function family(model: string): Family {
  return byModel.get(model) ?? "blade";
}
export const models: Record<string, string> = {
  ...Object.fromEntries(
    base.filter((i) => byModel.has(i.id)).map((i) => [i.id, i.name]),
  ),
  roundshield: "Круглый щит",
  buckler: "Баклер",
  tower: "Башенный щит",
  kite: "Каплевидный щит",
  heater: "Геральдический щит",
  wand: "Жезл",
  orb: "Сфера",
  grimoire: "Гримуар",
  saber: "Сабля",
  katana: "Катана",
  twinaxe: "Двойная секира",
};
export const conditions = [
  "Ветхий",
  "Поношенный",
  "Обычный",
  "Превосходный",
  "Безупречный",
];
export const wearGuide = [
  "Патина, потёртости и глубокие царапины",
  "Потускневшие грани и мелкие царапины",
  "Естественная фактура материала",
  "Чистая поверхность и полированные грани",
  "Зеркальные блики на выступах",
];
export const materials = {
  iron: "Железо",
  steel: "Сталь",
  wood: "Дерево",
  bone: "Кость",
  bronze: "Бронза",
  silver: "Серебро",
  gold: "Золото",
  mithril: "Мифрил",
  obsidian: "Обсидиан",
  leather: "Кожа",
};
export const motifs = {
  none: "Без узора",
  studs: "Заклёпки",
  runes: "Руны",
  leaves: "Листья",
  flame: "Пламя",
  stars: "Звёзды",
  dragon: "Дракон",
  skull: "Череп",
};
export type Material = keyof typeof materials;
export type Motif = keyof typeof motifs;
export const bladeEdges = {
  smooth: "Ровная",
  wave: "Волнистая",
  serrated: "С зазубринами",
};
export type BladeEdge = keyof typeof bladeEdges;
export type Forge = {
  shape?: "phallic";
  theme?: string;
  runes?: number;
  edge?: BladeEdge;
  v: 1;
  model: string;
  length: number;
  width: number;
  curve: number;
  guard: number;
  grip: number;
  pommel: number;
  material: Material;
  color: string;
  motif: Motif;
  glow: boolean;
  condition: number;
  seed: number;
};
const styles: Record<
  string,
  [string, Material, string, Motif, number, number]
> = {
  classic: ["Классика", "steel", "#ba623d", "studs", 0, 0],
  elf: ["Эльфийский", "mithril", "#56dbb5", "leaves", 2, -1],
  dwarf: ["Дварфский", "bronze", "#ff942f", "runes", 0, 1],
  orc: ["Орочий", "iron", "#bd4c39", "skull", 1, 1],
  imperial: ["Имперский", "gold", "#c63f5c", "stars", 0, 0],
  barbarian: ["Варварский", "bone", "#ed9838", "studs", 1, 1],
  demon: ["Демонический", "obsidian", "#ff4e28", "flame", 3, 1],
  necro: ["Некромант", "bone", "#ab65f5", "skull", 1, 0],
  celestial: ["Небесный", "silver", "#83dbff", "stars", 0, -1],
  pirate: ["Пиратский", "steel", "#daae52", "skull", 3, 0],
  dragon: ["Драконий", "obsidian", "#79df81", "dragon", 2, 1],
};
export const themes: Record<string, string> = Object.fromEntries(
  Object.entries(styles).map(([id, [name]]) => [id, name]),
);
export function compatible(item: Item, model: string) {
  if (!byModel.has(model)) return false;
  const group = family(model),
    body = ["light", "medium", "heavy"].includes(group);
  return item.kind === "weapon"
    ? !body && group !== "shield"
    : item.kind === "armor" && (item.shield ? group === "shield" : body);
}
// Held and loose views use the same local axes for the model and its effects.
export function viewAngle(model: string, icon: boolean, lowered = false) {
  const group = family(model);
  if (
    ["light", "medium", "heavy", "shield"].includes(group) ||
    model === "orb" ||
    model === "grimoire"
  )
    return 0;
  if (group === "bow" || group === "crossbow") return icon ? 0.53 : -0.09;
  if (icon) return 0.72;
  if (lowered && group === "blade") return model === "greatsword" ? 1.87 : 1.99;
  return group === "axe" || group === "pole" ? -0.26 : -0.175;
}
const ranks = Object.keys(rarities);

// Shared by the editor and server. Each tier has its own inclusive range.
// A weapon's grade never changes its dice or the item's gameplay attributes.
export const fittings = {
  common: {
    min: 0,
    max: 1,
    runes: 0,
    glow: false,
    detail: "Простая фурнитура",
  },
  uncommon: {
    min: 0,
    max: 2,
    runes: 0,
    glow: false,
    detail: "Полировка и фигурные детали",
  },
  rare: {
    min: 1,
    max: 3,
    runes: 0,
    glow: false,
    detail: "Серебро и гравировка",
  },
  veryRare: {
    min: 1,
    max: 4,
    runes: 3,
    glow: false,
    detail: "Позолота и рунная вязь",
  },
  legendary: {
    min: 2,
    max: 5,
    runes: 4,
    glow: true,
    detail: "Особая форма и свечение",
  },
  artifact: {
    min: 3,
    max: 5,
    runes: 6,
    glow: true,
    detail: "Парящие элементы и магия",
  },
};
export function canEtch(rank: Rarity, motif: Motif) {
  if (motif === "none") return true;
  if (rank === "common" || rank === "uncommon") return motif === "studs";
  if (rank === "rare")
    return motif === "studs" || motif === "leaves" || motif === "stars";
  return true;
}
export function canUse(rank: Rarity, material: Material) {
  if (material === "silver") return ranks.indexOf(rank) >= 2;
  if (material === "gold" || material === "mithril")
    return ranks.indexOf(rank) >= 3;
  if (material === "obsidian") return fittings[rank].glow;
  return true;
}

export function fitGrade(f: Forge, rank: Rarity): Forge {
  const limits = fittings[rank];
  const motif = canEtch(rank, f.motif) ? f.motif : "none";
  const runes = Math.min(limits.runes, f.runes ?? (motif === "runes" ? 2 : 0));
  return {
    ...f,
    theme: f.theme ?? "classic",
    guard: Math.min(limits.max, Math.max(limits.min, f.guard)),
    material: canUse(rank, f.material)
      ? f.material
      : preset(f.model, rank, 0, f.theme).material,
    motif: motif === "runes" && !runes ? "none" : motif,
    glow: limits.glow && f.glow,
    runes,
  };
}
export function respectsGrade(f: Forge, rank: Rarity) {
  if (f.theme === undefined && f.runes === undefined) return true; // HD I–III
  const allowed = fittings[rank];
  return (
    f.theme !== undefined &&
    f.runes !== undefined &&
    f.guard >= allowed.min &&
    f.guard <= allowed.max &&
    f.runes <= allowed.runes &&
    (f.motif !== "runes" || f.runes > 0) &&
    (allowed.glow || !f.glow) &&
    canEtch(rank, f.motif) &&
    canUse(rank, f.material)
  );
}
// Only small inlays and magic use rarity colours. The metal and binding
// stay recognisable when a master changes the trim or the culture.
const finishes: Material[] = [
  "steel",
  "steel",
  "steel",
  "steel",
  "steel",
  "obsidian",
];
const inlays: Motif[] = ["none", "none", "leaves", "runes", "dragon", "runes"];
const accents = [
  "#865035",
  "#865035",
  "#57647a",
  "#624469",
  "#b85f20",
  "#bb263f",
];
const timber = new Set(
  "club greatclub staff shortbow longbow wand roundshield".split(" "),
);
const soft = new Set("leather padded studded hide sling whip".split(" "));
export function preset(
  model: string,
  grade: Rarity,
  seed = 0,
  theme = "classic",
  shape?: Forge["shape"],
): Forge {
  const rank = ranks.indexOf(grade);
  const limits = fittings[grade];
  const [, material, color, motif, curve, width] =
    styles[Object.hasOwn(styles, theme) ? theme : "classic"];
  const custom = theme !== "classic" && Object.hasOwn(styles, theme);
  const subdued = custom && rank < 3;
  // Cultural silhouettes remain recognisable even without ornament.
  const group = family(model);
  const blade = group === "blade";
  const weapon = !["light", "medium", "heavy", "shield"].includes(group);
  const pommels: Record<string, number> = {
    classic: 2,
    elf: 3,
    dwarf: 1,
    orc: 0,
    imperial: 5,
    barbarian: 4,
    demon: 3,
    necro: 5,
    celestial: 1,
    pirate: 4,
    dragon: 2,
  };
  const profile = !blade ? 0 : theme === "dwarf" ? 1 : theme === "elf" ? -1 : 0;
  const accent = subdued
    ? color.replace(/[0-9a-f]{2}/gi, (s) =>
        Math.round(0.52 * parseInt(s, 16) + 35)
          .toString(16)
          .padStart(2, "0"),
      )
    : color;
  const n = seed & 65535;
  let state = n;
  function roll(max: number) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return n ? state % max : 0;
  }
  return {
    v: 1,
    theme: Object.hasOwn(styles, theme) ? theme : "classic",
    ...(weapon && shape === "phallic" ? { shape } : {}),
    runes: [0, 0, 0, 2, 3, 5][rank],
    model,
    seed: n,
    ...(blade && rank === 4
      ? {
          edge: (profile === 1 || model === "greatsword" || theme === "orc"
            ? "serrated"
            : "wave") as BladeEdge,
        }
      : {}),
    length: n ? 2 + roll(4) : 3,
    width: Math.min(
      5,
      Math.max(1, 3 + width + profile + (n ? roll(3) - 1 : 0)),
    ),
    curve: Math.min(
      4,
      Math.max(
        curve,
        model === "scimitar" || model === "saber"
          ? 3
          : model === "katana"
            ? 1
            : 0,
      ) + roll(2),
    ),
    guard:
      limits.min +
      ((rank + roll(6) + (profile === 1 ? 1 : profile === -1 ? 2 : 0)) %
        (limits.max - limits.min + 1)),
    grip: (rank + roll(6)) % (rank < 2 ? 3 : 6),
    pommel:
      weapon && Object.hasOwn(pommels, theme) && rank >= 3
        ? (pommels[theme] + roll(6) + rank + 2) % 6
        : (rank + roll(6) + Math.abs(profile)) % (rank < 3 ? 2 : 6),
    material:
      custom && (rank === 4 || (theme === "necro" && rank < 4))
        ? weapon && material === "gold"
          ? "steel"
          : material
        : rank < 5 && timber.has(model)
          ? "wood"
          : rank < 5 && soft.has(model)
            ? "leather"
            : finishes[rank],
    color: custom ? accent : accents[rank],
    motif: custom && rank === 4 ? motif : inlays[rank],
    condition: 2,
    glow: rank >= 4,
  };
}
// Only a small, versioned set of visual parameters may cross the pack API.
export function parseForge(data: unknown, item: Item): Forge | undefined {
  if (!data || typeof data !== "object" || Array.isArray(data)) return;
  const {
    v,
    model,
    shape,
    theme,
    runes,
    edge,
    length,
    width,
    curve,
    guard,
    grip,
    pommel,
    material,
    color,
    motif,
    glow,
    condition,
    seed,
  } = data as Forge;
  const between = (x: number, min: number, max: number) =>
    Number.isInteger(x) && x >= min && x <= max;
  if (
    v !== 1 ||
    (theme !== undefined &&
      (typeof theme !== "string" || !Object.hasOwn(themes, theme))) ||
    (runes !== undefined && !between(runes, 0, 6)) ||
    (theme === undefined) !== (runes === undefined) ||
    !compatible(item, model) ||
    (shape !== undefined && (shape !== "phallic" || item.kind !== "weapon")) ||
    (edge !== undefined &&
      (family(model) !== "blade" ||
        typeof edge !== "string" ||
        !Object.hasOwn(bladeEdges, edge))) ||
    !between(length, 1, 5) ||
    !between(width, 1, 5) ||
    !between(curve, 0, 4) ||
    ![guard, grip, pommel].every((x) => between(x, 0, 5)) ||
    !between(condition, 0, 4) ||
    !between(seed, 0, 65535) ||
    typeof material !== "string" ||
    !Object.hasOwn(materials, material) ||
    typeof motif !== "string" ||
    !Object.hasOwn(motifs, motif) ||
    typeof color !== "string" ||
    !/^#[0-9a-f]{6}$/i.test(color) ||
    typeof glow !== "boolean"
  )
    return;
  return {
    v,
    model,
    ...(theme !== undefined ? { theme } : {}),
    ...(shape !== undefined ? { shape } : {}),
    ...(runes !== undefined ? { runes } : {}),
    ...(edge !== undefined ? { edge } : {}),
    length,
    width,
    curve,
    guard,
    grip,
    pommel,
    material,
    color,
    motif,
    glow,
    condition,
    seed,
  };
}
// Specific names must win over words like «молот», «щит» and «копьё».
const known = Object.entries(models)
  .map(([k, n]) => [k, n.toLowerCase().replaceAll("ё", "е")])
  .sort((a, b) => b[1].length - a[1].length);
const aliases: [RegExp, string][] = [
  [/сабл/, "saber"],
  [/катан/, "katana"],
  [/коротк.*меч/, "shortsword"],
  [/двуруч.*меч/, "greatsword"],
  [/кинжал|нож/, "dagger"],
  [/рапир/, "rapier"],
  [/ятаган|скимитар/, "scimitar"],
  [/арбалет/, "lightcrossbow"],
  [/лук/, "longbow"],
  [/булав/, "mace"],
  [/секир/, "greataxe"],
  [/топор/, "battleaxe"],
  [/посох/, "staff"],
  [/жезл/, "wand"],
  [/копь/, "spear"],
  [/молот/, "warhammer"],
  [/меч/, "longsword"],
];
function legacyModel(item: Item) {
  if (compatible(item, item.id)) return item.id;
  const name = item.name.toLowerCase().replaceAll("ё", "е");
  const match = known.find(
    ([key, title]) => compatible(item, key) && name.includes(title),
  )?.[0];
  if (match) return match;
  if (item.kind === "armor")
    return item.shield
      ? "shield"
      : item.dex === "none"
        ? "plate"
        : item.dex === "limited"
          ? "breastplate"
          : "leather";
  return (
    aliases.find(([re]) => re.test(name))?.[1] ??
    (item.twoHanded ? "greatsword" : "longsword")
  );
}
export function descriptionFor(item: Item) {
  if (!item.forge) return "";
  const f = forgeFor(item);
  return [
    models[f.model],
    materials[f.material],
    themes[f.theme ?? "classic"],
    ...(f.shape ? ["Фаллическая форма"] : []),
    "Предмет " + conditions[f.condition].toLowerCase(),
    ...(f.runes ? ["Рун " + f.runes] : []),
  ].join(" · ");
}
export function forgeFor(item: Item): Forge {
  const saved = parseForge(item.forge, item);
  if (saved) return saved;
  const model = legacyModel(item);
  let seed = 0;
  if (model !== item.id)
    for (const ch of item.name) seed = (seed * 31 + ch.charCodeAt(0)) & 65535;
  return preset(model, rarity(item), seed);
}
