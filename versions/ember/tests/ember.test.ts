import { it, expect } from "vitest";
import { base } from "../src/equipment";
import { family, models, preset } from "../src/forge";
import { drawWeapon } from "../src/forgeArt";
import { ancestry, defaults, physiqueOf } from "../src/portraitStyle";
import { rig } from "../src/emberRig";

const get = (id: string) => base.find((i) => i.id === id)!;
it("Опущенные клинки сохраняют хват и точку эффекта на самом лезвии", () => {
  for (const id of Object.keys(models).filter((id) => family(id) === "blade")) {
    for (const rarity of ["common", "artifact"] as const) {
      const item = { ...get("longsword"), rarity, forge: preset(id, rarity, 0, "elf") };
      const runs: number[][] = [];
      const ctx = {
        save() {},
        restore() {},
        fillRect(x: number, y: number, w: number) {
          runs.push([x, y, w]);
        },
      };
      const point = drawWeapon(ctx as unknown as CanvasRenderingContext2D, item, 0, 0, 2, true);
      expect(point.x).toBeGreaterThan(7);
      expect(
        runs.some(([x, y, w]) => x <= 2 * point.x && 2 * point.x < x + w && Math.abs(y - 2 * point.y) < 1),
        id,
      ).toBe(true);
    }
  }
});
it("В одной руке нельзя одновременно показать щит и огонь", () => {
  for (const race of ancestry) {
    const look = defaults({ race, classId: "wizard" });
    const body = (ids: string[]) => rig(race, physiqueOf(look), ids.map(get), [], look);
    expect(body([]).fire).toBe(true);
    expect(body(["shield"]).fire).toBe(false);
    expect(body(["greatsword"]).fire).toBe(false);
    expect(body(["longbow"]).drawBow).toBe(true);
    expect(body(["longbow"]).fire).toBe(false);
  }
});
it("Комплекция меняет плечи и талию, сохраняет рост, а фантазия не меняет снаряжение", () => {
  for (const race of ancestry)
    for (const sex of ["male", "female"] as const) {
      const worn = [get("plate"), get("longsword")];
      const figures = (["slim", "regular", "strong"] as const).map((build) =>
        rig(race, { sex, build, fantasy: false }, worn, []),
      );
      expect(new Set(figures.map((f) => f.height)).size).toBe(1);
      for (const key of ["waist", "shoulder"] as const) {
        expect(figures[0][key]).toBeLessThan(figures[1][key]);
        expect(figures[1][key]).toBeLessThan(figures[2][key]);
      }
      const other = rig(race, { sex, fantasy: true }, worn, []);
      expect(other.weapon).toBe(worn[1]);
      expect(other.armor).toBe(worn[0]);
      expect(other.f).toEqual(figures[1].f);
    }
});
