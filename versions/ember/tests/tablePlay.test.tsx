import { it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { initial, sheet, type Character } from "../src/rules";
import { base, starter } from "../src/equipment";
import { spellbook } from "../src/magic";
import { SpellDetail } from "../src/Spellbook";
import type { Room } from "../src/rooms";

const hero: Character = {
  id: "luna",
  ...sheet(
    { ...initial, classId: "cleric", firstName: "Луна" },
    [12, 14, 12, 10, 16, 10],
  ),
};
const bag = starter(hero);

it("напоминает о концентрации у Благословения и не приписывает её лечению", () => {
  const magic = spellbook(hero, bag).spells;
  const detail = (id: string) =>
    renderToStaticMarkup(
      <SpellDetail s={magic.find((s) => s.id === id)!} h={hero} />,
    );
  expect(detail("bless")).toContain("спасбросок Телосложения");
  expect(detail("cure")).not.toContain("Концентрация");
});
import { LiveBattle, nextFighter } from "../src/BattlePanel";
import type { Battle, Fighter } from "../src/battle";
const fighter = {
  id: hero.id,
  name: "Луна",
  user: "uid",
  hp: 7,
  max: 10,
  ac: 16,
  reaction: true,
  attacks: [{ key: "mace", name: "Булава", formula: "1к6+1", bonus: 3 }],
} as Fighter;
const foe = {
  ...fighter,
  user: undefined,
  monster: "goblin",
  id: "enemy",
  name: "Гоблин",
};
const battle = {
  id: "b",
  phase: "active",
  fighters: [
    fighter,
    { ...foe, id: "dead", dead: true },
    { ...foe, id: "sleep", sleep: 1 },
    { ...foe, id: "stable", stable: true },
    { ...fighter, id: "absent", user: "away" },
    foe,
  ],
  index: 0,
  round: 1,
  actions: ["weapon"],
} as Battle;
const room = {
  id: "r",
  role: "player",
  members: [{ userId: "uid", character: hero, bag, active: true, hp: hero.hp }],
  events: [],
  catalog: base,
  battles: [battle],
  potions: [],
} as unknown as Room;

it("очередь пропускает недоступных участников и возвращается к началу", () => {
  expect(nextFighter(battle, room.members)).toBe(foe);
  expect(nextFighter({ ...battle, index: 5 }, room.members)).toBe(fighter);
});
it("дополнительная атака не открывает действия для заклинаний и предметов", () => {
  const content = (actions: string[]) =>
    renderToStaticMarkup(
      <LiveBattle
        room={room}
        b={{ ...battle, actions }}
        book={[]}
        busy={false}
        uid="uid"
        edit={() => {}}
        send={async () => {}}
      />,
    );
  expect(content(["weapon"])).toContain("Бросить на попадание");
  expect(content(["weapon"])).not.toContain("Магия");
  expect(content(["*"])).toContain("Магия");
});
import { TablePlay, tableRoll } from "../src/TablePlay";
it("бросок учитывает помеху снаряжения, отмену преимуществом и кости урона", () => {
  function simulate(formula: string, mode: number, dis = false) {
    const series = [0.99, 0.15];
    return tableRoll(formula, mode, dis, () => series.shift()!);
  }
  expect(simulate("1к20+3", 1)).toBe("Преимущество · 20 / 4 +3 = 23");
  expect(simulate("1к20-2", 0, true)).toBe("Помеха · 20 / 4 -2 = 2");
  expect(simulate("1к20", 1, true)).toBe("Без помехи · 20 = 20");
  expect(simulate("2к6-2", -1)).toBe("6 + 1 -2 = 5");
  expect(simulate("1", 0)).toBe("1");
});
it("вкладка игрока показывает его героя и не предлагает броски наблюдателю", () => {
  const view = (uid: string) =>
    renderToStaticMarkup(
      <TablePlay
        room={{ ...room, battles: [] }}
        uid={uid}
        send={async () => {}}
        go={() => {}}
      />,
    );
  expect(view("uid")).toContain("Луна");
  expect(view("uid")).toContain("КД 18");
  expect(view("guest")).not.toContain("Луна");
});
it("в компактном режиме очередь загружается по запросу, а состояние героя видно сразу", () => {
  const content = renderToStaticMarkup(
    <TablePlay
      room={{
        ...room,
        desk: { conditions: { [hero.id]: ["Концентрация", "Отравлен"] } },
      }}
      uid="uid"
      send={async () => {}}
      go={() => {}}
    />,
  );
  expect(content).toContain("Очередь ходов");
  expect(content).not.toContain('class="unit ');
  expect(content).toContain("КД 16");
  expect(content).toContain("7 / 9 ОЗ");
  expect(content).toContain("При уроне проверьте концентрацию");
  expect(content).toContain("учтите помеху вручную");
});
