import { it, expect } from "vitest";
import { sheet, initial, type Character } from "../src/rules";
import {
  base,
  starter,
  penalties,
  proficiency,
  heroAttacks,
  geared,
} from "../src/equipment";
const hero: Character = {
  id: "hero",
  ...sheet({ ...initial, classId: "wizard" }, [7, 17, 14, 15, 12, 10]),
};
it("броня отделяет владение, требование Силы и шум, а разрешение не изменяет формулу КД", () => {
  const b = starter(hero);
  b.equipped = ["plate"];
  expect(penalties(hero, b, base)).toEqual({
    attack: true,
    blocked: true,
    speed: 20,
    stealth: true,
  });
  expect(penalties({ ...hero, race: "dwarf" }, b, base).speed).toBe(25);
  expect(penalties({ ...hero, classId: "fighter" }, b, base).blocked).toBe(
    false,
  );
  b.waivers = ["plate"];
  expect(penalties(hero, b, base)).toEqual({
    attack: false,
    blocked: false,
    speed: 30,
    stealth: false,
  });
  expect(geared(hero, b, base).ac).toBe(18);
  b.equipped = ["halfplate", "shield"];
  expect(geared(hero, b, base).ac).toBe(19);
  expect(penalties({ ...hero, classId: "cleric" }, b, base).blocked).toBe(
    false,
  );
  expect(penalties(hero, b, base).blocked).toBe(true);
});
it("владение меняет попадание, но не урон. Учитываются размер, раса и авторское оружие", () => {
  const b = starter(hero);
  b.equipped = ["longbow"];
  const bow = base.find((v) => v.id === "longbow")!;
  expect(proficiency({ ...hero, race: "halfling" }, b, bow).heavy).toBe(true);
  const attack = heroAttacks(hero, b, base)[0];
  expect(attack.bonus).toBe(4);
  const elf = heroAttacks({ ...hero, race: "elf" }, b, base)[0];
  expect(elf.bonus).toBe(6);
  expect(elf.formula).toBe(attack.formula);
  const cleric: Character = { ...hero, classId: "cleric" };
  expect(
    proficiency(cleric, b, { ...bow, id: "custom", training: "simple" })
      .trained,
  ).toBe(true);
  expect(
    proficiency(cleric, b, { ...bow, id: "custom", training: "martial" })
      .trained,
  ).toBe(false);
  b.waivers = ["longbow"];
  expect(heroAttacks(hero, b, base)[0]).toEqual(elf);
});
