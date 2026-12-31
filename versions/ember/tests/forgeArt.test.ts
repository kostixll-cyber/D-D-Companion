import { it, expect } from "vitest";
import { drawIcon, drawWeapon } from "../src/forgeArt";
import { models, preset, compatible } from "../src/forge";
import { rarityGem, rarities, type Rarity } from "../src/rarity";
import { base } from "../src/equipment";
it("Кузница рисует узнаваемые модели во всех шести редкостях и возвращает точку свечения", () => {
  const signatures = new Set<string>();
  for (const model in models) {
    const item = base.find((i) => compatible(i, model))!;
    const grades = new Set<string>();
    for (const rank of Object.keys(rarities) as Rarity[]) {
      const value = { ...item, rarity: rank, forge: preset(model, rank) };
      let img = "";
      const ctx = {
        fillStyle: "",
        save() {},
        restore() {},
        fillRect(x: number, y: number, w: number, h: number) {
          if (
            ![x, y, w, h].every(Number.isInteger) ||
            x < 0 ||
            y < 0 ||
            x + w > 48 ||
            y + h > 48
          )
            throw Error(model);
          img += this.fillStyle + ";" + x + "," + y + "," + w + ";";
        },
      };
      drawIcon(ctx as unknown as CanvasRenderingContext2D, value, 48);
      expect(img.length).toBeGreaterThan(200);
      if (rank !== "common") expect(img, model).toContain(rarityGem[rank]);
      grades.add(img);
      if (rank === "common") signatures.add(img);
      if (item.kind === "weapon") {
        const mock = { ...ctx, fillRect() {} };
        const spark = drawWeapon(
          mock as unknown as CanvasRenderingContext2D,
          value,
          57,
          198,
          3,
        );
        expect(spark.x).toBeGreaterThan(0);
        expect(spark.y).toBeGreaterThan(0);
        expect(spark.y).toBeLessThan(66);
      }
    }
    expect(grades.size, model).toBe(6);
  }
  expect(signatures.size).toBe(Object.keys(models).length);
});
