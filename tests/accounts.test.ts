import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../server/app";

const owner = { login: "owner", password: "Password12345" };
const password = "Adventurer123";
const profile = {
  firstName: "Анна",
  lastName: "Орлова",
  gender: "female",
  password,
  confirm: password,
};
const character = {
  firstName: "Эрик",
  lastName: "Стальной",
  race: "human",
  classId: "fighter",
  kit: 0,
  order: [0, 1, 2, 3, 4, 5],
};

describe.sequential("Аккаунты, персонажи и права администратора", () => {
  let app: Awaited<ReturnType<typeof createApp>>;
  beforeAll(async () => {
    app = await createApp(undefined, undefined, owner);
    await app.ready();
  }, 30_000);
  afterAll(async () => {
    await app?.close();
  });

  function request(path: string, cookie = "", payload?: object) {
    return app.inject({
      method: payload ? "POST" : "GET",
      url: "/api/" + path,
      headers: cookie ? { cookie } : {},
      payload,
    });
  }

  type Response = Awaited<ReturnType<typeof request>>;
  function success(res: Response) {
    expect(res.statusCode, res.body).toBe(200);
    return res.json();
  }
  function rejected(res: Response) {
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
    expect(res.statusCode).toBeLessThan(500);
  }
  function session(res: Response) {
    success(res);
    const cookie = res.cookies.find((c) => c.httpOnly && c.value);
    expect(cookie).toBeDefined();
    return cookie!.name + "=" + cookie!.value;
  }
  function register(login: string) {
    return request("register", "", { ...profile, login });
  }

  it("проверяет регистрацию, уникальность логина и отзыв сессии при выходе", async () => {
    expect((await request("me")).statusCode).toBe(401);
    rejected(await request("draft", "", {}));
    const login = "anna";
    for (const invalid of [
      { login: "aa" },
      { login: "a".repeat(33) },
      { password: "short", confirm: "short" },
      { confirm: "Different12345" },
    ]) {
      rejected(
        await request("register", "", { ...profile, login, ...invalid }),
      );
    }
    const res = await register(login);
    const cookie = session(res);
    expect(res.json()).toMatchObject({
      user: { login, admin: false },
      characters: [],
      draft: null,
    });
    expect(res.body).not.toContain(password);
    rejected(await register(login));
    expect(success(await request("me", cookie))).toEqual(res.json());
    success(await request("logout", cookie, {}));
    expect((await request("me", cookie)).statusCode).toBe(401);
    rejected(await request("login", "", { login, password: "WrongPass12345" }));
    session(await request("login", "", { login, password }));
  });

  it("сохраняет комплекцию в черновике и меняет только её по запросу владельца", async () => {
    const cookie = session(await register("tailor"));
    const other = session(await register("guest"));
    const { revision } = success(await request("draft", cookie, {})).draft;
    const physique = { sex: "male", fantasy: true };
    const data = { ...character, revision, physique };
    rejected(
      await request("save", cookie, {
        ...data,
        physique: { sex: "unknown", fantasy: true },
      }),
    );
    const saved = success(await request("save", cookie, data)).draft;
    expect(saved.choices.physique).toEqual(physique);
    const [hero] = success(
      await request("characters", cookie, {
        ...data,
        revision: saved.revision,
      }),
    ).characters;
    expect(hero.physique).toEqual(physique);
    const edit = {
      op: "physique",
      id: hero.id,
      physique: { sex: "female", fantasy: false },
    };
    rejected(await request("character", other, edit));
    rejected(
      await request("character", cookie, {
        ...edit,
        physique: { sex: "female", fantasy: "false" },
      }),
    );
    success(
      await request("character", cookie, {
        ...edit,
        kit: 1,
        physique: { ...edit.physique, hp: 500 },
      }),
    );
    expect(success(await request("me", cookie)).characters).toEqual([
      { ...hero, physique: edit.physique },
    ]);
  });

  it("возобновляет черновик, проверяет владельца, три переброса и распределение", async () => {
    const cookie = session(await register("fighter"));
    const other = session(await register("wizard"));
    const draft = () => request("draft", cookie, {});
    let current = success(await draft()).draft;
    expect(current.rolls).toHaveLength(6);
    for (const value of current.rolls) {
      expect(Number.isInteger(value) && value >= 3 && value <= 18).toBe(true);
    }
    expect(current.remaining).toBe(3);
    const values = current.choices.order.map((i: number) => current.rolls[i]);
    expect([values[0], values[2]]).toEqual(
      [...values].sort((a, b) => b - a).slice(0, 2),
    );
    expect(success(await draft()).draft).toEqual(current);
    expect(success(await request("me", cookie)).draft).toEqual(current);
    rejected(await request("reroll", other, { revision: current.revision }));
    for (const remaining of [2, 1, 0]) {
      const revision = current.revision;
      current = success(await request("reroll", cookie, { revision })).draft;
      expect(current.remaining).toBe(remaining);
      expect(current.revision).not.toBe(revision);
      rejected(await request("reroll", cookie, { revision }));
    }
    rejected(await request("reroll", cookie, { revision: current.revision }));
    expect(success(await draft()).draft).toEqual(current);
    const body = { ...character, revision: current.revision };
    rejected(await request("characters", other, body));
    rejected(
      await request("characters", cookie, {
        ...body,
        order: [0, 0, 1, 2, 3, 4],
      }),
    );
    const state = success(await request("characters", cookie, body));
    expect(state.draft).toBeNull();
    expect(state.characters).toHaveLength(1);
    rejected(await request("characters", cookie, body));
    expect(success(await request("me", other)).characters).toEqual([]);
    expect(success(await request("me", cookie)).characters).toEqual(
      state.characters,
    );
    const id = state.characters[0].id;
    const erase = { op: "delete", id, confirm: true };
    rejected(await request("character", other, erase));
    rejected(await request("character", cookie, { ...erase, confirm: false }));
    rejected(
      await request("character", cookie, { id, op: "photo", photo: "bad" }),
    );
    // 1 × 1 JPEG
    const photo =
      "/9j/4AAQSkZJRgABAQAAAQABAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADb/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAj/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKpAB//Z";
    const upload = { id, op: "photo", photo };
    rejected(await request("character", other, upload));
    const path =
      "portrait/" +
      success(await request("character", cookie, upload)).characters[0].photo;
    expect((await request(path, cookie)).rawPayload.toString("base64")).toBe(
      photo,
    );
    rejected(await request(path, other));
    rejected(await request(path));
    const roomId = success(
      await request("rooms", other, {
        action: "create",
        name: "Таверна",
        private: false,
      }),
    ).id;
    success(
      await request("rooms", cookie, {
        roomId,
        action: "join",
        characterId: id,
      }),
    );
    expect((await request(path, other)).statusCode).toBe(200);
    const fight = crypto.randomUUID();
    success(
      await request("rooms", other, {
        roomId,
        action: "battle",
        id: fight,
        op: "save",
        monsters: ["rat"],
        title: "Бой",
      }),
    );
    const battle = success(
      await request("rooms", other, {
        roomId,
        action: "battle",
        id: fight,
        op: "start",
        revision: 0,
        exclude: [],
      }),
    ).battles[0];
    expect((await request("character", cookie, erase)).statusCode).toBe(409);
    success(
      await request("rooms", other, {
        roomId,
        action: "battle",
        id: fight,
        op: "finish",
        revision: battle.revision,
      }),
    );
    expect(
      success(await request("character", cookie, erase)).characters,
    ).toEqual([]);
    const room = success(
      await request("rooms", other, { action: "read", roomId }),
    );
    rejected(await request(path, cookie));
    expect(room.members).toHaveLength(0);
    expect(room.battles[0].phase).toBe("done");
    rejected(
      await request("rooms", cookie, {
        roomId,
        action: "join",
        characterId: id,
      }),
    );
  });

  it("не допускает более двадцати персонажей на аккаунт", async () => {
    const cookie = session(await register("roster"));
    for (let i = 0; i < 20; i++) {
      const { revision } = success(await request("draft", cookie, {})).draft;
      const data = {
        ...character,
        revision,
        firstName: "Эрик" + String.fromCharCode(1040 + i),
      };
      expect(
        success(await request("characters", cookie, data)).characters,
      ).toHaveLength(i + 1);
    }
    const next = await request("draft", cookie, {});
    if (next.statusCode === 200) {
      const revision = next.json().draft.revision;
      rejected(await request("characters", cookie, { ...character, revision }));
    } else {
      rejected(next);
    }
    expect(success(await request("me", cookie)).characters).toHaveLength(20);
  }, 15_000);

  it("защищает админку, отзывает сессии, блокирует вход и допускает только один сброс", async () => {
    const admin = session(await request("login", "", owner));
    const login = "ranger";
    const user = await register(login);
    const cookie = session(user);
    const id = user.json().user.id;
    const action = (action: string) => request("admin", admin, { id, action });
    const signIn = () => request("login", "", { login, password });
    rejected(await request("admin", cookie));
    rejected(await request("admin", cookie, { id, action: "reset" }));
    const initial = success(await request("admin", admin));
    expect(initial.users).toContainEqual(
      expect.objectContaining({ id, login }),
    );
    success(await action("revoke"));
    expect((await request("me", cookie)).statusCode).toBe(401);
    const active = session(await signIn());
    success(await action("block"));
    expect((await request("me", active)).statusCode).toBe(401);
    rejected(await signIn());
    success(await action("unblock"));
    const restored = session(await signIn());
    const { token } = success(await action("reset"));
    expect(token).toBeTruthy();
    const replacement = "NewPassword12345";
    const body = { token, password: replacement, confirm: replacement };
    success(await request("reset", "", body));
    rejected(await request("reset", "", body));
    expect((await request("me", restored)).statusCode).toBe(401);
    rejected(await signIn());
    session(await request("login", "", { login, password: replacement }));
    const before = session(
      await request("login", "", { login, password: replacement }),
    );
    rejected(await request("admin", before, { id, action: "promote" }));
    success(await action("promote"));
    rejected(await request("me", before));
    const promoted = session(
      await request("login", "", { login, password: replacement }),
    );
    success(await request("admin", promoted));
    rejected(await action("promote"));
    const report = await request("admin", admin);
    expect(success(report).audit.length).toBeGreaterThan(initial.audit.length);
    expect(report.body).not.toContain(token);
    expect(report.body).not.toContain(replacement);
  }, 15_000);
});
