export const stats = [
  "Сила",
  "Ловкость",
  "Телосложение",
  "Интеллект",
  "Мудрость",
  "Харизма",
];
export const priorities: Record<Choices["classId"], number[]> = {
  fighter: [0, 2],
  rogue: [1, 3],
  wizard: [3, 2],
  cleric: [4, 2],
};
export function recommendedOrder(id: Choices["classId"], values: number[]) {
  const remaining = values.map((_, i) => i);
  const ranked = [...remaining].sort((a, b) => values[b] - values[a]);
  const top = priorities[id];
  const rest = remaining.filter((i) => !ranked.slice(0, 2).includes(i));
  return remaining.map((i) =>
    top.includes(i) ? ranked[top.indexOf(i)] : rest.shift()!,
  );
}
export const races = {
  human: { name: "Человек", bonus: [1, 1, 1, 1, 1, 1], portrait: 2 },
  elf: { name: "Высший эльф", bonus: [0, 2, 0, 1, 0, 0], portrait: 1 },
  dwarf: { name: "Холмовой дварф", bonus: [0, 0, 2, 0, 1, 0], portrait: 0 },
  halfling: {
    name: "Легконогий полурослик",
    bonus: [0, 2, 0, 0, 0, 1],
    portrait: 3,
  },
};
export const classes = {
  fighter: {
    name: "Воин",
    die: 10,
    kits: [
      [
        "Кольчуга",
        "Щит",
        "Длинный меч",
        "Два ручных топора",
        "Набор путешественника",
      ],
      [
        "Кожаный доспех",
        "Длинный лук",
        "20 стрел",
        "Рапира",
        "Щит",
        "Два ручных топора",
        "Набор исследователя подземелий",
      ],
    ],
  },
  rogue: {
    name: "Плут",
    die: 8,
    kits: ["Рапира", "Короткий меч"].map((w) => [
      "Кожаный доспех",
      w,
      "Короткий лук",
      "20 стрел",
      "Два кинжала",
      "Воровские инструменты",
      "Набор взломщика",
    ]),
  },
  cleric: {
    name: "Жрец",
    die: 8,
    kits: ["Чешуйчатый доспех", "Кожаный доспех"].map((a) => [
      a,
      "Булава",
      "Щит",
      "Лёгкий арбалет",
      "20 болтов",
      "Священный символ",
      "Набор священника",
    ]),
  },
  wizard: {
    name: "Волшебник",
    die: 6,
    kits: ["Боевой посох", "Кинжал"].map((w) => [
      w,
      "Книга заклинаний",
      "Магическая фокусировка",
      "Набор учёного",
    ]),
  },
};
export type Physique = {
  sex: "male" | "female";
  fantasy: boolean;
  build?: "slim" | "regular" | "strong";
};
export const defaultPhysique: Physique = { sex: "male", fantasy: false };
export type Choices = {
  physique?: Physique;
  learned?: string[];
  xp?: number;
  skilled?: boolean;
  training?: import("./skills").Training;
  firstName: string;
  lastName: string;
  race: keyof typeof races;
  classId: keyof typeof classes;
  order: number[];
  kit: number;
};
export const initial: Choices = {
  physique: defaultPhysique,
  firstName: "",
  lastName: "",
  race: "human",
  classId: "fighter",
  order: [0, 1, 2, 3, 4, 5],
  kit: 0,
};
export type Draft = {
  rolls: number[];
  remaining: number;
  revision: string;
  choices: Choices;
};
export const mod = (score: number) => Math.floor((score - 10) / 2);
export const signed = (n: number) => (n >= 0 ? "+" + n : String(n));
export function sheet(c: Choices, rolls: number[]) {
  const values = c.order.map((v, i) => rolls[v] + races[c.race].bonus[i]);
  const role = classes[c.classId],
    items = role.kits[c.kit],
    dex = mod(values[1]);
  const hp = role.die + mod(values[2]) + Number(c.race === "dwarf");
  const ac =
    (items.includes("Кольчуга")
      ? 16
      : items.includes("Чешуйчатый доспех")
        ? 14 + Math.min(2, dex)
        : items.includes("Кожаный доспех")
          ? 11 + dex
          : 10 + dex) + (items.includes("Щит") ? 2 : 0);
  const weapons: Record<string, [string, number]> = {
    "Длинный меч": ["1к8", 0],
    Рапира: ["1к8", values[0] > values[1] ? 0 : 1],
    "Короткий меч": ["1к6", values[0] > values[1] ? 0 : 1],
    "Длинный лук": ["1к8", 1],
    "Короткий лук": ["1к6", 1],
    "Лёгкий арбалет": ["1к8", 1],
    Булава: ["1к6", 0],
    "Боевой посох": ["1к6", 0],
    Кинжал: ["1к4", values[0] > values[1] ? 0 : 1],
    "Два кинжала": ["1к4", values[0] > values[1] ? 0 : 1],
    "Два ручных топора": ["1к6", 0],
  };
  const attacks = items
    .filter((w) => weapons[w])
    .map((w) => {
      const [dice, index] = weapons[w],
        m = mod(values[index]);
      return w + " · к20" + signed(2 + m) + " / " + dice + signed(m);
    });
  return { ...c, level: 1, values, hp, ac, items, attacks };
}
export type Character = ReturnType<typeof sheet> & {
  id: string;
  photo?: string;
  loadout?: string[];
};
export type Profile = {
  user: { id: string; login: string; admin: boolean };
  characters: Character[];
  draft: Draft | null;
};
export type Panel = {
  users: {
    id: string;
    login: string;
    blocked: boolean;
    admin: boolean;
    firstName: string;
    lastName: string;
  }[];
  audit: { actor: string; target: string; action: string; at: string }[];
};
