import { dice } from "./dice";
import { signed } from "./rules";
export type Attack = {
  key: string;
  name: string;
  bonus: number;
  formula: string;
  type?: string;
};
export type Monster = {
  ability?: import("./monsterActions").Ability;
  icon?: string;
  id: string;
  name: string;
  en: string;
  cr: number;
  hp: number;
  ac: number;
  dexSave?: number;
  stats: number[];
  speed: string;
  skills: string[];
  features: string[];
  resist: string[];
  attacks: Attack[];
  sequence: string[];
  bonus: boolean;
};
export type Fighter = {
  sleep?: number;
  arrived?: boolean;
  gear?: ReturnType<typeof import("./equipment").penalties>;
  prone?: boolean;
  ethereal?: boolean;
  hiddenFrom?: string[];
  light?: number;
  slots?: number[];
  divine?: number;
  disengaged?: boolean;
  dash?: boolean;
  bonusMove?: { feet: number; toward?: string };
  icon?: string;
  id: string;
  monster?: string;
  user?: string;
  name: string;
  hp: number;
  max: number;
  ac: number;
  initiative: number;
  die: number;
  dex: number;
  attacks: Attack[];
  sequence: string[];
  bonus: boolean;
  reaction: boolean;
  success: number;
  failure: number;
  dead: boolean;
  stable: boolean;
};
export type Battle = import("./checks").Gate & {
  id: string;
  title: string;
  phase: "draft" | "active" | "done" | "cancelled";
  revision: number;
  undoLabel?: string;
  surge?: boolean;
  cunning?: boolean;
  turnMode?: string;
  moved?: number;
  knocked?: string;
  rampage?: boolean;
  monsters: string[];
  auto?: boolean;
  announced?: boolean;
  onEntry?: boolean;
  exclude?: string[];
  fighters: Fighter[];
  opening?: "heroes" | "monsters" | "outcome" | "none";
  closedAt?: number;
  resolution?: "victory" | "defeat";
  endsAt?: number;
  fx?: {
    kind: "attack" | "magic" | "damage" | "heal" | "roll";
    title: string;
    formula?: string;
    values?: number[];
    faces?: number[];
    mode?: string;
    spell?: string;
    target?: string;
    total?: number;
    extra?: number[];
  };
  rollFeedback?: { total: number; passed: boolean; label: string };
  round: number;
  index: number;
  request?: {
    sneak?: boolean;
    circle?: number;
    targets?: string[];
    op: string;
    spell?: string;
    target?: string;
    item?: string;
    attack?: number;
    mode?: string;
  };
  actions: string[];
  bonus: boolean;
  pending?: {
    sleep?: string[];
    darts?: string[];
    melee?: boolean;
    target: string;
    formula: string;
    critical: boolean;
    heal?: boolean;
    name: string;
  };
  last: string;
};
export function critical(formula: string) {
  const d = dice(formula);
  return d
    ? d.groups.map((g) => 2 * g.count + "к" + g.sides).join("+") +
        (d.bonus ? signed(d.bonus) : "")
    : formula;
}
export function hit(rolls: number[], mode: string, bonus: number, ac: number) {
  const result =
    mode === "adv"
      ? Math.max(...rolls)
      : mode === "dis"
        ? Math.min(...rolls)
        : rolls[0];
  return {
    result,
    critical: result === 20,
    hit: result === 20 || (result !== 1 && result + bonus >= ac),
  };
}
export function canAttack(b: Battle, a: Attack) {
  return (
    b.actions.includes("weapon") ||
    b.actions.includes("*") ||
    b.actions.includes(a.key)
  );
}
export function state(f: Fighter) {
  return f.dead
    ? "Погиб"
    : f.hp
      ? ""
      : f.stable
        ? "Стабилен"
        : "Без сознания · " + f.success + " / " + f.failure;
}
export function advantage(b: Battle, f: Fighter) {
  return b.round === 1 && b.opening === (f.monster ? "monsters" : "heroes");
}
