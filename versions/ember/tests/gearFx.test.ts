import { it, expect } from "vitest";
import { custom } from "../server/economy";
import { base, starter } from "../src/equipment";
import { sheet, initial } from "../src/rules";
import { compareGear } from "../src/GearComparison";
import { rarity } from "../src/rarity";
import { heroState } from "../src/heroState";
import type { Battle } from "../src/battle";

const hero = { id: "hero", ...sheet(initial, [15, 11, 14, 14, 12, 10]) };
const find = (id: string) => base.find((i) => i.id === id)!;
it("Фигура отражает только текущий бой героя и пометки мастера", () => {
  const member = {
    character: hero,
    bag: starter(hero),
    active: true,
    userId: "u",
    hp: hero.hp,
    wallet: { cp: 0, gp: 0, pp: 0, sp: 0, ep: 0 },
  };
  const room = {
    battles: [
      { phase: "done", fighters: [{ id: "hero", hp: 0, dead: true }] },
      { phase: "active", fighters: [{ id: "hero", hp: 2, prone: true }] },
    ] as Battle[],
    desk: {
      conditions: { hero: ["Отравлен", "Горит"], other: ["Парализован"] },
    },
  };
  expect(heroState(member, room)).toMatchObject({
    dead: false,
    hurt: true,
    poisoned: true,
    burning: true,
    frozen: false,
  });
  expect(heroState(member, room).labels).toContain("Сбит с ног");
  expect(
    heroState({ ...member, hp: 0, dead: true }, { battles: [] }),
  ).toMatchObject({ dead: true, hurt: false, labels: "Погиб" });
});
it("Сравнение учитывает снятие щита, занятые руки и средний урон без изменения рюкзака", () => {
  const bag = starter(hero);
  const initialBag = structuredClone(bag);
  const result = compareGear({
    hero,
    bag,
    catalog: base,
    item: find("longbow"),
  });
  expect(result.replaced).toEqual([find("shield"), find("longsword")]);
  expect(result.rows).toEqual([
    { label: "КД", from: 18, to: 16, diff: -2 },
    { label: "Атака", from: "+5", to: "+3", diff: -2 },
    { label: "Урон", from: "1к8+3", to: "1к8+1", diff: -2 },
  ]);
  expect(bag).toEqual(initialBag);
  bag.equipped = ["longbow"];
  expect(
    compareGear({ hero, bag, catalog: base, item: find("shield") }).rows,
  ).toContainEqual({ label: "Урон", from: "1к8+1", to: "4", diff: -1.5 });
});
it("Снятие брони возвращает доспехи мага, проверяются штрафы и разрешения", () => {
  const bag = { ...starter(hero), mageArmor: true, equipped: ["plate"] };
  const args = {
    hero: { ...hero, classId: "wizard" as const },
    bag,
    catalog: base,
    item: find("plate"),
  };
  expect(compareGear(args).rows[0]).toEqual({
    label: "КД",
    from: 18,
    to: 14,
    diff: -4,
  });
  expect(compareGear(args).effects).toContain("Магия доступна");
  expect(
    compareGear({ ...args, bag: { ...bag, waivers: ["plate"] } }).effects,
  ).toEqual([]);
});
it("Сервер принимает только известные редкости, прежние предметы работают без миграции", () => {
  const sword = find("longsword");
  expect(rarity(sword)).toBe("common");
  expect(rarity(find("supreme"))).toBe("veryRare");
  expect(rarity({ ...sword, name: "Меч +2" })).toBe("rare");
  expect(rarity({ ...sword, name: "Меч +2", rarity: "common" })).toBe("common");
  expect(rarity(custom({ ...sword, rarity: "legendary" }, "Набор"))).toBe(
    "legendary",
  );
  expect(() =>
    custom({ ...sword, rarity: "constructor" as never }, "Набор"),
  ).toThrow("редкость");
});
