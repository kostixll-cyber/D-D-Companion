import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createApp } from "../server/app";
import { starter } from "../src/equipment";
import type { Room } from "../src/rooms";
import { initial, type Character } from "../src/rules";

type User = { cookie: string; uid: string };
let app: Awaited<ReturnType<typeof createApp>>;
let gm: User, player: User, ally: User;

function request(path: string, cookie: string, payload?: object) {
  return app.inject({
    method: payload ? "POST" : "GET",
    url: "/api/" + path,
    headers: { cookie },
    payload,
  });
}
type Response = Awaited<ReturnType<typeof request>>;
function ok(res: Response) {
  expect(res.statusCode, res.body.slice(0, 200)).toBe(200);
  return res.json();
}
function denied(res: Response) {
  expect(res.statusCode).toBeGreaterThanOrEqual(400);
  expect(res.statusCode).toBeLessThan(500);
}
async function signup(login: string) {
  const res = await request("register", "", {
    login,
    firstName: "Антон",
    lastName: "Иванов",
    gender: "male",
    password: "Player-2026",
    confirm: "Player-2026",
  });
  const uid = ok(res).user.id;
  const session = res.cookies.find((c) => c.httpOnly)!;
  return { uid, cookie: session.name + "=" + session.value };
}
async function fighter(user: User, firstName: string): Promise<Character> {
  const { draft } = ok(await request("draft", user.cookie, {}));
  return ok(
    await request("characters", user.cookie, {
      ...initial,
      revision: draft.revision,
      firstName,
      lastName: "Стальной",
    }),
  ).characters[0];
}
function heroFrom(res: Response, id: string): Character {
  return ok(res).characters.find((h: Character) => h.id === id);
}
function change(id: string, op: "equip" | "unequip") {
  return request("character", player.cookie, { id, op, item: "shield" }).then(
    (res) => heroFrom(res, id),
  );
}
async function room() {
  const { id: roomId } = ok(
    await request("rooms", gm.cookie, {
      action: "create",
      name: "Оружейная",
      private: false,
    }),
  );
  return (user: User, action: string, data = {}) =>
    request("rooms", user.cookie, {
      roomId,
      action,
      id: randomUUID(),
      ...data,
    });
}
function member(room: Room) {
  return room.members.find((m) => m.userId === player.uid)!;
}

beforeAll(async () => {
  app = await createApp();
  gm = await signup("armorer");
  player = await signup("knight");
  ally = await signup("squire");
}, 40_000);
afterAll(async () => {
  await app?.close();
});

it("сохраняет личный выбор и КД без изменения стартовых вещей", async () => {
  const hero = await fighter(player, "Иван");
  const before = starter(hero);
  expect(before.equipped).toContain("shield");
  for (const op of ["unequip", "equip"] as const) {
    const changed = await change(hero.id, op);
    expect(changed.ac).toBe(op === "equip" ? 18 : 16);
    expect(changed.loadout).toEqual(expect.any(Array));
    expect(changed.loadout!.includes("shield")).toBe(op === "equip");
    const saved = heroFrom(await request("me", player.cookie), hero.id);
    expect(saved.loadout).toEqual(changed.loadout);
    expect(saved.ac).toBe(changed.ac);
    expect(saved.items).toEqual(hero.items);
    expect(starter(saved)).toMatchObject({
      equipped: changed.loadout,
      items: before.items,
      original: before.original,
    });
  }
});

it("отклоняет чужого героя, неизвестные, отсутствующие и ненадеваемые вещи", async () => {
  const hero = await fighter(player, "Пётр");
  const id = hero.id;
  expect(starter(hero).items.explorer).toBe(1);
  denied(
    await request("character", ally.cookie, {
      id,
      op: "unequip",
      item: "shield",
    }),
  );
  for (const item of ["unknown", "plate", "explorer", undefined]) {
    denied(
      await request("character", player.cookie, { id, op: "equip", item }),
    );
  }
  const saved = heroFrom(await request("me", player.cookie), id);
  expect(saved.ac).toBe(hero.ac);
  expect(starter(saved)).toEqual(starter(hero));
});

it("берёт личный комплект при первом входе и сохраняет отдельный комплект каждой комнаты", async () => {
  const hero = await fighter(player, "Лев");
  const first = await room();
  const join = { characterId: hero.id };
  ok(await first(player, "join", join));
  ok(await first(player, "leave"));
  const changed = await change(hero.id, "unequip");
  const second = await room();
  const newcomer = member(ok(await second(player, "join", join)));
  expect(newcomer.bag.equipped).toEqual(changed.loadout);
  expect(newcomer.bag.items).toEqual(starter(hero).items);
  expect(newcomer.character.ac).toBe(16);
  ok(await second(player, "leave"));
  const returning = member(ok(await first(player, "join", join)));
  expect(returning.bag.equipped).toContain("shield");
  expect(returning.character.ac).toBe(18);
  ok(await first(player, "leave"));
});

it("позволяет неактивному участнику переодеться без входа, но запрещает расход и передачу", async () => {
  const hero = await fighter(player, "Марк");
  const other = await fighter(ally, "Глеб");
  const send = await room();
  ok(await send(player, "join", { characterId: hero.id }));
  ok(await send(ally, "join", { characterId: other.id }));
  ok(
    await send(gm, "economy", {
      op: "grant",
      userId: player.uid,
      item: "antitoxin",
      qty: 1,
      reason: "Поход",
    }),
  );
  ok(await send(player, "leave"));
  const act = (op: string, extra = {}) =>
    send(player, "economy", { actorId: hero.id, item: "shield", op, ...extra });
  denied(await act("unequip", { actorId: other.id }));
  ok(await act("unequip"));
  const state = ok(await send(player, "read"));
  expect(state.status).toBe("inactive");
  expect(member(state).bag.equipped).not.toContain("shield");
  expect(member(state).character.ac).toBe(16);
  const personal = heroFrom(await request("me", player.cookie), hero.id);
  expect(starter(personal).equipped).toContain("shield");
  expect(starter(personal).items.antitoxin).toBeUndefined();
  for (const op of ["transfer", "use"]) {
    denied(await act(op, { item: "antitoxin", qty: 1, userId: ally.uid }));
  }
  ok(await act("equip"));
  const after = member(ok(await send(gm, "read")));
  expect(after.active).toBe(false);
  expect(after.bag.equipped).toContain("shield");
  expect(after.bag.items.antitoxin).toBe(1);
  expect(after.character.ac).toBe(18);
});
