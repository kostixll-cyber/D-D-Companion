import type { Item } from "./equipment";
import { rarity, type Rarity } from "./rarity";

const unlock: Record<Rarity, number> = {
  common: 1,
  uncommon: 3,
  rare: 5,
  veryRare: 11,
  legendary: 17,
  artifact: 21,
};
export function chooseReward(
  items: Item[],
  level: number,
  random = Math.random,
) {
  // Campaign tiers are suggestions. Unique artefacts are always handed out manually.
  const eligible = items.filter((i) => unlock[rarity(i)] <= level);
  const bonus = eligible.filter((i) => rarity(i) !== "common");
  const stock =
    bonus.length && random() < Math.min(0.5, level / 25) ? bonus : eligible;
  return stock[Math.floor(random() * stock.length)];
}
