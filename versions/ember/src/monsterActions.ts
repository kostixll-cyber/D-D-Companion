import type { Battle, Fighter, Monster } from "./battle";
export const labels = {
  hide: "Спрятаться",
  disengage: "Отход",
  dash: "Рывок",
  rush: "Агрессивность",
  phase: "Эфирный переход",
  light: "Огненное свечение",
  radius: "Изменить радиус света",
  consume: "Поглотить жизнь",
  divine: "Божественное превосходство",
  rampage: "Буйство · укус",
  pounce: "Прыжок · укус",
  trample: "Натиск · добивание",
  strike: "Дополнительная атака",
};
export type Ability = keyof typeof labels;
export const customAbilities: Ability[] = [
  "hide",
  "disengage",
  "dash",
  "strike",
  "phase",
  "light",
  "divine",
  "consume",
];
export const charges: Record<string, [number, string, string]> = {
  elephant: [12, "Gore", "Stomp"],
  gorgon: [16, "Gore", "Hooves"],
  mammoth: [18, "Gore", "Stomp"],
  triceratops: [13, "Gore", "Stomp"],
  warhorse: [14, "Hooves", "Hooves"],
  lion: [13, "Claw", "Bite"],
  panther: [12, "Claw", "Bite"],
  "saber-toothed-tiger": [14, "Claw", "Bite"],
  tiger: [13, "Claw", "Bite"],
  "weretiger-hybrid": [14, "Claw", "Bite"],
  "weretiger-tiger": [14, "Claw", "Bite"],
};
const powers: Record<string, Ability[]> = {
  goblin: ["hide", "disengage"],
  spy: ["hide", "disengage", "dash"],
  shadow: ["hide"],
  orc: ["rush"],
  magmin: ["light"],
  "phase-spider": ["phase"],
  priest: ["divine"],
  "will-o-wisp": ["consume", "radius"],
  "giant-hyena": ["rampage"],
  gnoll: ["rampage"],
};
export function abilities(m: Monster): Ability[] {
  if (!m.bonus) return [];
  if (charges[m.id])
    return [charges[m.id][1] === "Claw" ? "pounce" : "trample"];
  return powers[m.id] ?? [m.ability ?? "dash"];
}
export function closeAttack(key?: string) {
  return !/bow|sling|dart|blowgun|net$|арбалет|лук/i.test(key ?? "");
}
export function speed(m: Monster) {
  return Math.max(
    0,
    ...Array.from(m.speed.matchAll(/\d+/g), (x) => Math.min(999, Number(x[0]))),
  );
}
export function runningStart(id: string) {
  return id.startsWith("weretiger") ? 15 : 20;
}
export function effectiveMode(
  b: Battle,
  actor: Fighter,
  target: Fighter | undefined,
  mode: string,
  melee = true,
  weapon = true,
) {
  const advantage =
    !!target?.sleep ||
    mode === "adv" ||
    actor.hiddenFrom?.includes(target?.id ?? "") ||
    (target?.prone && melee);
  const disadvantage =
    mode === "dis" ||
    actor.prone ||
    (weapon && actor.gear?.attack) ||
    target?.hiddenFrom?.includes(actor.id) ||
    (target?.prone && !melee);
  return advantage && !disadvantage
    ? "adv"
    : disadvantage && !advantage
      ? "dis"
      : "normal";
}
export function conditions(f: Fighter) {
  return [
    f.sleep && "Сон · " + f.sleep + " ходов",
    f.ethereal && "Эфирный план",
    f.prone && "Лежит",
    f.hiddenFrom?.length && "Скрыт",
    f.light && "Свет " + f.light + " фт.",
    f.divine && "Излучение +" + f.divine + "к6",
    f.disengaged && "Отход",
    f.dash && "Рывок",
    f.bonusMove &&
      "Бонусное перемещение " +
        f.bonusMove.feet +
        " фт." +
        (f.bonusMove.toward ? " → " + f.bonusMove.toward : ""),
  ]
    .filter(Boolean)
    .join(" · ");
}
