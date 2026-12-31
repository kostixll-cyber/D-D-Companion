import { beforeAll, afterAll, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { initial } from "../src/rules";
import { createApp } from "../server/app";
let app: Awaited<ReturnType<typeof createApp>>,
  roomId: string,
  gm: User,
  a: User,
  b: User,
  guest: User;
type User = { cookie: string; uid: string; hero: string };
async function request(
  path: string,
  cookie: string,
  payload: object,
  status = 200,
) {
  const result = await app.inject({
    method: "POST",
    url: "/api/" + path,
    headers: { cookie },
    payload,
  });
  expect(result.statusCode, result.body.slice(0, 200)).toBe(status);
  return result;
}
async function cmd(u: User, action: string, extra: object = {}, status = 200) {
  return (
    await request("rooms", u.cookie, { roomId, action, ...extra }, status)
  ).json();
}
async function signup(login: string, join = false) {
  const res = await request("register", "", {
    login,
    firstName: "Антон",
    lastName: "Иванов",
    gender: "male",
    password: "Player-2026",
    confirm: "Player-2026",
  });
  const c = res.cookies.find((c) => c.httpOnly)!;
  const user = {
    cookie: c.name + "=" + c.value,
    uid: res.json().user.id,
    hero: "",
  };
  if (join) {
    const { draft } = (await request("draft", user.cookie, {})).json();
    const { characters } = (
      await request("characters", user.cookie, {
        ...initial,
        firstName: "Иван",
        lastName: "Стальной",
        revision: draft.revision,
      })
    ).json();
    user.hero = characters[0].id;
    await cmd(user, "join", { characterId: user.hero });
  }
  return user;
}
beforeAll(async () => {
  app = await createApp();
  gm = await signup("gmnotes");
  roomId = (await cmd(gm, "create", { name: "Арка", private: false })).id;
  a = await signup("traveller1", true);
  b = await signup("traveller2", true);
  guest = await signup("observer");
}, 40000);
afterAll(async () => {
  await app?.close();
});
it("дневник закрыт даже для мастера, защищён от перезаписи, не передаётся при обычных обновлениях", async () => {
  const op = { op: "diary", text: "Секрет Алисы", previous: "" };
  expect((await cmd(a, "journal", op)).journal.diary).toBe(op.text);
  await cmd(a, "journal", op, 409);
  await cmd(guest, "journal", op, 403);
  await cmd(
    a,
    "journal",
    { ...op, previous: op.text, text: "x".repeat(6001) },
    400,
  );
  for (const u of [gm, guest, b])
    expect(
      JSON.stringify(await cmd(u, "read", { panel: "journal" })),
    ).not.toContain(op.text);
  expect((await cmd(a, "read")).journal).toBeUndefined();
});
it("общие NPC публикуются только мастером", async () => {
  const npc = {
    id: randomUUID(),
    seed: 123,
    name: "Эрин",
    place: "Рынок",
    notes: "Кузнец",
    attitude: "Дружба",
  };
  await cmd(a, "journal", { op: "npc", npc }, 403);
  await cmd(gm, "journal", { op: "npc", npc });
  expect((await cmd(a, "read", { panel: "journal" })).journal.npcs).toEqual([
    npc,
  ]);
  await cmd(gm, "journal", { op: "removeNpc", id: npc.id });
  expect((await cmd(b, "read", { panel: "journal" })).journal.npcs).toEqual([]);
});
it("следы на карте учитывают переименование и не открывают чужой путь", async () => {
  for (const path of ["Сад", "Тракт"]) {
    await cmd(gm, "place", { op: "save", path });
    await cmd(gm, "place", { op: "move", path, userId: a.uid });
  }
  await cmd(gm, "place", { op: "save", path: "Сад", name: "Парк" });
  expect(
    (await cmd(a, "read", { panel: "journal" })).journal.visited,
  ).toContain("Парк");
  expect(
    (await cmd(b, "read", { panel: "journal" })).journal.visited,
  ).not.toContain("Парк");
});
it("приватные сообщения и результаты бросков не попадают в общую ленту", async () => {
  const msg = { op: "message", text: "Спрятанный ключ", to: a.uid };
  await cmd(b, "desk", msg, 403);
  await cmd(gm, "desk", msg);
  expect((await cmd(a, "read", { panel: "tools" })).desk.messages[0].text).toBe(
    msg.text,
  );
  expect((await cmd(a, "read", { panel: "journal" })).journal.diary).toBe(
    "Секрет Алисы",
  );
  expect(
    JSON.stringify(await cmd(b, "read", { panel: "tools" })),
  ).not.toContain(msg.text);
  await cmd(b, "desk", { op: "secret", formula: "1d20" }, 403);
  const result = await cmd(gm, "desk", { op: "secret", formula: "2d6+3" });
  const roll = result.desk.rolls[0];
  expect(roll.total).toBe(roll.faces[0] + roll.faces[1] + 3);
  expect((await cmd(a, "read", { panel: "tools" })).desk.rolls).toBeUndefined();
  expect(JSON.stringify(result.events)).not.toContain(msg.text);
});
it("при смене голоса учитывается последний вариант, после закрытия изменения недоступны", async () => {
  const open = { op: "open", question: "Куда?", options: ["К морю", "В горы"] };
  await cmd(a, "desk", open, 403);
  const { id } = (await cmd(gm, "desk", open)).desk.poll;
  await cmd(a, "desk", { op: "vote", id, index: 0 });
  const state = (await cmd(a, "desk", { op: "vote", id, index: 1 })).desk.poll;
  expect(state.counts).toEqual([0, 1]);
  expect(state.mine).toBe(1);
  expect((await cmd(b, "read")).desk.poll.votes).toBeUndefined();
  await cmd(gm, "desk", { op: "close", id });
  await cmd(b, "desk", { op: "vote", id, index: 0 }, 409);
});
it("отметки состояний привязаны к герою и не меняют его характеристики", async () => {
  const op = {
    op: "condition",
    label: "Отравлен",
    hero: a.hero,
    enabled: true,
  };
  await cmd(a, "desk", op, 403);
  await cmd(gm, "desk", op);
  expect((await cmd(a, "read")).desk.conditions[a.hero]).toEqual(["Отравлен"]);
  await cmd(gm, "desk", { ...op, enabled: false });
  expect((await cmd(a, "read")).desk.conditions[a.hero]).toBeUndefined();
});
