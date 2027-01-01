import type { Item } from "./equipment";

export const rarities = {
  common: "Обычный",
  uncommon: "Необычный",
  rare: "Редкий",
  veryRare: "Очень редкий",
  legendary: "Легендарный",
  artifact: "Артефакт",
};
export type Rarity = keyof typeof rarities;
// Inlays communicate rarity even when a master chooses a different trim.
export const rarityGem: Record<Rarity, string> = {
  common: "#dee2e5",
  uncommon: "#42d47b",
  rare: "#388dff",
  veryRare: "#b16aff",
  legendary: "#ff901e",
  artifact: "#ff344b",
};
export function isRarity(value: unknown): value is Rarity {
  return typeof value === "string" && Object.hasOwn(rarities, value);
}
const grades = new Map<string, Rarity>([
  // Visual craftsmanship only. Reserve magical grades for named treasures.
  ["studded", "uncommon"],
  ["chainshirt", "uncommon"],
  ["scale", "uncommon"],
  ["splint", "uncommon"],
  ["breastplate", "rare"],
  ["halfplate", "rare"],
  ["plate", "rare"],
  ["rapier", "uncommon"],
  ["greatsword", "uncommon"],
  ["greataxe", "uncommon"],
  ["glaive", "uncommon"],
  ["halberd", "uncommon"],
  ["warhammer", "uncommon"],
  ["longbow", "uncommon"],
  ["heavycrossbow", "rare"],
  ["handcrossbow", "rare"],
  ["greater", "uncommon"],
  ["superior", "rare"],
  ["supreme", "veryRare"],
  ["arcane", "uncommon"],
]);
// Existing packs have no rarity metadata. A visual grade never affects rolls.
export function rarity(item: Item): Rarity {
  if (isRarity(item.rarity)) return item.rarity;
  if (item.kind === "weapon") {
    if (/\+3\b/.test(item.name)) return "veryRare";
    if (/\+2\b/.test(item.name)) return "rare";
    if (/\+1\b|магическ|зачарован|руническ/i.test(item.name)) return "uncommon";
  }
  return grades.get(item.id) ?? "common";
}
