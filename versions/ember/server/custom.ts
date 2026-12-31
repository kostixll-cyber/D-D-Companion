import { customAbilities } from "../src/monsterActions.js";
import type { Monster } from "../src/battle.js";
import { dice } from "../src/dice.js";
import { randomUUID } from "node:crypto";
function requireValid(v: unknown): asserts v {
  if (!v)
    throw Object.assign(
      Error("Проверьте характеристики, атаки и формулы монстра"),
      { statusCode: 400 },
    );
}
function label(v: unknown, max = 80, optional = false) {
  requireValid(
    typeof v === "string" && v.length <= max && (optional || v.trim()),
  );
  return v.trim();
}
function number(v: number, min: number, max: number) {
  requireValid(Number.isInteger(v) && v >= min && v <= max);
  return v;
}
export function validIcon(icon: unknown): icon is string {
  return (
    typeof icon === "string" &&
    icon.length <= 60000 &&
    (/^(weapon|armor|potion|supply|gem|axe|crown|key|scroll|fire|feather|shell|skull|book|wand)$/.test(
      icon,
    ) ||
      /^data:image\/(?:png|webp);base64,[A-Za-z0-9+/]+=*$/.test(icon))
  );
}
export function customMonster(m: Monster, existing: Monster[]): Monster {
  requireValid(
    m &&
      Array.isArray(m.stats) &&
      m.stats.length === 6 &&
      Array.isArray(m.attacks) &&
      m.attacks.length <= 12 &&
      Array.isArray(m.features) &&
      m.features.length <= 30 &&
      Array.isArray(m.skills) &&
      m.skills.length <= 30,
  );
  const attacks = m.attacks.map((a, i) => {
    requireValid(a);
    const d = dice(a.formula);
    requireValid(
      d &&
        d.groups.every((g) => g.count <= 49) &&
        d.groups.reduce((n, g) => n + g.count, 0) <= 50,
    );
    return {
      key: String(i),
      name: label(a.name),
      formula: d.formula,
      bonus: number(a.bonus, -20, 50),
      type: label(a.type ?? "", 60, true),
    };
  });
  const sequence = m.sequence ?? [];
  requireValid(
    Array.isArray(sequence) &&
      sequence.length <= 10 &&
      sequence.every((id) => attacks.some((a) => a.key === id)),
  );
  requireValid(m.icon === undefined || validIcon(m.icon));
  requireValid(Number.isFinite(m.cr) && m.cr >= 0 && m.cr <= 50);
  return {
    id: existing.find((v) => v.id === m.id)?.id ?? randomUUID(),
    name: label(m.name),
    icon: m.icon,
    en: "",
    hp: number(m.hp, 1, 9999),
    ac: number(m.ac, 1, 50),
    stats: m.stats.map((v) => number(v, 1, 30)),
    cr: m.cr,
    speed: label(m.speed),
    skills: m.skills.map((x) => label(x, 180)),
    features: m.features.map((x) => label(x, 1200)),
    resist: [],
    attacks,
    sequence,
    bonus: !!m.bonus,
    ability:
      m.bonus && m.ability && customAbilities.includes(m.ability)
        ? m.ability
        : undefined,
  };
}
