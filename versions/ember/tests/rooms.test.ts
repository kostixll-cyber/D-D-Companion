import { randomUUID } from "node:crypto";
import { io } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../server/app";
import { initial, type Character } from "../src/rules";

describe.sequential("Кампании, заявки и состав комнаты", () => {
  let app: Awaited<ReturnType<typeof createApp>>;
  let base: string;
  beforeAll(async () => {
    app = await createApp();
    base = await app.listen({ port: 0, host: "127.0.0.1" });
  }, 30_000);
  afterAll(async () => {
    await app?.close();
  });

  function request(path: string, cookie: string, payload?: object) {
    return app.inject({
      method: payload ? "POST" : "GET",
      url: "/api/" + path,
      headers: cookie ? { cookie } : {},
      payload,
    });
  }
  type Response = Awaited<ReturnType<typeof request>>;
  function ok(res: Response) {
    expect(res.statusCode, res.body).toBe(200);
    return res.json();
  }
  function denied(res: Response) {
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
    expect(res.statusCode).toBeLessThan(500);
  }

  async function account(login: string) {
    const res = await request("register", "", {
      firstName: "Елена",
      lastName: "Рыбакова",
      gender: "female",
      login,
      password: "Adventurer123",
      confirm: "Adventurer123",
    });
    const userId: string = ok(res).user.id;
    const session = res.cookies.find((c) => c.httpOnly)!;
    const cookie = session.name + "=" + session.value;
    const post = (payload: object) => request("rooms", cookie, payload);
    return {
      userId,
      cookie,
      async hero(firstName = "Эрик"): Promise<Character> {
        const { revision } = ok(await request("draft", cookie, {})).draft;
        const body = { ...initial, revision, firstName, lastName: "Стальной" };
        return ok(await request("characters", cookie, body)).characters[0];
      },
      async create(isPrivate = true) {
        return ok(
          await post({
            action: "create",
            name: "Пепельный перевал",
            private: isPrivate,
          }),
        );
      },
      async list() {
        return ok(await request("rooms", cookie)).rooms;
      },
      inRoom(roomId: string) {
        return (action: string, data = {}) => post({ roomId, action, ...data });
      },
    };
  }

  it("скрывает приватные комнаты из поиска, обновляет публичный список и проверяет права мастера", async () => {
    const gm = await account("gm1");
    const outsider = await account("guest1");
    const hidden = await gm.create();
    const open = await gm.create(false);
    expect(hidden.id).toMatch(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i);
    expect(open.id).not.toBe(hidden.id);
    expect(await gm.list()).toEqual(
      expect.arrayContaining(
        [hidden, open].map(({ id }) =>
          expect.objectContaining({ id, role: "master" }),
        ),
      ),
    );
    const publicEntry = expect.objectContaining({
      id: open.id,
      role: "public",
    });
    expect(await outsider.list()).toContainEqual(publicEntry);
    expect(await outsider.list()).not.toContainEqual(
      expect.objectContaining({ id: hidden.id }),
    );
    denied(await request("rooms", ""));
    denied(await outsider.inRoom(open.id)("privacy", { private: true }));
    ok(await gm.inRoom(open.id)("privacy", { private: true }));
    expect(await outsider.list()).not.toContainEqual(
      expect.objectContaining({ id: open.id }),
    );
  });

  it("обрабатывает повторную заявку один раз и закрывает доступ после отказа либо отзыва", async () => {
    const gm = await account("gm2");
    const applicant = await account("guest2");
    const player = await account("player2");
    const { id } = await gm.create();
    const master = gm.inRoom(id);
    const guest = applicant.inRoom(id);
    const act = player.inRoom(id);
    const { userId } = player;
    const hero = await player.hero();
    const characterId = hero.id;
    denied(await guest("join", { characterId }));
    expect(ok(await act("join", { characterId })).status).toBe("pending");
    ok(await act("join", { characterId }));
    expect(ok(await master("read")).requests).toMatchObject([
      { userId, character: { id: characterId } },
    ]);
    denied(await act("approve", { userId }));
    ok(await guest("join", { characterId: (await applicant.hero()).id }));
    expect(ok(await guest("read"))).toMatchObject({
      status: "pending",
      requests: [],
      members: [],
      events: [],
    });
    ok(await master("approve", { userId }));
    expect(ok(await act("read"))).toMatchObject({
      status: "active",
      requests: [],
      members: [{ userId, active: true }],
    });
    ok(await master("reject", { userId: applicant.userId }));
    expect(ok(await guest("read"))).toMatchObject({
      status: "rejected",
      members: [],
      requests: [],
      events: [],
    });
    ok(await master("revoke", { userId }));
    expect(ok(await act("read"))).toMatchObject({
      status: "revoked",
      members: [],
      requests: [],
      events: [],
    });
    denied(await act("join", { characterId }));
  });

  it("привязывает героя при публичном входе и сохраняет карточку при выходе", async () => {
    const gm = await account("gm3");
    const player = await account("player3");
    const hero = await player.hero();
    const other = await player.hero("Клара");
    const { id } = await gm.create(false);
    const act = player.inRoom(id);
    const profile = { userId: player.userId, character: { id: hero.id } };
    const joined = ok(await act("join", { characterId: hero.id }));
    expect(joined).toMatchObject({
      status: "active",
      members: [{ ...profile, active: true }],
    });
    const change = ok(await act("join", { characterId: other.id }));
    expect(change).toMatchObject({
      pendingCharacterId: other.id,
      members: [profile],
    });
    const master = gm.inRoom(id);
    const userId = player.userId;
    expect(ok(await master("read")).requests).toMatchObject([
      { userId, character: { id: other.id } },
    ]);
    ok(await master("reject", { userId }));
    ok(await act("leave"));
    expect(ok(await gm.inRoom(id)("read")).members).toMatchObject([
      { ...profile, active: false },
    ]);
    expect(ok(await act("join"))).toMatchObject({
      status: "active",
      members: [{ ...profile, active: true }],
    });
    ok(await act("join", { characterId: other.id }));
    denied(await master("approve", { userId, characterId: hero.id }));
    ok(await master("approve", { userId, characterId: other.id }));
    denied(
      await master("hp", {
        userId,
        characterId: hero.id,
        id: randomUUID(),
        delta: -2,
      }),
    );
    expect(ok(await act("read")).members).toMatchObject([
      { userId, character: { id: other.id }, hp: other.hp },
    ]);
  });

  it("меняет здоровье только у мастера, защищает журнал от повторов и разделяет кампании", async () => {
    const gm = await account("gm4");
    const player = await account("player4");
    const outsider = await account("guest4");
    const hero = await player.hero();
    const { userId } = player;
    const room = await gm.create(false);
    const second = await gm.create(false);
    const master = gm.inRoom(room.id);
    const act = player.inRoom(room.id);
    const other = player.inRoom(second.id);
    const join = { characterId: hero.id };
    const start = ok(await act("join", join));
    denied(await other("join", join));
    const damage = { userId, delta: -2, id: randomUUID() };
    denied(await act("hp", damage));
    denied(await outsider.inRoom(room.id)("hp", damage));
    denied(await master("hp", { ...damage, delta: 0 }));
    expect(ok(await master("read")).events).toEqual(start.events);
    const results = await Promise.all([
      master("hp", damage),
      master("hp", damage),
    ]);
    results.forEach(ok);
    const after = ok(await act("read"));
    expect(after.members[0].hp).toBe(hero.hp - 2);
    expect(after.events).toHaveLength(start.events.length + 1);
    expect(ok(await outsider.inRoom(room.id)("read"))).toMatchObject({
      members: [],
      events: [],
      requests: [],
    });
    ok(await act("leave"));
    expect(ok(await other("join", join)).members[0].hp).toBe(hero.hp);
    ok(await other("leave"));
    expect(ok(await act("join")).members[0].hp).toBe(hero.hp - 2);
    ok(await master("hp", { userId, id: randomUUID(), delta: 999 }));
    expect(ok(await act("read")).members[0].hp).toBe(hero.hp);
  });

  it("одобряет доступ без двойной активации занятого героя", async () => {
    const gm = await account("gm6");
    const player = await account("player6");
    const hero = await player.hero();
    const first = player.inRoom((await gm.create(false)).id);
    const { id } = await gm.create();
    const second = player.inRoom(id);
    const join = { characterId: hero.id };
    ok(await first("join", join));
    ok(await second("join", join));
    ok(await gm.inRoom(id)("approve", { userId: player.userId }));
    expect(ok(await second("read")).status).toBe("inactive");
    expect(ok(await first("heartbeat")).active).toBe(true);
    denied(await second("join"));
    ok(await first("leave"));
    expect(ok(await second("join")).status).toBe("active");
  });

  it("доставляет уведомление участнику без пересылки содержимого комнаты", async () => {
    const gm = await account("gm5");
    const player = await account("player5");
    const hero = await player.hero();
    const { id } = await gm.create(false);
    const act = player.inRoom(id);
    ok(await act("join", { characterId: hero.id }));
    const socket = io(base + "/rooms", {
      extraHeaders: { Cookie: player.cookie },
      autoConnect: false,
      reconnection: false,
    });
    try {
      await new Promise<void>((resolve, reject) => {
        socket.once("connect", resolve);
        socket.once("connect_error", reject);
        socket.connect();
      });
      const notice = new Promise<unknown[]>((resolve) => {
        socket.once("refresh", (...args) => resolve(args));
      });
      ok(
        await gm.inRoom(id)("hp", {
          userId: player.userId,
          id: randomUUID(),
          delta: -1,
        }),
      );
      expect(await notice).toEqual([]);
      expect(ok(await act("read")).members[0].hp).toBe(hero.hp - 1);
    } finally {
      socket.disconnect();
    }
  });
});
