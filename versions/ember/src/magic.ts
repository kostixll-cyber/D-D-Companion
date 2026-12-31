import { learned, limits } from "./progression";
import { mastery } from "./skills";
import { arcane, divine, domain } from "./spellList";
import type { Character } from "./rules";
import { mod, signed } from "./rules";
import type { Bag } from "./equipment";
export type Spell = {
  id: string;
  name: string;
  level: number;
  kind: "attack" | "save" | "heal" | "direct" | "manual";
  formula?: string;
  stat: number;
  desc: string;
};
const wizard: Spell[] = [
  {
    id: "fire",
    name: "Огненный снаряд",
    kind: "attack",
    level: 0,
    stat: 3,
    formula: "1к10",
    desc: "Огонь · 120 фт.",
  },
  {
    id: "frost",
    name: "Луч холода",
    kind: "attack",
    level: 0,
    stat: 3,
    formula: "1к8",
    desc: "Холод · 60 фт. При попадании скорость −10 фт. до вашего следующего хода.",
  },
  {
    id: "shock",
    name: "Шокирующее прикосновение",
    kind: "attack",
    level: 0,
    stat: 3,
    formula: "1к8",
    desc: "Электричество · касание. Преимущество против металлического доспеха. Цель теряет реакцию до своего хода.",
  },
  {
    id: "hand",
    name: "Волшебная рука",
    kind: "manual",
    level: 0,
    stat: 3,
    desc: "Управление предметом до 10 фунтов в пределах 30 фт.",
  },
  {
    id: "missile",
    name: "Волшебная стрела",
    kind: "direct",
    level: 1,
    stat: 3,
    formula: "3к4+3",
    desc: "120 фт. Каждый дротик наносит 1к4 + 1 силового урона. Можно выбрать разные цели. +1 дротик за каждый круг выше первого.",
  },
  {
    id: "chromatic",
    name: "Луч болезни",
    kind: "attack",
    level: 1,
    stat: 3,
    formula: "2к8",
    desc: "Яд · 60 фт. После попадания мастер проверяет Телосложение против отравления.",
  },
  {
    id: "sleep",
    name: "Сон",
    kind: "manual",
    level: 1,
    stat: 3,
    desc: "90 фт. Отметьте всех в радиусе 20 фт., включая союзников. 5к8 ОЗ + 2к8 за каждый круг выше первого. До 10 раундов, урона или пробуждения действием.",
  },
  {
    id: "armor",
    name: "Доспехи мага",
    kind: "manual",
    level: 1,
    stat: 3,
    desc: "Касание. КД без доспехов равен 13 + модификатор Ловкости до короткого или длительного отдыха.",
  },
  {
    id: "wave",
    name: "Волна грома",
    kind: "manual",
    level: 1,
    stat: 3,
    desc: "Куб 15 фт. Спасбросок Телосложения. 2к8 звуком и отталкивание на 10 фт., при успехе половина без отталкивания.",
  },
  {
    id: "hands",
    name: "Огненные ладони",
    kind: "manual",
    level: 1,
    stat: 3,
    desc: "Конус 15 фт. 3к6 огнём, успешный спасбросок Ловкости уменьшает урон вдвое.",
  },
];
const cleric: Spell[] = [
  {
    id: "flame",
    name: "Священное пламя",
    kind: "save",
    level: 0,
    stat: 4,
    formula: "1к8",
    desc: "Излучение · 60 фт. Спасбросок Ловкости отменяет урон.",
  },
  {
    id: "guidance",
    name: "Указание",
    kind: "manual",
    level: 0,
    stat: 4,
    desc: "+1к4 к одной проверке характеристики. Концентрация до минуты.",
  },
  {
    id: "light",
    name: "Свет",
    kind: "manual",
    level: 0,
    stat: 4,
    desc: "Предмет испускает яркий свет на 20 фт. и тусклый ещё на 20 фт.",
  },
  {
    id: "cure",
    name: "Лечение ран",
    kind: "heal",
    level: 1,
    stat: 4,
    formula: "1к8",
    desc: "Касание. Восстанавливает ОЗ с модификатором Мудрости.",
  },
  {
    id: "bolt",
    name: "Направляющий снаряд",
    kind: "attack",
    level: 1,
    stat: 4,
    formula: "4к6",
    desc: "Излучение · 120 фт. Следующая атака по цели до конца вашего следующего хода с преимуществом.",
  },
  {
    id: "inflict",
    name: "Нанесение ран",
    kind: "attack",
    level: 1,
    stat: 4,
    formula: "3к10",
    desc: "Некротический урон · касание.",
  },
  {
    id: "bless",
    name: "Благословение",
    kind: "manual",
    level: 1,
    stat: 4,
    desc: "До трёх целей. +1к4 к атакам и спасброскам, концентрация до минуты.",
  },
  {
    id: "bane",
    name: "Порча",
    kind: "manual",
    level: 1,
    stat: 4,
    desc: "До трёх целей. Спасбросок Харизмы, при провале −1к4 к атакам и спасброскам.",
  },
  {
    id: "command",
    name: "Приказ",
    kind: "manual",
    level: 1,
    stat: 4,
    desc: "Цель выполняет однословный приказ при провале спасброска Мудрости.",
  },
];
export function spellbook(h: Character, bag: Bag) {
  const max = limits(h).length;
  const list =
    h.classId === "wizard"
      ? [...wizard, ...arcane]
      : h.classId === "cleric"
        ? [...cleric, ...divine]
        : [];
  const known = list
    .filter((s) => s.level > 0 && s.level <= max)
    .filter(
      (s) =>
        h.classId !== "wizard" ||
        wizard.includes(s) ||
        learned(h).includes(s.id),
    );
  const fixed = known.filter((s) => h.classId === "cleric" && domain.has(s.id));
  const options = known.filter((s) => !fixed.includes(s));
  const count = Math.min(
    options.length,
    Math.max(1, h.level + mod(h.values[h.classId === "wizard" ? 3 : 4])),
  );
  const prepared =
    bag.prepared?.filter((id) => options.some((s) => s.id === id)) ??
    options.slice(0, count).map((s) => s.id);
  const elf =
    h.race === "elf"
      ? wizard.filter(
          (s) => !s.level && (h.classId !== "wizard" || s.id === "hand"),
        )
      : [];
  const racial = elf.find((s) => s.id === bag.elfSpell) ?? elf[0];
  const spells = [
    ...list
      .filter((s) => !s.level && s.id !== "hand")
      .slice(0, 3 + Number(h.level >= 4) + Number(h.level >= 10)),
    ...fixed,
    ...options.filter((s) => prepared.includes(s.id)),
  ];
  if (racial) spells.push(racial);
  return { options, prepared, count, fixed, elf, racial, spells };
}
export function spellStats(s: Spell, h: Character, circle = s.level) {
  const m = mod(h.values[s.stat]),
    bonus = m + mastery(h.level);
  let formula = s.formula;
  if (formula && !s.level)
    formula = formula.replace(
      /^1к/,
      1 +
        Number(h.level >= 5) +
        Number(h.level >= 11) +
        Number(h.level >= 17) +
        "к",
    );
  if (s.id === "sleep") formula = 5 + 2 * (circle - 1) + "к8";
  if (s.id === "missile") formula = circle + 2 + "к4+" + (circle + 2);
  if (s.id === "heal") formula = String(70 + 10 * (circle - 6) + circle + 2);
  if (s.id === "cure") formula = circle + "к8" + signed(m + circle + 2);
  if (s.id === "bolt") formula = circle + 3 + "к6";
  if (s.id === "inflict") formula = circle + 2 + "к10";
  if (s.id === "chromatic") formula = circle + 1 + "к8";
  if (s.id === "disintegrate") formula = 10 + 3 * (circle - 6) + "к6+40";
  return { bonus, dc: 8 + bonus, formula };
}
