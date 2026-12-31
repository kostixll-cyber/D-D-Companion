import { arcane } from "./spellList";
import { classes, mod, races, sheet, type Character } from "./rules";
import {
  mastery,
  expertiseOptions,
  skillIds,
  suggested,
  type Talent,
  type Skill,
} from "./skills";
import type { Bag } from "./equipment";
export const xp = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000,
  120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000,
];
export const roman = [
  "Заговор",
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
];
const table = [
  "2",
  "3",
  "42",
  "43",
  "432",
  "433",
  "4331",
  "4332",
  "43331",
  "43332",
  "433321",
  "433321",
  "4333211",
  "4333211",
  "43332111",
  "43332111",
  "433321111",
  "433331111",
  "433332111",
  "433332211",
];
export function limits(h: Pick<Character, "level" | "classId">) {
  return ["wizard", "cleric"].includes(h.classId)
    ? [...table[h.level - 1]].map(Number)
    : [];
}
export function charges(b: Bag, n: number) {
  return n === 1 ? b.slots : (b.higher?.[n] ?? 0);
}
export function setCharges(b: Bag, n: number, value: number) {
  if (n === 1) b.slots = value;
  else (b.higher ??= {})[n] = value;
}
export function growSlots(b: Bag, h: Character, old?: Character) {
  const prior = old ? limits(old) : [];
  limits(h).forEach((max, i) =>
    setCharges(
      b,
      i + 1,
      old ? Math.min(max, charges(b, i + 1) + max - (prior[i] ?? 0)) : max,
    ),
  );
}
export function asi(h: Character, n: number) {
  return (
    [4, 8, 12, 16, 19].includes(n) ||
    (h.classId === "fighter" && [6, 14].includes(n)) ||
    (h.classId === "rogue" && n === 10)
  );
}
const features: Record<Character["classId"], Record<number, string>> = {
  fighter: {
    1: "Боевой стиль · Второе дыхание",
    2: "Всплеск действий · ещё одно действие до отдыха",
    3: "Чемпион · критическое попадание на 19–20",
    5: "Две атаки",
    7: "Выдающийся атлет",
    9: "Упорный · повтор спасброска",
    10: "Дополнительный боевой стиль",
    11: "Три атаки",
    13: "Упорный · дважды",
    15: "Критическое попадание на 18–20",
    17: "Всплеск действий дважды · Упорный трижды",
    18: "Уцелевший",
    20: "Четыре атаки",
  },
  rogue: {
    1: "Компетентность · Воровской жаргон",
    2: "Хитрое действие · рывок, отход или засада бонусным действием",
    3: "Вор · Быстрые руки и Форточник",
    5: "Невероятное уклонение · реакцией уменьшите урон атаки вдвое",
    6: "Компетентность ещё в двух владениях",
    7: "Увёртливость",
    9: "Высокая скрытность",
    11: "Надёжный талант · минимум 10 на к20 для освоенных навыков",
    13: "Использование магических устройств",
    14: "Слепое чутьё",
    15: "Скользкий ум · владение спасбросками Мудрости",
    17: "Воровские рефлексы",
    18: "Неуловимый",
    20: "Удача",
  },
  wizard: {
    1: "Книга заклинаний · Магическое восстановление",
    2: "Школа воплощения · Создание заклинаний",
    6: "Мощный заговор",
    10: "Усиленное воплощение",
    14: "Перегрузка",
    18: "Мастерство заклинателя",
    20: "Фирменные заклинания",
  },
  cleric: {
    1: "Домен жизни · Ученик жизни и тяжёлые доспехи",
    2: "Божественный канал · Изгнание нежити и Сохранение жизни",
    5: "Уничтожение нежити · ПО 1/2",
    6: "Благословенный целитель · Божественный канал дважды",
    8: "Божественный удар 1к8 · Уничтожение нежити ПО 1",
    10: "Божественное вмешательство",
    11: "Уничтожение нежити · ПО 2",
    14: "Божественный удар 2к8 · Уничтожение нежити ПО 3",
    17: "Высшее исцеление · Уничтожение нежити ПО 4",
    18: "Божественный канал трижды",
    20: "Божественное вмешательство без броска",
  },
};
export function gains(h: Character, n: number) {
  const circle = limits({ ...h, level: n }).length;
  return [
    features[h.classId][n],
    asi(h, n) && "Повышение характеристик или черта «Умелый»",
    h.classId === "rogue" &&
      n % 2 === 1 &&
      "Скрытая атака " + Math.ceil(n / 2) + "к6",
    circle > 0 &&
      n === 2 * circle - 1 &&
      "Заклинания " + roman[circle] + " круга",
    circle > 0 && [4, 10].includes(n) && "Новый заговор",
    n > 1 && n % 4 === 1 && "Бонус мастерства +" + mastery(n),
  ]
    .filter(Boolean)
    .join(" · ");
}
export function learned(h: Character) {
  return (
    h.learned ??
    arcane
      .filter((s) => s.level > 0)
      .slice(0, (h.level - 1) * 2)
      .map((s) => s.id)
  );
}
export function choicesFor(h: Character) {
  const t = h.training ?? suggested(h);
  return {
    spells:
      h.classId === "wizard" && h.level < 20
        ? arcane.filter(
            (s) =>
              s.level &&
              s.level <= limits({ ...h, level: h.level + 1 }).length &&
              !learned(h).includes(s.id),
          )
        : [],
    expert: expertiseOptions(h, t.skills).filter(
      (x) => !t.expertise.includes(x),
    ),
    skills: skillIds.filter(
      (x) => !t.skills.includes(x) && !(x === "perception" && h.race === "elf"),
    ),
  };
}
export function advance(
  h: Character,
  plan: {
    spells?: string[];
    stats?: number[];
    skills?: Skill[];
    expert?: Talent[];
  },
) {
  function ok(value: unknown, message: string) {
    if (!value) throw Object.assign(Error(message), { statusCode: 400 });
  }
  const level = h.level + 1;
  ok(level <= 20 && (h.xp ?? 0) >= xp[h.level], "Недостаточно опыта");
  const values = h.values.slice(),
    training = structuredClone(h.training ?? suggested(h)),
    options = choicesFor(h);
  let additions: string[] | undefined;
  if (h.classId === "wizard") {
    additions = plan.spells ?? options.spells.slice(0, 2).map((s) => s.id);
    ok(
      Array.isArray(additions) &&
        additions.length === 2 &&
        new Set(additions).size === 2 &&
        additions.every((id) => options.spells.some((s) => s.id === id)),
      "Выберите два новых заклинания",
    );
  }
  if (asi(h, level)) {
    if (plan.skills) {
      ok(
        !h.skilled &&
          Array.isArray(plan.skills) &&
          plan.skills.length === 3 &&
          new Set(plan.skills).size === 3 &&
          plan.skills.every((x) => options.skills.includes(x)),
        "Выберите три разных новых навыка",
      );
      training.skills.push(...plan.skills);
    } else {
      ok(
        Array.isArray(plan.stats) && plan.stats.length === 2,
        "Распределите два очка",
      );
      for (const i of plan.stats!)
        ok(
          Number.isInteger(i) && i >= 0 && i < 6 && ++values[i] <= 20,
          "Характеристика не может превышать 20",
        );
    }
  }
  if (level === 6 && h.classId === "rogue") {
    ok(
      Array.isArray(plan.expert) &&
        plan.expert.length === 2 &&
        new Set(plan.expert).size === 2 &&
        plan.expert.every((x) => options.expert.includes(x)),
      "Выберите две новые компетентности",
    );
    training.expertise.push(...plan.expert!);
  }
  const rolls: number[] = [];
  h.order.forEach((v, i) => (rolls[v] = values[i] - races[h.race].bonus[i]));
  const base = sheet(h, rolls);
  const hp =
    h.hp +
    (level - 1) * (mod(values[2]) - mod(h.values[2])) +
    Math.max(1, classes[h.classId].die / 2 + 1 + mod(values[2])) +
    Number(h.race === "dwarf");
  return {
    ...h,
    level,
    values,
    training,
    hp,
    learned: additions ? [...learned(h), ...additions] : undefined,
    skilled: h.skilled || !!(asi(h, level) && plan.skills),
    ac: base.ac,
    attacks: base.attacks.map((a) =>
      a.replace(
        /к20([+-]\d+)/,
        (_, v) =>
          "к20" +
          (Number(v) + mastery(level) - 2 >= 0 ? "+" : "") +
          (Number(v) + mastery(level) - 2),
      ),
    ),
  };
}
