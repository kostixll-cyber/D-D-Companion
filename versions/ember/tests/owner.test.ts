import { it, expect } from "vitest";
import { createApp } from "../server/app";
import { sheet, initial } from "../src/rules";

it("Только одно приглашение владельца может быть использовано", async () => {
  const invite = crypto.randomUUID();
  const app = await createApp(undefined, undefined, { invite });
  const register = (login: string, token?: string) =>
    app.inject({
      method: "POST",
      url: "/api/register",
      payload: {
        firstName: "Анна",
        lastName: "Иванова",
        login,
        gender: "female",
        password: "ExampleTest1",
        confirm: "ExampleTest1",
        invite: token,
        admin: true,
      },
    });
  try {
    expect((await register("first")).json().user.admin).toBe(false);
    expect((await register("owner", "wrong")).statusCode).toBe(403);
    expect((await register("owner", invite)).json().user.admin).toBe(true);
    expect((await register("another", invite)).statusCode).toBe(409);
  } finally {
    await app.close();
  }
}, 30000);

it("Применяет расовые бонусы, доспехи и модификаторы", () => {
  const rolls = [14, 16, 12, 10, 9, 8];
  const warrior = sheet(initial, rolls);
  expect(warrior).toMatchObject({
    ac: 18,
    hp: 11,
    values: [15, 17, 13, 11, 10, 9],
  });
  expect(warrior.attacks[0]).toContain("к20+4 / 1к8+2");
  expect(
    sheet({ ...initial, classId: "wizard", race: "elf" }, rolls),
  ).toMatchObject({ hp: 7, ac: 14 });
  expect(
    sheet({ ...initial, classId: "cleric", race: "dwarf" }, rolls),
  ).toMatchObject({ hp: 11, ac: 18 });
  expect(
    sheet({ ...initial, classId: "rogue", race: "halfling" }, rolls),
  ).toMatchObject({ hp: 9, ac: 15 });
});
