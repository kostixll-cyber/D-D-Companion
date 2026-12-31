import { expect, it } from "vitest";
import {
  ancestry,
  defaults,
  fitLook,
  parseLook,
  lookCode,
  embedStyle,
  jobs,
  outfit,
  readStyle,
  shuffled,
  settings,
} from "../src/portraitStyle";
const image = btoa("\xff\xd8\xff\xe0demo\xff\xd9");
it("Перенос в аватарку сохраняет внешность и учитывает лист героя", () => {
  // Dropping one digit leaves a valid legacy length. Hair 11 cannot be
  // mistaken for an eye colour after that shift.
  const original = {
    ...defaults({ race: "elf", classId: "wizard" }),
    hair: 11,
  };
  const code = lookCode(original);
  expect(parseLook(code)).toEqual(original);
  expect(parseLook("z" + code.slice(1))).toBeUndefined();
  expect(parseLook(code.slice(1))).toBeUndefined();
  expect(parseLook(code.slice(2))).toBeUndefined();
  expect(parseLook(code + "x")).toBeUndefined();
  expect(fitLook(original, { race: "human", classId: "fighter" })).toEqual({
    ...original,
    race: 0,
    job: 0,
  });
});
const decode = (s: string) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
it("Форма лица хранится последним индексом, прежние образы открываются с овалом", () => {
  const hero = { race: "elf", classId: "wizard" } as const;
  const base = {
    ...defaults(hero),
    hair: 11,
    sex: 1,
    build: 2,
    frame: 1,
    garb: 1,
  };
  const previous = "12001b4000101010211";
  expect(parseLook(previous)).toEqual(base);
  const body =
    "MDPX2" +
    String.fromCharCode(...Array.from(previous, (c) => parseInt(c, 36)));
  const jpeg = (payload: string) =>
    decode(
      btoa(
        "\xff\xd8\xff\xfe\x00" +
          String.fromCharCode(payload.length + 2) +
          payload +
          "\xff\xd9",
      ),
    );
  expect(readStyle(jpeg(body), hero)).toEqual(base);
  expect(readStyle(jpeg(body + "\x01"), hero)).toBeNull();
  expect(readStyle(jpeg(body.replace("2", "3") + "\xff"), hero)).toBeNull();
  expect(parseLook(previous + settings.face.length)).toBeUndefined();
  for (const face of settings.face.keys()) {
    const look = { ...base, face };
    expect(lookCode(look)).toBe(previous + face);
    expect(parseLook(lookCode(look))).toEqual(look);
    expect(readStyle(decode(embedStyle(image, look)), hero)).toEqual(look);
  }
});
it("Индексы причёсок одинаковы в ссылках и сохранённых аватарках", () => {
  const hero = { race: "elf", classId: "fighter" } as const;
  // The six original indexes are part of the persisted portrait format.
  expect(settings.hair.slice(0, 12)).toEqual([
    "Прядь",
    "Каре",
    "Коса",
    "Кудри",
    "Хвост",
    "Без волос",
    "Ирокез",
    "Эльфийские косы",
    "Афро",
    "Высокий пучок",
    "Эльфийский каскад",
    "Дреды",
  ]);
  for (const hair of settings.hair.keys()) {
    const look = { ...defaults(hero), hair };
    const code = lookCode(look);
    expect(code[5]).toBe(hair.toString(36));
    expect(parseLook(code)).toEqual(look);
    expect(readStyle(decode(embedStyle(image, look)), hero)).toEqual(look);
  }
});
it("Старые ссылки и аватарки открываются с прежней внешностью", () => {
  const hero = { race: "elf", classId: "wizard" } as const;
  const look = defaults(hero);
  const code = lookCode(look).slice(0, 14);
  expect(parseLook(code)).toEqual(look);
  const legacy =
    "MDPX1" + String.fromCharCode(...Array.from(code, (c) => parseInt(c, 36)));
  const data = decode(
    btoa(
      "\xff\xd8\xff\xfe\x00" +
        String.fromCharCode(legacy.length + 2) +
        legacy +
        "\xff\xd9",
    ),
  );
  expect(readStyle(data, hero)).toEqual(look);
  expect(
    readStyle(data, {
      ...hero,
      physique: { sex: "female", fantasy: true, build: "strong" },
    }),
  ).toEqual({ ...look, sex: 1, fantasy: 1, build: 2 });
});
it("Случайный образ сохраняет выбор комплекции, кадра и взрослого режима", () => {
  const hero = { race: "human", classId: "fighter" } as const;
  const body = { sex: 1, build: 2, fantasy: 0, frame: 1 };
  const look = { ...defaults(hero), ...body, garb: 1 };
  expect(shuffled(look, true)).toMatchObject(body);
  expect(readStyle(decode(embedStyle(image, look)), hero)).toEqual(look);
  expect(parseLook(lookCode(look))).toEqual(look);
});
it("Внешность сохраняется в JPEG для каждой расы и каждого стиля", () => {
  for (const race of ancestry)
    for (const classId of jobs) {
      const hero = { race, classId };
      const look = defaults(hero);
      for (const style of [0, 1, 2]) {
        const variant = { ...look, ...outfit(look.job, style) };
        const data = embedStyle(image, variant);
        expect(data.startsWith("/9j/")).toBe(true);
        expect(readStyle(decode(data), hero)).toEqual(variant);
      }
      const mixed = shuffled(look, false);
      expect([mixed.race, mixed.job]).toEqual([look.race, look.job]);
    }
});
it("Фото, чужая раса, обрыв и недопустимый индекс не подменяют настройки", () => {
  const hero = { race: "elf", classId: "wizard" } as const;
  const data = decode(embedStyle(image, defaults(hero)));
  expect(readStyle(decode(image), hero)).toBeNull();
  expect(readStyle(data, { ...hero, race: "dwarf" })).toBeNull();
  expect(readStyle(data, { ...hero, classId: "cleric" })).toBeNull();
  expect(readStyle(data.slice(0, 12), hero)).toBeNull();
  data[11] = settings.race.length;
  expect(readStyle(data, hero)).toBeNull();
});
