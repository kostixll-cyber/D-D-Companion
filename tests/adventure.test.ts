import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Adventure } from "../src/Adventure";
import {
  achievements,
  atlas,
  category,
  chapters,
  generateNpc,
  npcLook,
  sessionEvents,
} from "../src/adventureData";
import { settings, type Look } from "../src/portraitStyle";
import type { Room } from "../src/rooms";

const events = [
  "Волк №1 → Ива Лис · Укус · 20+3 против КД 12 · критическое попадание",
  "Ива Лис → Волк №1 · Меч · 20+3 против КД 12 · критическое попадание",
  "Ива Лис → Ива Лис · 5 лечения · Молитва",
  "Ива Лис → Ян Фарн · 0 лечения · Молитва",
  "Ива Лис → Ян Фарн · 5 лечения · Молитва",
  "Ян Фарн · спасбросок от смерти · 20",
  "Поражение · Победа",
  "Победа · На переправе",
  "Завершена проверка · Улики",
  "Ива Лис · выдано Меч × 1",
  "Длительный отдых · день 3",
  "Ива Лис · новый уровень 4",
  "Начало сессии",
].map((text, i) => ({
  text,
  id: String(i),
  at: new Date(i * 1000).toISOString(),
}));
const room = {
  id: "room",
  day: 1,
  events,
  sessions: [],
  role: "player",
  members: [
    {
      userId: "1",
      character: { firstName: "Ива", lastName: "Лис" },
      place: "Город",
    },
    { userId: "2", character: { firstName: "Ян", lastName: "Фарн" } },
  ],
  places: [
    { path: "Город", active: true },
    { path: "Город › Фонтан", active: true },
    { path: "Город › Порт", active: true, description: "Секрет" },
    { path: "Город › Порт › Корабль", active: true },
  ],
  journal: {
    visited: ["Город › Фонтан", "Закрытая локация"],
    npcs: [],
    diary: "",
  },
} as unknown as Room;

describe("Журнал приключений", () => {
  it("скрывает названия и описания неизведанных мест даже в атрибутах карты", () => {
    const render = (room: Room, initialTab?: "npcs") =>
      renderToStaticMarkup(
        createElement(Adventure, {
          room,
          uid: "1",
          initialTab,
          go: () => {},
          send: async () => {},
        }),
      );
    const markup = render(room);
    expect(markup).toContain("Фонтан");
    expect(markup).not.toMatch(/Порт|Секрет|Корабль|Закрытая локация/);
    expect(render(room, "npcs")).not.toContain("Сгенерировать NPC");
    expect(render({ ...room, role: "master" }, "npcs")).toContain(
      "Сгенерировать NPC",
    );
  });
  it("строит карту только из видимых мест и показывает прямые переходы", () => {
    const map = atlas(room, "1");
    expect(map.focus.status).toBe("Вы здесь");
    expect(map.places).toHaveLength(4);
    expect(map.neighbors.map((p) => p.label)).toEqual([
      "Город › Фонтан",
      "Неизведано",
    ]);
    expect(map.neighbors[1].description).toBeUndefined();
    expect(
      atlas({ ...room, role: "master" }, "0").neighbors[1].description,
    ).toBe("Секрет");
    expect(atlas({ ...room, places: [] }, "1").neighbors).toEqual([]);
  });
  it("учитывает только подтверждённые подвиги героев", () => {
    expect(achievements(events, room.members).map((a) => a.event?.id)).toEqual([
      "1",
      "5",
      "7",
    ]);
    expect(
      achievements(
        [events[0], events[2], events[3], events[4], events[6]],
        room.members,
      ),
    ).toEqual([]);
  });
  it("отличает спасение союзника от лечения и самостоятельного подъёма", () => {
    const earned = (text: string) =>
      achievements([{ ...events[0], text }], room.members).map((f) => f.title);
    for (const text of [
      "Ива Лис → Ян Фарн · 5 лечения · Молитва · кости 3 · снова в сознании",
      "Ива Лис → Ян Фарн · Зелье · +6 ОЗ · снова в сознании",
    ])
      expect(earned(text)).toEqual(["Спасение союзника"]);
    expect(
      earned("Ива Лис → Ива Лис · Зелье · +6 ОЗ · снова в сознании"),
    ).toEqual([]);
    expect(earned("Ива Лис → Ян Фарн · Зелье · +6 ОЗ")).toEqual([]);
  });
  it("засчитывает босса только по отдельному слову в названии победного боя", () => {
    const earned = (text: string) =>
      achievements([{ ...events[0], text }], room.members).map((f) => f.title);
    for (const title of ["[Босс] Страж", "Страж — БОСС", "босс"])
      expect(earned("Победа · " + title)).toEqual(["Гроза боссов"]);
    expect(earned("Победа · Босса-нова")).toEqual(["Победители"]);
    expect(earned("Поражение · [Босс] Страж")).toEqual([]);
    expect(earned("Начало боя · Босс")).toEqual([]);
  });
  it("различает типы записей и границы сессии", () => {
    expect(chapters(events)["Бой"]).toEqual(events.slice(0, 8));
    expect(events.slice(7).map(category)).toEqual([
      "Бой",
      "События",
      "Вещи",
      "Отдых",
      "Развитие",
      "Кампания",
    ]);
    expect(
      sessionEvents(events, {
        id: "1",
        summary: "",
        notes: "",
        started: events[2].at,
        ended: events[4].at,
      }),
    ).toEqual(events.slice(2, 5));
  });
  it("оставляет место для заметок после занятия, черты характера и цели NPC", () => {
    const npc = generateNpc();
    expect(npc.notes.split(". ")).toHaveLength(3);
    expect(npc.notes.length).toBeLessThan(250);
  });
  it("создаёт воспроизводимые портреты в пределах палитры", () => {
    for (const seed of [0, 2147483647, generateNpc().seed]) {
      const look = npcLook(seed);
      expect(npcLook(seed)).toEqual(look);
      for (const key of Object.keys(look) as (keyof Look)[])
        expect(settings[key][look[key]]).toBeDefined();
    }
  });
});
