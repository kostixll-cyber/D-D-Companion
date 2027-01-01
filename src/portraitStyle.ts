import { defaultPhysique, type Physique, type Choices } from "./rules";

export const ancestry = ["human", "elf", "dwarf", "halfling"] as const;
export const jobs = ["fighter", "rogue", "wizard", "cleric"] as const;
export const lineages = ["Человек", "Эльф", "Дварф", "Полурослик"];
export const paths = [
  ["Чемпион", "Страж", "Дуэлянт"],
  ["Вор", "Ассасин", "Разведчик"],
  ["Воплощение", "Чародей", "Звездочёт"],
  ["Домен жизни", "Хранитель", "Оракул"],
];
// Each material has a dark edge, shadow, base colour and highlight.
export const skin = [
  ["Фарфор", "9b5353", "db8b79", "ffc69c", "ffe3bd"],
  ["Персик", "8a4243", "bf6852", "ec996b", "ffc38a"],
  ["Бронза", "723344", "a64940", "cd754c", "f19c64"],
  ["Каштан", "52253a", "803c39", "a7553d", "d7885a"],
  ["Умбра", "3e2434", "592b33", "7e4039", "a95c44"],
  ["Луна", "5a437f", "9176ae", "c6abdc", "ecdcfa"],
];
export const locks = [
  ["Обсидиан", "131122", "242039", "3a344f", "65567c"],
  ["Орех", "2a162b", "522839", "854137", "bb6950"],
  ["Медь", "41192a", "843034", "d25529", "ff9e43"],
  ["Пшеница", "763642", "b66138", "eea64a", "ffe69c"],
  ["Серебро", "463d70", "827db0", "c9cbe8", "fff4df"],
  ["Аметист", "33184d", "632b82", "a455ce", "e39dfa"],
  ["Бирюза", "0e3147", "16606d", "30a39e", "82ead1"],
];
export const cloaks = [
  ["Ирис", "251346", "462581", "7742b7", "b684f5"],
  ["Гранат", "3f142a", "7d202f", "b92f47", "ff6754"],
  ["Лес", "0a3031", "145247", "238370", "67c395"],
  ["Сапфир", "132248", "263f7c", "3968be", "74b3ef"],
  ["Графит", "161526", "29263c", "46425e", "777792"],
  ["Янтарь", "532036", "97422b", "db822b", "ffcf60"],
];
export const eyes = [
  ["Лёд", "246498", "85e8ff"],
  ["Нефрит", "14776a", "72ffc4"],
  ["Мёд", "af5419", "ffcb44"],
  ["Сирень", "8144c6", "e5a1ff"],
  ["Карий", "6a3030", "e18859"],
  ["Рубин", "b7204f", "ff7482"],
];
export const settings = {
  race: lineages,
  job: jobs,
  style: paths[0],
  skin,
  eyes,
  locks,
  cloak: cloaks,
  // Append only: the indices are stored in avatar links and JPEG comments.
  hair: [
    "Прядь",
    "Каре",
    "Коса",
    "Кудри",
    "Хвост",
    "Без волос",
    "Ирокез",
    "Эльфийские косы",
    "Афро",
    "Высокий пучок",
    "Эльфийский каскад",
    "Дреды",
  ],
  beard: ["Нет", "Щетина", "Борода", "Косы"],
  mark: ["Нет", "Веснушки", "Шрам", "Руны", "Повязка"],
  mood: ["Спокойствие", "Улыбка", "Вызов"],
  head: ["Без убора", "Диадема", "Капюшон", "Шлем", "Шляпа"],
  sky: ["Полнолуние", "Рассвет", "Чаща", "Север", "Затмение", "Сумерки"],
  weapon: ["Нет", "Да"],
  sex: ["Мужской", "Женский"],
  fantasy: ["Нет", "Да"],
  build: ["Стройное", "Обычное", "Крепкое"],
  frame: ["Портрет", "В полный рост"],
  garb: ["Набор 1", "Набор 2"],
  face: [
    "Овальная",
    "Круглая",
    "Квадратная",
    "Вытянутая",
    "Сердцевидная",
    "Ромбовидная",
  ],
};
export type Look = { [K in keyof typeof settings]: number };
export type Persona = Pick<Choices, "race" | "classId" | "physique"> & {
  kit?: number;
};
const builds = ["slim", "regular", "strong"] as const;
export function bodySettings(p: Physique = defaultPhysique) {
  return {
    sex: Number(p.sex === "female"),
    fantasy: Number(p.fantasy),
    build: builds.indexOf(p.build ?? "regular"),
  };
}
export function physiqueOf(look: Look): Physique {
  return {
    sex: look.sex ? "female" : "male",
    fantasy: !!look.fantasy,
    build: builds[look.build],
  };
}

