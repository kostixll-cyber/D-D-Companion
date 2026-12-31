import { it, expect } from "vitest";
import { chooseReward } from "../src/deskLoot";
import { base } from "../src/equipment";
it("учитывает уровень и никогда не выдаёт артефакт случайно", () => {
  const items = (
    ["artifact", "legendary", "veryRare", "rare", "uncommon", "common"] as const
  ).map((rarity) => ({ ...base[0], rarity }));
  for (const [level, rarity] of [
    [1, "common"],
    [3, "uncommon"],
    [5, "rare"],
    [11, "veryRare"],
    [17, "legendary"],
    [20, "legendary"],
  ] as const)
    expect(chooseReward(items, level, () => 0).rarity).toBe(rarity);
});
