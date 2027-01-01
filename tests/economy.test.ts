import { preset } from "../src/forge";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../server/app";
import { initial, type Character } from "../src/rules";
import type { Room } from "../src/rooms";

describe.sequential("Снаряжение и обмен", () => {
  let app: Awaited<ReturnType<typeof createApp>>;
  type User = Awaited<ReturnType<typeof account>>;
  let gm: User, ann: User, bob: User;

  beforeAll(async () => {
    app = await createApp();
    await app.ready();
    gm = await account("merchant");
    ann = await account("ann");
    bob = await account("bob");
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
  function ok<T = Room>(res: Response): T {
    expect(res.statusCode, res.body).toBe(200);
    return res.json<T>();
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
    const userId = ok<{ user: { id: string } }>(res).user.id;
    const session = res.cookies.find((c) => c.httpOnly)!;
    const cookie = session.name + "=" + session.value;
    return {
      userId,
      cookie,
      async hero(firstName: string, classId: Character["classId"]) {
        const draft = await request("draft", cookie, {});
        const { revision } = ok<{ draft: { revision: string } }>(draft).draft;
        const body = {
          ...initial,
          revision,
          firstName,
          classId,
          lastName: "Стальной",
        };
        const result = await request("characters", cookie, body);
        return ok<{ characters: Character[] }>(result).characters[0];
      },
      inRoom(roomId: string) {
        return (action: string, data = {}) =>
          request("rooms", cookie, {
            roomId,
            action,
            id: randomUUID(),
            ...data,
          });
      },
    };
  }

  function member(room: Room, user: User) {
    return room.members.find((m) => m.userId === user.userId)!;
  }

  function create(user: User, setIds: string[] = []) {
    return request("rooms", user.cookie, {
      action: "create",
      name: "Остров торговцев",
      private: false,
      setIds,
    });
  }

  it("Кузница проверяет роль мастера и сохраняет оформление в комнате", async () => {
    const user = await account("artisan");
    const forge = preset("katana", "rare", 41, "elf");
    const draft = {
      name: "Клинки",
      items: [
        {
          name: "Ветер",
          kind: "weapon",
          damage: "1d8",
          stat: "dex",
          rarity: "rare",
          forge,
        },
      ],
    };
    expect((await request("sets", user.cookie, draft)).statusCode).toBe(403);
    ok(await create(user));
    const { sets } = ok<{ sets: { id: string; items: typeof draft.items }[] }>(
      await request("sets", user.cookie, draft),
    );
    expect(sets[0].items[0].forge).toEqual(forge);
    const invalid = {
      ...draft,
      items: [{ ...draft.items[0], forge: { ...forge, runes: 1 } }],
    };
    expect((await request("sets", user.cookie, invalid)).statusCode).toBe(400);
    const room = ok(await create(user, [sets[0].id]));
    expect(JSON.stringify(room)).toContain('"model":"katana"');
    expect(
      (await request("sets", ann.cookie, { ...draft, id: sets[0].id }))
        .statusCode,
    ).toBe(403);
  });
  async function party() {
    const { id } = ok(await create(gm));
    const master = gm.inRoom(id),
      fighter = ann.inRoom(id),
      mage = bob.inRoom(id);
    const a = await ann.hero("Ария", "fighter");
    const b = await bob.hero("Бран", "wizard");
    ok(await fighter("join", { characterId: a.id }));
    ok(await mage("join", { characterId: b.id }));
    const command =
      (send: typeof master) =>
      (op: string, data = {}) =>
        send("economy", { op, ...data });
    const read = async () => ok(await master("read"));
    const grant = (user: User, item: string, qty: number) =>
      command(master)("grant", {
        userId: user.userId,
        item,
        qty,
        reason: "Награда",
      });
    return {
      master,
      fighter,
      mage,
      read,
      grant,
      a,
      b,
      admin: command(master),
      play: command(fighter),
      cast: command(mage),
    };
  }

  it("сохраняет владения один раз, рассчитывает навыки и спасброски, учитывает доспехи", async () => {
    const { a, b, master, read, fighter, grant, play } = await party();
    const config = {
      op: "training",
      id: a.id,
      confirm: true,
      training: { skills: ["athletics", "perception"], expertise: [] },
    };
    denied(await request("character", bob.cookie, config));
    denied(
      await request("character", ann.cookie, {
        ...config,
        training: { skills: ["athletics", "arcana"], expertise: [] },
      }),
    );
    ok(await request("character", ann.cookie, config));
    denied(await request("character", ann.cookie, config));
    expect(member(await read(), ann).character.training).toEqual(
      config.training,
    );
    const spec = {
      mode: "check",
      stat: 4,
      skill: "perception",
      formula: "1к20+1",
      dc: 12,
      targets: [],
      private: false,
      description: "",
      title: "След",
      tiers: [],
    };
    const id = randomUUID();
    const act = (op: string, data = {}) => master("check", { id, op, ...data });
    denied(await act("save", { spec: { ...spec, stat: 0 } }));
    denied(await act("save", { spec: { ...spec, save: true } }));
    denied(await act("save", { spec: { ...spec, skill: "bogus" } }));
    ok(await act("save", { spec }));
    ok(await act("start"));
    denied(
      await request("character", bob.cookie, {
        ...config,
        id: b.id,
        training: { skills: ["arcana", "medicine"], expertise: [] },
      }),
    );
    const p = ok(
      await act("roll", { heroId: a.id, rolls: [10], modifier: 99 }),
    ).challenges[0].participants.find((x) => x.id === a.id)!;
    expect(p.bonus).toBe(2);
    expect(p.total).toBe(13 + Math.floor((a.values[4] - 10) / 2));
    ok(await act("reset"));
    ok(await act("save", { spec: { ...spec, skill: "stealth", stat: 1 } }));
    const start = ok(await act("start")).challenges[0];
    expect(start.participants.find((x) => x.id === a.id)?.mode).toBe("dis");
    const roll = ok(
      await fighter("check", {
        id,
        op: "rollSelf",
        heroId: a.id,
        revision: start.revision,
      }),
    ).challenges[0].participants.find((x) => x.id === a.id)!;
    expect(roll.attempts).toHaveLength(2);
    expect(roll.rolls![0]).toBe(Math.min(...roll.attempts!.map((x) => x[0])));
    ok(await act("reset"));
    ok(
      await act("save", {
        spec: { ...spec, skill: undefined, save: true, stat: 0 },
      }),
    );
    const save = ok(await act("start")).challenges[0];
    expect(save.participants.find((x) => x.id === a.id)).toMatchObject({
      bonus: 2,
      mode: "normal",
    });
    expect(save.participants.find((x) => x.id === b.id)?.bonus).toBe(0);
    ok(await act("reset"));
    ok(await grant(ann, "antitoxin", 1));
    ok(await play("use", { item: "antitoxin", userId: ann.userId }));
    const poison = {
      ...spec,
      skill: undefined,
      save: true,
      threat: "poison",
      stat: 2,
    };
    ok(await act("save", { spec: poison }));
    const startPoison = ok(await act("start")).challenges[0];
    expect(startPoison.participants.find((x) => x.id === a.id)).toMatchObject({
      bonus: 2,
      mode: "adv",
      advantageReason: "Противоядие",
    });
    expect(startPoison.participants.find((x) => x.id === b.id)?.mode).toBe(
      "normal",
    );
    const normal = ok(
      await act("advantage", { enabled: false, disadvantage: true }),
    ).challenges[0];
    expect(normal.participants.find((x) => x.id === a.id)?.mode).toBe("normal");
    expect(normal.participants.find((x) => x.id === b.id)?.mode).toBe("dis");
    ok(await act("delete"));
  });
  it("обновляет версию набора в комнате и запрещает подключение чужого набора", async () => {
    type Sets = { sets: { id: string; version: number }[] };
    const set = (name: string) => ({
      name: "Лавка алхимика",
      items: [{ name, kind: "supply", description: "Редкий порошок" }],
    });
    const first = ok<Sets>(
      await request("sets", gm.cookie, set("Звёздная пыль")),
    ).sets[0];
    expect(ok<Sets>(await request("sets", ann.cookie)).sets).toEqual([]);
    denied(await create(ann, [first.id]));
    const room = ok(await create(gm, [first.id]));
    const find = (r: Room) => r.catalog.map((i) => i.name);
    expect(find(room)).toContain("Звёздная пыль");
    const update = { id: first.id, ...set("Лунная пыль") };
    denied(await request("sets", ann.cookie, update));
    const changed = ok<Sets>(await request("sets", gm.cookie, update)).sets[0];
    expect(changed.version).toBeGreaterThan(first.version);
    const old = find(ok(await gm.inRoom(room.id)("read")));
    expect(old).not.toContain("Звёздная пыль");
    expect(old).toContain("Лунная пыль");
    expect(find(ok(await create(gm, [first.id])))).toContain("Лунная пыль");
    expect(find(ok(await create(gm)))).not.toContain("Лунная пыль");
  });

  it("подключает набор, синхронизирует вещи и меняет состав боя без сброса хода", async () => {
    const { master, fighter, read, a, admin } = await party();
    const monster = {
      name: "Морок",
      hp: 32,
      ac: 13,
      cr: 1,
      stats: [9, 10, 11, 12, 13, 14],
      speed: "30 фт.",
      skills: [],
      features: [],
      attacks: [{ name: "Когти", formula: "2к6+1к4+4", bonus: 3 }],
    };
    const pack = ok<any>(
      await request("sets", gm.cookie, {
        name: "Логово",
        items: [{ name: "Печать", kind: "supply" }],
        monsters: [monster],
      }),
    ).sets[0];
    denied(await fighter("attach", { setId: pack.id }));
    ok(await master("attach", { setId: pack.id }));
    const item = pack.items[0].id;
    const grant = { item, qty: 1, userId: ann.userId };
    ok(await admin("grant", grant));
    const {
      customMonsters: [m],
    } = await read();
    expect(m.attacks[0].formula).toBe("2к6+1к4+4");
    ok(
      await request("sets", gm.cookie, {
        ...pack,
        items: [{ ...pack.items[0], name: "Печать мага" }],
      }),
    );
    const updated = ok(await fighter("read"));
    expect(updated.catalog.find((v) => v.id === item)?.name).toBe(
      "Печать мага",
    );
    expect(member(updated, ann).bag.items[item]).toBe(1);
    expect(updated.events[0].notice?.hero).toBe(a.id);
    ok(await admin("remove", grant));
    const id = randomUUID();
    const fight = (op: string, data = {}) =>
      master("battle", { op, id, ...data });
    const spec = { monsters: [m.id], title: "Катакомбы" };
    ok(await fight("save", spec));
    ok(await fight("edit", { ...spec, revision: 0, title: "Туман" }));
    const started = ok(await fight("start", { revision: 1, exclude: [] }))
      .battles[0];
    const foe = started.fighters.find((f) => f.monster)!;
    ok(await fight("adjust", { revision: 2, target: foe.id, delta: -3 }));
    const revised = ok(
      await fight("edit", { ...spec, revision: 3, monsters: [m.id, "wolf"] }),
    ).battles[0];
    expect(revised.fighters.find((f) => f.id === foe.id)?.hp).toBe(29);
    expect(revised.fighters[revised.index].id).toBe(
      started.fighters[started.index].id,
    );
    expect(revised.fighters).toHaveLength(4);
    denied(await fight("edit", { ...spec, revision: 3 }));
    for (let i = 0; i < 4; i++) {
      ok(await fighter("heartbeat"));
      await read();
    }
    expect(
      (await read()).events.filter((e) => e.text.includes("коррекция")),
    ).toHaveLength(1);
  });
  it("мастер переносит вещи между героями один раз, с проверкой обеих карточек", async () => {
    const { admin, cast, a, b, read, grant, mage } = await party();
    ok(await grant(ann, "healing", 2));
    ok(await mage("leave"));
    const move = {
      id: randomUUID(),
      item: "healing",
      qty: 1,
      fromUserId: ann.userId,
      fromCharacterId: a.id,
      userId: bob.userId,
      characterId: b.id,
    };
    denied(await cast("transfer", move));
    denied(await admin("transfer", { ...move, fromCharacterId: b.id }));
    denied(await admin("transfer", { ...move, characterId: a.id }));
    denied(await admin("transfer", { ...move, qty: 3 }));
    ok(await admin("transfer", move));
    ok(await admin("transfer", move));
    const room = await read();
    expect(member(room, ann).bag.items.healing).toBe(1);
    expect(member(room, bob).bag.items.healing).toBe(1);
    expect(room.trades).toHaveLength(0);
  });
  it("проверяет права и количество, повтор команды и гонку за последнюю вещь", async () => {
    const { admin, play, cast, read } = await party();
    const grant = {
      userId: ann.userId,
      item: "healing",
      qty: 1,
      reason: "Находка",
      id: randomUUID(),
    };
    denied(await play("grant", grant));
    denied(await admin("grant", { ...grant, qty: -1 }));
    denied(await admin("grant", { ...grant, qty: 1.5 }));
    const count = (room: Room, user: User) =>
      member(room, user).bag.items.healing ?? 0;
    const start = await read();
    const initialCount = count(start, ann);
    if (initialCount)
      ok(
        await admin("remove", {
          ...grant,
          id: randomUUID(),
          qty: initialCount,
        }),
      );
    ok(await admin("grant", grant));
    ok(await admin("grant", grant));
    expect(count(await read(), ann)).toBe(1);
    denied(
      await cast("transfer", {
        userId: ann.userId,
        item: "healing",
        qty: 1,
        take: true,
      }),
    );
    const move = () =>
      play("transfer", { userId: bob.userId, item: "healing", qty: 1 });
    const result = await Promise.all([move(), move()]);
    expect(result.filter((r) => r.statusCode === 200)).toHaveLength(1);
    denied(result.find((r) => r.statusCode !== 200)!);
    const after = await read();
    expect(count(after, ann)).toBe(0);
    expect(count(after, bob)).toBe(count(start, bob) + 1);
  });

  it("сохраняет сумму монет, номиналы и кошелёк между кампаниями", async () => {
    const { play, read, grant, fighter, a } = await party();
    ok(await grant(ann, "gp", 9));
    const before = await read();
    const from = member(before, ann).wallet,
      to = member(before, bob).wallet;
    const move = { userId: bob.userId, item: "gp", qty: 4, id: randomUUID() };
    denied(await play("transfer", { ...move, qty: from.gp + 1 }));
    ok(await play("transfer", move));
    ok(await play("transfer", move));
    const after = await read();
    expect(member(after, ann).wallet).toEqual({ ...from, gp: from.gp - 4 });
    expect(member(after, bob).wallet).toEqual({ ...to, gp: to.gp + 4 });
    ok(await fighter("leave"));
    const another = ok(await create(gm));
    const joined = ok(
      await ann.inRoom(another.id)("join", { characterId: a.id }),
    );
    expect(member(joined, ann).wallet).toEqual(member(after, ann).wallet);
  });

  it("требует решения мастера для обмена в обе стороны и проверяет активность повторно", async () => {
    const { mage, grant, read, play, admin } = await party();
    ok(await grant(bob, "gp", 5));
    ok(await grant(ann, "gp", 2));
    ok(await mage("leave"));
    const start = await read();
    const balance = member(start, bob).wallet.gp;
    async function propose(take: boolean) {
      ok(
        await play("transfer", {
          userId: bob.userId,
          item: "gp",
          qty: 2,
          take,
        }),
      );
      const state = await read();
      expect(state.trades).toHaveLength(1);
      return { tradeId: state.trades[0].id };
    }
    const give = await propose(false);
    denied(await play("accept", give));
    ok(await admin("decline", give));
    expect(member(await read(), bob).wallet.gp).toBe(balance);
    const take = await propose(true);
    ok(await admin("accept", take));
    expect(member(await read(), bob).wallet.gp).toBe(balance - 2);
    expect(member(await read(), ann).wallet.gp).toBe(
      member(start, ann).wallet.gp + 2,
    );
    const stale = await propose(true);
    ok(await mage("join"));
    denied(await admin("accept", stale));
    expect(member(await read(), bob).wallet.gp).toBe(balance - 2);
  });

  it("штрафы волшебника, разрешение мастера и передача без разрешения", async () => {
    const { grant, cast, read, b, admin } = await party();
    const g = ok(await grant(bob, "plate", 1));
    expect(g.events.find((e) => e.notice)?.notice?.reason).toBe("Награда");
    ok(await cast("equip", { item: "plate" }));
    denied(await cast("spendSlot"));
    const data = {
      userId: bob.userId,
      characterId: b.id,
      item: "plate",
      enabled: true,
    };
    denied(await cast("waiver", data));
    ok(await admin("waiver", data));
    ok(await cast("spendSlot"));
    const transfer = { item: "plate", qty: 1, userId: ann.userId };
    denied(await cast("transfer", transfer));
    ok(await cast("transfer", { ...transfer, resetConfirmed: true }));
    const state = await read();
    for (const u of [ann, bob])
      expect(member(state, u).bag.waivers ?? []).not.toContain("plate");
    expect(member(state, ann).bag.items.plate).toBe(1);
  });
  it("экипирует и снимает броню, расходует ячейки только у заклинателя", async () => {
    const { grant, read, play, cast } = await party();
    denied(await play("equip", { item: "plate" }));
    ok(await grant(ann, "plate", 1));
    ok(await play("equip", { item: "plate" }));
    expect(member(await read(), ann).bag.equipped).toContain("plate");
    ok(await play("unequip", { item: "plate" }));
    expect(member(await read(), ann).bag.equipped).not.toContain("plate");
    denied(await play("spendSlot"));
    const slots = member(await read(), bob).bag.slots;
    expect(slots).toBeGreaterThan(0);
    ok(await cast("spendSlot"));
    expect(member(await read(), bob).bag.slots).toBe(slots - 1);
  });

  it("проверяет бросок 2к4 и лечит выбранного союзника с однократным списанием", async () => {
    const { grant, read, cast, master } = await party();
    ok(await grant(bob, "healing", 1));
    ok(await master("hp", { userId: ann.userId, delta: -6 }));
    const before = await read();
    const potion = {
      item: "healing",
      userId: ann.userId,
      roll: 2,
      id: randomUUID(),
    };
    denied(await cast("use", { ...potion, roll: 9 }));
    denied(await cast("use", { ...potion, roll: 1 }));
    denied(await cast("use", potion));
    ok(await cast("use", { ...potion, roll: undefined }));
    const response = { id: potion.id, op: "apply", roll: 2 };
    denied(await master("potion", { ...response, roll: 9 }));
    ok(await master("potion", response));
    denied(await master("potion", response));
    const after = await read();
    expect(member(after, ann).hp).toBe(member(before, ann).hp + 4);
    expect(member(after, bob).hp).toBe(member(before, bob).hp);
    expect(member(after, bob).bag.items.healing ?? 0).toBe(
      member(before, bob).bag.items.healing - 1,
    );
  });

  it("отклоняет подтверждение после истечения 20 секунд", async () => {
    const { grant, read, mage, play, admin } = await party();
    ok(await grant(ann, "gp", 1));
    ok(await mage("leave"));
    ok(await play("transfer", { userId: bob.userId, item: "gp", qty: 1 }));
    const pending = await read();
    expect(pending.trades).toHaveLength(1);
    await new Promise((resolve) => setTimeout(resolve, 20_500));
    denied(await admin("accept", { tradeId: pending.trades[0].id }));
    const after = await read();
    expect(after.trades).toHaveLength(0);
    for (const user of [ann, bob]) {
      expect(member(after, user).wallet).toEqual(member(pending, user).wallet);
    }
  }, 30_000);
  it("восстанавливает только потраченную ячейку, учитывает противоядие и двуручное оружие", async () => {
    const { cast, play, read, grant } = await party();
    ok(await grant(bob, "arcane", 1));
    denied(await cast("use", { item: "arcane" }));
    ok(await cast("spendSlot"));
    ok(await cast("use", { item: "arcane" }));
    expect(member(await read(), bob).bag.slots).toBe(2);
    ok(await grant(ann, "antitoxin", 1));
    ok(await play("use", { item: "antitoxin", userId: bob.userId }));
    expect(member(await read(), bob).bag.antitoxinUntil).toBeGreaterThan(
      Date.now() + 3500000,
    );
    ok(await grant(ann, "greatsword", 1));
    ok(await play("equip", { item: "greatsword" }));
    const { bag, character } = member(await read(), ann);
    expect(bag.equipped).not.toContain("shield");
    expect(character.ac).toBe(16);
    expect(character.attacks[0]).toContain("2к6");
  });
  it("сохраняет независимые вещи героя, запрещает тратить деньги из другой активной комнаты", async () => {
    const { grant, fighter, read, a, admin } = await party();
    ok(await grant(ann, "gp", 3));
    ok(await grant(ann, "healing", 4));
    ok(await fighter("leave"));
    const room = ok(await create(gm));
    const second = ann.inRoom(room.id);
    ok(await second("join", { characterId: a.id }));
    denied(
      await admin("remove", {
        userId: ann.userId,
        item: "gp",
        qty: 1,
        reason: "Налог",
      }),
    );
    const updated = ok(
      await gm.inRoom(room.id)("economy", {
        op: "grant",
        userId: ann.userId,
        item: "gp",
        qty: 2,
        reason: "Находка",
      }),
    );
    expect(member(updated, ann).bag.items.healing).toBeUndefined();
    const first = member(await read(), ann);
    expect(first.bag.items.healing).toBe(4);
    expect(first.wallet.gp).toBe(5);
  });
});