// Visual presets only. No equipment, skill or character data changes.
export function outfit(job: number, style: number) {
  const [head, cloak] = [
    [
      [0, 1],
      [3, 3],
      [1, 4],
    ],
    [
      [2, 2],
      [2, 1],
      [0, 5],
    ],
    [
      [1, 0],
      [2, 2],
      [4, 3],
    ],
    [
      [1, 3],
      [3, 5],
      [2, 0],
    ],
  ][job][style];
  return { job, style, head, cloak };
}

export function defaults(hero: Persona): Look {
  const race = ancestry.indexOf(hero.race),
    job = jobs.indexOf(hero.classId);
  return {
    race,
    ...bodySettings(hero.physique),
    frame: 0,
    garb: hero.kit ?? 0,
    ...outfit(job, 0),
    skin: [2, 0, 1, 1][race],
    face: 0,
    eyes: [2, 1, 0, 4][race],
    hair: [0, 10, 4, 3][race],
    locks: [1, 4, 2, 1][race],
    beard: race === 2 && hero.physique?.sex !== "female" ? 3 : 0,
    mark: race === 3 ? 1 : 0,
    mood: race === 3 ? 1 : 0,
    sky: [1, 2, 0, 3][job],
    weapon: 1,
  };
}
export function shuffled(original: Look, free: boolean): Look {
  const next = { ...original };
  for (const key of Object.keys(settings) as (keyof Look)[]) {
    if (
      key === "sex" ||
      key === "fantasy" ||
      key === "frame" ||
      key === "garb" ||
      key === "build"
    )
      continue;
    if (!free && (key === "job" || key === "race")) continue;
    next[key] = Math.floor(Math.random() * settings[key].length);
  }
  if (Math.random() < 0.6 && next.race !== 2) next.beard = 0;
  if (Math.random() < 0.4) next.head = 0;
  return next;
}

// Store only the bounded style indexes in a JPEG comment. Standard viewers
// ignore it, and the saved look can be reopened on another device.
const legacyFields: (keyof Look)[] = [
  "race",
  "job",
  "style",
  "skin",
  "eyes",
  "hair",
  "locks",
  "beard",
  "mark",
  "cloak",
  "head",
  "sky",
  "weapon",
  "mood",
];
const bodyFields: (keyof Look)[] = [
  ...legacyFields,
  "sex",
  "fantasy",
  "build",
  "frame",
  "garb",
];
const fields: (keyof Look)[] = [...bodyFields, "face"];
const magic = "MDPX3";
const formats = new Map([
  ["MDPX1", legacyFields],
  ["MDPX2", bodyFields],
  [magic, fields],
]);
// Only appearance indexes travel through the login and hero selection screens.
export function lookCode(look: Look) {
  return fields.map((key) => look[key].toString(36)).join("");
}
export function parseLook(code: string): Look | undefined {
  const keys = [...formats.values()].find(
    (keys) => code.length === keys.length,
  );
  if (!keys || !/^[0-9a-z]+$/.test(code)) return;
  const look = defaults({ race: "human", classId: "fighter" });
  for (const [i, key] of keys.entries()) {
    const n = parseInt(code[i], 36);
    if (n >= settings[key].length) return;
    look[key] = n;
  }
  return look;
}
export function fitLook(look: Look, hero: Persona): Look {
  return {
    ...look,
    race: ancestry.indexOf(hero.race),
    job: jobs.indexOf(hero.classId),
  };
}
export function embedStyle(jpeg: string, look: Look) {
  const payload = magic + String.fromCharCode(...fields.map((k) => look[k]));
  const data = atob(jpeg);
  const bytes = btoa(
    data.slice(0, 2) +
      "\xff\xfe\x00" +
      String.fromCharCode(payload.length + 2) +
      payload +
      data.slice(2),
  );
  if (bytes.length > 180000)
    throw Error("Портрет слишком большой. Попробуйте другой фон.");
  return bytes;
}
export function readStyle(data: Uint8Array, hero?: Persona): Look | null {
  const version = String.fromCharCode(...data.slice(6, 6 + magic.length));
  const keys = formats.get(version);
  if (!keys) return null;
  const size = magic.length + keys.length;
  if (
    data.length < size + 6 ||
    data[0] !== 255 ||
    data[1] !== 216 ||
    data[2] !== 255 ||
    data[3] !== 254 ||
    data[4] !== 0 ||
    data[5] !== size + 2
  )
    return null;
  const result = defaults(hero ?? { race: "human", classId: "fighter" });
  for (const [i, key] of keys.entries()) {
    const n = data[6 + magic.length + i];
    if (
      n >= settings[key].length ||
      (hero && (key === "job" || key === "race") && n !== result[key])
    )
      return null;
    result[key] = n;
  }
  // The hero may have changed build in the fitting room since the last photo.
  return hero?.physique
    ? { ...result, ...bodySettings(hero.physique) }
    : result;
}
