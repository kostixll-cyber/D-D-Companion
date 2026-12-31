import { expect, it } from "vitest";
import { base, startingGear } from "../src/equipment";
import { classes } from "../src/rules";
import { paintItem } from "../src/itemSprites";

it("Все предметы каталога имеют разные пиксельные рисунки внутри 24 × 24", () => {
  const drawings = new Set<string>();
  for (const item of base) {
    const cells = new Array<string>(24 * 24).fill("");
    const ctx = {
      fillStyle: "",
      save() {},
      restore() {},
      fillRect(x: number, y: number, w: number, h: number) {
        if (
          ![x, y, w, h].every(Number.isInteger) ||
          x < 0 ||
          y < 0 ||
          x + w > 24 ||
          y + h > 24 ||
          !/^#[a-f0-9]{6}$/i.test(this.fillStyle)
        )
          throw Error(item.name);
        for (let i = y; i < y + h; i++)
          cells.fill(this.fillStyle, i * 24 + x, i * 24 + x + w);
      },
    };
    paintItem(ctx as unknown as CanvasRenderingContext2D, item.id);
    expect(new Set(cells).size, item.id).toBeGreaterThan(3);
    const key = cells.join(",");
    expect(drawings.has(key), item.name).toBe(false);
    drawings.add(key);
  }
});

it("Восемь стартовых комплектов показывают выданное оружие и правильное количество припасов", () => {
  const weapons = {
    fighter: ["longsword", "rapier"],
    rogue: ["rapier", "shortsword"],
    cleric: ["mace", "mace"],
    wizard: ["staff", "dagger"],
  };
  for (const key of Object.keys(weapons) as (keyof typeof weapons)[]) {
    classes[key].kits.forEach((names, index) => {
      const { items, equipped } = startingGear(names);
      expect(Object.keys(items)).toHaveLength(names.length);
      expect(
        equipped.filter(
          (id) => base.find((i) => i.id === id)?.kind === "weapon",
        ),
      ).toEqual([weapons[key][index]]);
      if (key === "rogue")
        expect(items).toMatchObject({ dagger: 2, arrow: 20 });
      if (key === "fighter") expect(items.axe).toBe(2);
      if (key === "cleric") expect(items.bolt).toBe(20);
    });
  }
});
