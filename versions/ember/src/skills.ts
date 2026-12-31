import { mod, stats, type Choices, type sheet } from "./rules";

export const skills = {
  athletics: ["Атлетика", 0],
  acrobatics: ["Акробатика", 1],
  sleight: ["Ловкость рук", 1],
  stealth: ["Скрытность", 1],
  investigation: ["Анализ", 3],
  history: ["История", 3],
  arcana: ["Магия", 3],
  nature: ["Природа", 3],
  religion: ["Религия", 3],
  perception: ["Внимательность", 4],
  survival: ["Выживание", 4],
  medicine: ["Медицина", 4],
  insight: ["Проницательность", 4],
  handling: ["Уход за животными", 4],
  performance: ["Выступление", 5],
  intimidation: ["Запугивание", 5],
  deception: ["Обман", 5],
  persuasion: ["Убеждение", 5],
} as const;
export type Skill = keyof typeof skills;
export const skillIds = Object.keys(skills) as Skill[];
export type Talent = Skill | "tools";
export const talentName = (id: Talent) =>
  id === "tools" ? "Воровские инструменты" : skills[id][0];
export type Training = { skills: Skill[]; expertise: Talent[] };
type Identity = Pick<Choices, "classId" | "race">;
type Hero = ReturnType<typeof sheet>;
export const paths: Record<
  Choices["classId"],
  { saves: number[]; options: Skill[]; count: number }
> = {
  fighter: {
    saves: [0, 2],
    count: 2,
    options: [
      "athletics",
      "perception",
      "survival",
      "acrobatics",
      "handling",
      "history",
      "insight",
      "intimidation",
    ],
  },
  wizard: {
    saves: [3, 4],
    count: 2,
    options: [
      "arcana",
      "investigation",
      "history",
      "insight",
      "medicine",
      "religion",
    ],
  },
  cleric: {
    saves: [4, 5],
    count: 2,
    options: ["medicine", "insight", "history", "persuasion", "religion"],
  },
  rogue: {
    saves: [1, 3],
    count: 4,
    options: [
      "stealth",
      "sleight",
      "perception",
      "acrobatics",
      "investigation",
      "athletics",
      "deception",
      "insight",
      "intimidation",
      "performance",
      "persuasion",
    ],
  },
};
export function options(h: Identity) {
  return paths[h.classId].options.filter(
    (id) => !(h.race === "elf" && id === "perception"),
  );
}
export function expertiseOptions(h: Identity, selected: Skill[]): Talent[] {
  return h.classId === "rogue"
    ? [
        ...selected,
        ...(h.race === "elf" ? ["perception" as const] : []),
        "tools",
      ]
    : [];
}
export function suggested(h: Identity, previous?: Training): Training {
  const valid = options(h);
  const selected = [
    ...new Set([
      ...(previous?.skills ?? []).filter((s) => valid.includes(s)),
      ...valid,
    ]),
  ].slice(0, paths[h.classId].count);
  const pool = expertiseOptions(h, selected);
  return {
    skills: selected,
    expertise: [
      ...new Set([
        ...(previous?.expertise ?? []).filter((s) => pool.includes(s)),
        ...pool,
      ]),
    ].slice(0, 2),
  };
}
export function validTraining(h: Identity, value: unknown): value is Training {
  const t = value as Training;
  function list(values: unknown, pool: string[], count: number) {
    return (
      Array.isArray(values) &&
      values.length === count &&
      new Set(values).size === count &&
      values.every((x) => typeof x === "string" && pool.includes(x))
    );
  }
  return (
    !!t &&
    list(t.skills, options(h), paths[h.classId].count) &&
    list(
      t.expertise,
      expertiseOptions(h, t.skills),
      h.classId === "rogue" ? 2 : 0,
    )
  );
}
export const threats = { poison: "Яд", fear: "Испуг", charm: "Очарование" };
export type Test = {
  threat?: keyof typeof threats;
  stat: number;
  skill?: Talent;
  save?: boolean;
  stonework?: boolean;
};
export function advantageSource(
  h: Identity,
  t: Test,
  antitoxinUntil = 0,
  now = Date.now(),
) {
  if (!t.save) return;
  if (t.threat === "poison") {
    if (h.race === "dwarf") return "Дварфская устойчивость";
    if (antitoxinUntil > now) return "Противоядие";
  }
  if (t.threat === "fear" && h.race === "halfling")
    return "Храбрость полурослика";
  if (t.threat === "charm" && h.race === "elf") return "Наследие фей";
}
export const mastery = (level: number) => 2 + Math.floor((level - 1) / 4);
export function testBonus(h: Hero, t: Test) {
  const skill = t.skill;
  const racial = skill === "perception" && h.race === "elf";
  const stone = !!t.stonework && skill === "history" && h.race === "dwarf";
  const trained = t.save
    ? paths[h.classId].saves.includes(t.stat) ||
      (h.classId === "rogue" && h.level >= 15 && t.stat === 4)
    : skill === "tools"
      ? h.classId === "rogue"
      : !!skill && (racial || stone || !!h.training?.skills.includes(skill));
  const expert =
    trained && !!skill && (stone || !!h.training?.expertise.includes(skill));
  const rank = expert ? 2 : trained ? 1 : 0;
  const ability = mod(h.values[t.stat]),
    bonus = rank * mastery(h.level);
  return {
    ability,
    bonus,
    modifier: ability + bonus,
    source: stone
      ? "Знание камня"
      : expert
        ? "Компетентность"
        : racial
          ? "Острые чувства"
          : trained
            ? "Владение"
            : undefined,
  };
}
export function passive(h: Hero) {
  return 10 + testBonus(h, { stat: 4, skill: "perception" }).modifier;
}
export function testLabel(t: Test) {
  const stat = stats[t.stat];
  return t.save
    ? "Спасбросок · " + stat + (t.threat ? " · " + threats[t.threat] : "")
    : t.skill
      ? talentName(t.skill) +
        " · " +
        stat +
        (t.stonework ? " · Каменная кладка" : "")
      : stat;
}
