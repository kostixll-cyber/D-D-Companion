import { locations } from "../server/places";
import { abilities, charges } from "../src/monsterActions";
import { spellbook } from "../src/magic";
import { sheet } from "../src/rules";
import { starter } from "../src/equipment";
import { critical, hit, type Battle } from "../src/battle";
import bestiary from "../public/bestiary.json";
import { it, expect } from "vitest";
import { dice, rolled } from "../src/dice";
import { earned } from "../src/checks";
import { createApp } from "../server/app";
import { initial, mod } from "../src/rules";
import { randomUUID } from "node:crypto";
it("при переносе кампании открывает текущую ветку и скрывает планы", async () => {
  let spawn: unknown;
  const show = await locations(
    async (sql, args) => {
      if (sql.startsWith("SELECT"))
        return [
          { path: "Дом › Подвал", phase: "active" },
          { path: "Город", phase: "draft" },
          { path: "дом › Подвал", phase: "done" },
        ];
      if (sql.startsWith("UPDATE vitality")) spawn = args?.[1];
      return [];
    },
    { id: "room", master: "gm" },
    "player",
    { action: "read" },
    null,
  );
  expect(spawn).toBe("Дом › Подвал");
  expect(show("").map((p) => p.path)).toEqual(["Дом"]);
  expect(show("Дом").map((p) => p.path)).toEqual(["Дом", "Дом › Подвал"]);
});
it("учитывает каждую группу костей и фиксированный бонус единожды", () => {
  expect(rolled("2к6 + 1d4 + 4", [7, 3])).toBe(14);
  expect(rolled("к20-2", [5])).toBe(3);
  expect(rolled("2к6+1к4+4", [13, 1])).toBeNull();
  expect(rolled("2к6+1к4+4", [7])).toBeNull();
  for (const s of ["", "2к6++4", "1к0", "0к4", "1к6+1к4x", "1к6-2к6"])
    expect(dice(s)).toBeNull();
});
it("для каждого бонусного действия бестиария есть механика и нужные атаки", () => {
  const monsters = bestiary.filter((m) => m.bonus);
  expect(monsters.length).toBeGreaterThanOrEqual(21);
  for (const m of monsters) {
    const powers = abilities(m);
    expect(powers.length, m.id).toBeGreaterThan(0);
    if (powers.includes("dash")) expect(m.id).toBe("spy");
    const keys = m.attacks.map((a) => a.key);
    if (powers.includes("rampage")) expect(keys).toContain("Bite");
    if (charges[m.id]) {
      const [dc, attack, extra] = charges[m.id];
      expect(keys, m.id).toEqual(expect.arrayContaining([attack, extra]));
      expect(m.features.join(" ")).toContain("DC " + dc);
    }
  }
});
it("применяет способности монстров, проверяет условия и возвращает ресурсы при отмене", async () => {
  const app = await createApp();
  try {
    async function post(
      cookie: string,
      path: string,
      body: object,
      status = 200,
    ) {
      const r = await app.inject({
        method: "POST",
        url: "/api/" + path,
        headers: { cookie },
        payload: body,
      });
      expect(r.statusCode, r.body).toBe(status);
      return r.json();
    }
    async function account(login: string) {
      const r = await app.inject({
        method: "POST",
        url: "/api/register",
        payload: {
          login,
          firstName: login,
          lastName: "Тест",
          gender: "other",
          password: "testing12345",
          confirm: "testing12345",
        },
      });
      const cookie = "md_session=" + r.cookies[0].value;
      const { draft } = await post(cookie, "draft", {});
      const {
        characters: [h],
      } = await post(cookie, "characters", {
        ...initial,
        firstName: login,
        lastName: "Тест",
        revision: draft.revision,
      });
      return { h, cookie, uid: r.json().user.id };
    }
    const [master, a, b] = await Promise.all(
      ["owner", "alice", "bob"].map(account),
    );
    const { id: roomId } = await post(master.cookie, "rooms", {
      action: "create",
      name: "Тест",
      private: false,
    });
    const run = (who: typeof a, action: string, cmd = {}, status = 200) =>
      post(who.cookie, "rooms", { roomId, action, ...cmd }, status);
    for (const p of [a, b]) await run(p, "join", { characterId: p.h.id });

    const id = randomUUID();
    const monsters = [
      "goblin",
      "priest",
      "phase-spider",
      "will-o-wisp",
      "tiger",
      "gnoll",
      "orc",
      "spy",
      "magmin",
      "shadow",
      "warhorse",
    ];
    await run(master, "battle", { id, op: "save", monsters, title: "Арена" });
    let fight: Battle = (
      await run(master, "battle", { id, op: "start", revision: 0, exclude: [] })
    ).battles[0];
    async function act(op: string, data = {}, status = 200, user = master) {
      const res = await run(
        user,
        "battle",
        { op, id, revision: fight.revision, ...data },
        status,
      );
      if (status === 200) fight = res.battles[0];
    }
    const now = () => fight.fighters[fight.index];
    const enemy = (name: string) =>
      fight.fighters.find((f) => f.monster === name)!;
    async function turn(name: string) {
      for (let i = 0; i < fight.fighters.length && now().monster !== name; i++)
        await act("end");
      expect(now().monster).toBe(name);
    }
    const target = a.h.id;
    await turn("goblin");
    await act("bonus", { power: "dash" }, 400);
    await act("bonus", { power: "hide", confirm: true, roll: 20 }, 403, a);
    await act("bonus", { power: "hide", confirm: true, roll: 20 });
    expect(now().hiddenFrom).toContain(target);
    await act("bonus", { power: "disengage" }, 400);
    await act("attack", { target, attack: 0, mode: "normal", rolls: [1, 1] });
    expect(enemy("goblin").hiddenFrom).toBeUndefined();
    await act("undo");
    await act("undo");
    await act("bonus", { power: "disengage" });
    await act("opportunity", { target, confirm: true }, 400);
    await act("travel", { feet: 30 });
    expect(fight.moved).toBe(30);
    await turn("spy");
    await act("travel", { feet: 40 }, 400);
    await act("bonus", { power: "dash" });
    await act("travel", { feet: 55 });
    expect(fight.moved).toBe(55);
    await turn("orc");
    await act("bonus", { power: "rush", target, confirm: true, feet: 31 }, 400);
    await act("bonus", { power: "rush", target, confirm: true, feet: 20 });
    expect(fight.last).toContain("20 фт.");
    await turn("priest");
    await act("bonus", { power: "divine", level: 2 });
    expect(now().slots).toEqual([4, 2, 2]);
    await act("attack", { target, attack: 0, mode: "normal", rolls: [20] });
    expect(fight.pending?.formula).toBe("2к6+8к6");
    await act("undo");
    await act("undo");
    expect(now().slots).toBeUndefined();
    await turn("phase-spider");
    await act("bonus", { power: "phase" });
    expect(now().ethereal).toBe(true);
    await act(
      "attack",
      { target, attack: 0, mode: "normal", rolls: [20] },
      400,
    );
    await turn("magmin");
    await act("bonus", { power: "light" });
    expect(now().light).toBe(10);
    await turn("shadow");
    await act("bonus", { power: "hide", roll: 20 }, 400);
    await act("bonus", { power: "hide", roll: 20, confirm: true });
    expect(now().hiddenFrom).toHaveLength(2);
    await turn("tiger");
    await act("bonus", { power: "pounce", target }, 400);
    await act("attack", {
      target,
      attack: 1,
      mode: "normal",
      rolls: [20],
      charge: true,
      save: 1,
    });
    expect(fight.knocked).toBe(target);
    await act("damage", { rolls: [2] });
    await act("bonus", { power: "pounce", target, rolls: [1, 20] });
    expect(fight.pending?.name).toBe("Укус");
    for (let i = 0; i < 3; i++) await act("undo");
    await turn("gnoll");
    await act("adjust", { target, delta: 1 - a.h.hp });
    await act("attack", { target, attack: 0, mode: "normal", rolls: [20] });
    await act("damage", { rolls: [2] });
    expect(fight.rampage).toBe(true);
    await act("bonus", {
      power: "rampage",
      target: b.h.id,
      feet: 15,
      rolls: [20],
    });
    expect(fight.pending?.name).toBe("Укус");
    await act("undo");
    await turn("will-o-wisp");
    await act("bonus", { power: "radius", radius: 17 });
    expect(now().light).toBe(17);
    await act("undo");
    await act("adjust", { target: now().id, delta: -6 });
    await act("bonus", {
      power: "consume",
      target,
      confirm: true,
      roll: 1,
      heal: 5,
    });
    expect(now().hp).toBe(now().max - 1);
    expect(fight.fighters.find((f) => f.id === target)?.dead).toBe(true);
    await act("undo");
    expect(fight.fighters.find((f) => f.id === target)?.dead).toBe(false);
  } finally {
    await app.close();
  }
}, 45000);

it("передаёт полученное в каждой партии одному герою, исключает стартовые предметы, ждёт получателя", async () => {
  const app = await createApp();
  try {
    async function post(
      cookie: string,
      path: string,
      body: object,
      status = 200,
    ) {
      const r = await app.inject({
        method: "POST",
        url: "/api/" + path,
        headers: { cookie },
        payload: body,
      });
      expect(r.statusCode, r.body).toBe(status);
      return r.json();
    }
    async function account(login: string) {
      const r = await app.inject({
        method: "POST",
        url: "/api/register",
        payload: {
          login,
          firstName: login,
          lastName: "Тест",
          gender: "other",
          password: "testing12345",
          confirm: "testing12345",
        },
      });
      const cookie = "md_session=" + r.cookies[0].value;
      const { draft } = await post(cookie, "draft", {});
      const {
        characters: [h],
      } = await post(cookie, "characters", {
        ...initial,
        firstName: login,
        lastName: "Тест",
        revision: draft.revision,
      });
      return { h, cookie, uid: r.json().user.id };
    }
    const [master, a, b] = await Promise.all(
      ["owner", "alice", "bob"].map(account),
    );
    const { id: roomId } = await post(master.cookie, "rooms", {
      action: "create",
      name: "Тест",
      private: false,
    });
    const run = (who: typeof a, action: string, cmd = {}, status = 200) =>
      post(who.cookie, "rooms", { roomId, action, ...cmd }, status);
    for (const p of [a, b]) await run(p, "join", { characterId: p.h.id });

    const c = await account("carol");
    await run(c, "join", { characterId: c.h.id });
    await run(c, "leave");
    const second = (
      await post(master.cookie, "rooms", {
        action: "create",
        name: "Вторая",
        private: false,
      })
    ).id;
    const give = (item: string, qty: number, op = "grant", room = roomId) =>
      run(master, "economy", {
        id: randomUUID(),
        roomId: room,
        op,
        userId: a.uid,
        item,
        qty,
      });
    await give("longsword", 1, "remove");
    await give("longsword", 1);
    await give("rope", 3);
    await run(a, "leave");
    await run(a, "join", { roomId: second, characterId: a.h.id });
    await give("oil", 2, "grant", second);
    await post(a.cookie, "character", {
      op: "delete",
      confirm: true,
      id: a.h.id,
    });
    const state = await run(b, "read");
    const heir = state.members.find((m: any) => m.userId === b.uid);
    expect(heir.bag.items.rope).toBe(3);
    expect(heir.bag.items.longsword).toBe(2);
    expect(heir.bag.items.shield).toBe(1);
    expect(
      state.members.find((m: any) => m.userId === c.uid).bag.items.rope,
    ).toBeUndefined();
    expect(
      state.events.filter((e: any) => e.notice?.op === "inherit"),
    ).toHaveLength(1);
    await run(b, "leave");
    const joined = await run(b, "join", {
      roomId: second,
      characterId: b.h.id,
    });
    expect(joined.members[0].bag.items.oil).toBe(2);
    expect(
      (await run(b, "read", { roomId: second })).members[0].bag.items.oil,
    ).toBe(2);
  } finally {
    await app.close();
  }
}, 30000);

it("выдаёт накопительные находки на границах порогов", () => {
  const tiers = [10, 16, 19].map((threshold) => ({
    threshold,
    item: "rope",
    qty: 1,
  }));
  expect([9, 10, 15, 16, 18, 19].map((x) => earned(tiers, x).length)).toEqual([
    0, 1, 1, 2, 2, 3,
  ]);
});
it("проверяет права и броски, показывает частные проверки наблюдателям и компенсирует выдачу", async () => {
  const app = await createApp();
  try {
    async function post(
      cookie: string,
      path: string,
      body: object,
      status = 200,
    ) {
      const r = await app.inject({
        method: "POST",
        url: "/api/" + path,
        headers: { cookie },
        payload: body,
      });
      expect(r.statusCode, r.body).toBe(status);
      return r.json();
    }
    async function account(login: string) {
      const r = await app.inject({
        method: "POST",
        url: "/api/register",
        payload: {
          login,
          firstName: login,
          lastName: "Тест",
          gender: "other",
          password: "testing12345",
          confirm: "testing12345",
        },
      });
      const cookie = "md_session=" + r.cookies[0].value;
      const { draft } = await post(cookie, "draft", {});
      const {
        characters: [h],
      } = await post(cookie, "characters", {
        ...initial,
        firstName: login,
        lastName: "Тест",
        revision: draft.revision,
      });
      return { h, cookie, uid: r.json().user.id };
    }
    const [master, a, b] = await Promise.all(
      ["owner", "alice", "bob"].map(account),
    );
    const { id: roomId } = await post(master.cookie, "rooms", {
      action: "create",
      name: "Тест",
      private: false,
    });
    const run = (who: typeof a, action: string, cmd = {}, status = 200) =>
      post(who.cookie, "rooms", { roomId, action, ...cmd }, status);
    for (const p of [a, b]) await run(p, "join", { characterId: p.h.id });
    await run(a, "session", { op: "begin" }, 403);
    const session = (await run(master, "session", { op: "begin" })).sessions[0];
    const data = { id: session.id, notes: "Секрет мастера", summary: "Итоги" };
    await run(master, "session", { op: "save", ...data });
    expect((await run(a, "read")).sessions[0]).toMatchObject({
      notes: "",
      summary: "",
    });
    expect(
      (await run(master, "session", { op: "end", ...data })).sessions[0],
    ).toMatchObject(data);
    expect((await run(a, "read")).sessions[0]).toMatchObject({
      notes: "",
      summary: data.summary,
    });
    let id = randomUUID();
    const act = (who: typeof a, op: string, fields = {}, status = 200) =>
      run(who, "check", { op, id, ...fields }, status);
    const spec = {
      title: "Секрет",
      description: "Тайное знание",
      formula: "2к6+1к4+4",
      private: true,
      targets: [],
      success: { text: "Успешный исход", hp: -2, items: [] },
      failure: { text: "Провальный исход", hp: 0, items: [] },
      mode: "individual",
      stat: 4,
      dc: 10,
      tiers: [{ item: "rope", threshold: 10, qty: 2 }],
    };
    await act(a, "save", { spec }, 403);
    for (const threshold of [0, 21, 1.5])
      await act(
        master,
        "save",
        {
          spec: {
            ...spec,
            mode: "check",
            tiers: [{ item: "rope", qty: 1, threshold }],
          },
        },
        400,
      );
    const ordered = await act(master, "save", {
      spec: {
        ...spec,
        mode: "check",
        tiers: [1, 20, 20].map((threshold) => ({
          item: "rope",
          qty: 1,
          threshold,
        })),
      },
    });
    expect(ordered.challenges[0].tiers.map((t: any) => t.threshold)).toEqual([
      20, 20, 1,
    ]);
    await act(master, "save", { spec });
    expect((await run(a, "read")).challenges).toHaveLength(0);
    const second = randomUUID();
    await act(master, "save", {
      id: second,
      spec: { ...spec, private: false, formula: "1к20", mode: "group" },
    });
    await act(master, "start");
    await act(master, "reset");
    await act(master, "start", { heroId: a.h.id });
    const order = { from: second, to: id, previous: [id, second] };
    await run(a, "orderEvents", order, 403);
    expect((await run(master, "orderEvents", order)).eventOrder).toEqual([
      second,
      id,
    ]);
    await run(master, "orderEvents", order, 409);
    expect((await run(master, "read")).eventOrder).toEqual([second, id]);
    expect((await run(a, "read")).eventOrder).toBeUndefined();
    const parallel = await act(master, "start", { id: second });
    expect(
      parallel.challenges.filter((c: any) => c.phase === "active"),
    ).toHaveLength(2);
    const shared = parallel.challenges.find((c: any) => c.id === second);
    await Promise.all(
      [a, b].map((who) =>
        act(who, "rollSelf", {
          id: second,
          heroId: who.h.id,
          revision: shared.revision,
        }),
      ),
    );
    const party = (await run(master, "read")).challenges.find(
      (c: any) => c.id === second,
    );
    expect(
      party.participants.every((p: any) => Number.isInteger(p.total)),
    ).toBe(true);
    await act(master, "reset", { id: second });
    await act(master, "save", {
      id: second,
      spec: { ...spec, advantage: true },
    });
    const extra = (
      await act(master, "start", { id: second, heroId: a.h.id })
    ).challenges.find((c: any) => c.id === second);
    const autoRoll = { id: second, revision: extra.revision, heroId: a.h.id };
    await act(b, "rollSelf", autoRoll, 403);
    await act(a, "rollSelf", { ...autoRoll, rolls: [12, 4] }, 403);
    const automatic = (await act(a, "rollSelf", autoRoll)).challenges.find(
      (c: any) => c.id === second,
    ).participants[0];
    expect(automatic.faces).toHaveLength(2);
    expect(automatic.attempts).toHaveLength(2);
    expect(automatic.total).toBe(
      Math.max(
        ...automatic.attempts.map((v: number[]) => rolled(spec.formula, v)!),
      ) + automatic.modifier,
    );
    await act(a, "rollSelf", autoRoll, 409);
    await act(master, "reset", { id: second });
    await act(master, "start", { id: second, heroId: a.h.id });
    const physical = (
      await act(master, "roll", {
        id: second,
        heroId: a.h.id,
        rolls: [3, 1],
        second: [12, 2],
      })
    ).challenges.find((c: any) => c.id === second);
    expect(physical.participants[0].rolls).toEqual([12, 2]);
    await act(master, "reset", { id: second });
    await act(master, "start", { id: second, heroId: a.h.id });
    await act(master, "advantage", {
      id: second,
      enabled: false,
      disadvantage: true,
    });
    const low = await act(master, "roll", {
      id: second,
      heroId: a.h.id,
      rolls: [3, 1],
      second: [12, 2],
    });
    expect(
      low.challenges.find((c: any) => c.id === second).participants[0].rolls,
    ).toEqual([3, 1]);
    await act(master, "reset", { id: second });
    await act(master, "save", {
      id: second,
      spec: { ...spec, private: false, formula: "1к20", mode: "group" },
    });
    const hidden = await run(b, "read");
    expect(hidden.challenges[0].title).toBe("Секрет");
    expect(JSON.stringify(hidden)).not.toContain("Успешный исход");
    const view = (await run(a, "read")).challenges[0];
    expect(view.tiers).toEqual([]);
    expect(view.dc).toBeNull();
    const roll = { heroId: a.h.id, rolls: [12, 4] };
    await act(b, "roll", roll, 403);
    await act(a, "roll", roll, 403);
    await act(master, "roll", { ...roll, rolls: [13, 1] }, 400);
    const result = await act(master, "roll", roll);
    expect(
      result.challenges.find((c: any) => c.id === id).participants[0].total,
    ).toBe(20 + mod(a.h.values[4]));
    await act(master, "roll", roll, 409);
    await act(master, "finish");
    await act(master, "finish", {}, 409);
    const qty = async () =>
      (await run(a, "read")).members.find((m: any) => m.userId === a.uid).bag
        .items.rope ?? 0;
    expect(await qty()).toBe(2);
    expect(
      (await run(b, "read")).members.find((m: any) => m.userId === a.uid).hp,
    ).toBe(a.h.hp - 2);
    await run(master, "economy", {
      id: randomUUID(),
      op: "grant",
      userId: a.uid,
      item: "rope",
      qty: 3,
      reason: "Независимая награда",
    });
    await act(master, "cancel");
    expect(await qty()).toBe(3);
    expect(
      (await run(a, "read")).members.find((m: any) => m.userId === a.uid).hp,
    ).toBe(a.h.hp);
    id = second;
    await act(master, "start");
    for (const p of [b, a])
      await act(master, "roll", {
        heroId: p.h.id,
        rolls: [15 - mod(p.h.values[4])],
      });
    const done = await act(master, "finish", { recipients: [a.h.id] });
    expect(done.challenges.find((c: any) => c.id === second).awards).toEqual([
      { heroId: b.h.id, item: "rope", qty: 2 },
    ]);
    await act(master, "cancel");
    id = randomUUID();
    await act(master, "save", {
      spec: {
        ...spec,
        private: false,
        mode: "group",
        tiers: [{ item: "oil", qty: 2, threshold: 10 }],
      },
    });
    await run(b, "leave");
    expect(
      (await act(master, "start")).challenges.find((c: any) => c.id === id)
        .participants,
    ).toHaveLength(1);
    await act(master, "roll", roll);
    await act(master, "finish", { recipients: [a.h.id] });
    await run(a, "economy", { op: "use", item: "rope", id: randomUUID() }, 400);
    await run(a, "economy", { op: "use", item: "oil", id: randomUUID() });
    await act(master, "cancel", {}, 409);
    await act(master, "cancel", { keepSpent: true });
    await run(b, "join", { characterId: b.h.id });
    id = randomUUID();
    const chest = {
      ...spec,
      tool: "burglar",
      mode: "check",
      formula: "1к20",
      dc: 10,
      success: { text: "Открыто", hp: 0, items: [] },
      failure: {
        text: "Сломано",
        hp: -1,
        items: [],
        consume: true,
        ends: false,
      },
    };
    const give = (userId: string) =>
      run(master, "economy", {
        id: randomUUID(),
        op: "grant",
        userId,
        item: "burglar",
        qty: 1,
      });
    const inventory = async (who: typeof a) =>
      (await run(master, "read")).members.find((m: any) => m.userId === who.uid)
        .bag.items.burglar ?? 0;
    await give(b.uid);
    await act(master, "save", { spec: chest });
    await act(master, "start", { heroId: a.h.id }, 409);
    await give(a.uid);
    await act(master, "start", { heroId: a.h.id });
    const miss = { heroId: a.h.id, rolls: [1] };
    await act(master, "roll", miss);
    const attempt = await act(master, "finish");
    expect(attempt.challenges[0]).toMatchObject({
      phase: "active",
      attempts: [{ result: "failure" }],
    });
    expect(await inventory(a)).toBe(0);
    await act(master, "roll", miss, 409);
    await act(master, "finish", {}, 400);
    await act(a, "assign", { heroId: b.h.id }, 403);
    await act(master, "assign", { heroId: b.h.id });
    await act(master, "roll", { heroId: b.h.id, rolls: [20] });
    const finished = await act(master, "finish");
    expect(finished.challenges.find((c: any) => c.id === id)).toMatchObject({
      phase: "done",
      result: "success",
    });
    expect(await inventory(b)).toBe(1);
    await act(master, "cancel");
    expect(await inventory(a)).toBe(1);
    id = randomUUID();
    await act(master, "save", {
      spec: {
        ...chest,
        success: {
          ...chest.success,
          ends: false,
          consume: true,
          items: [{ item: "torch", qty: 1 }],
        },
      },
    });
    await act(master, "start", { heroId: a.h.id });
    await act(master, "roll", { heroId: a.h.id, rolls: [20] });
    await act(master, "finish");
    expect(await inventory(a)).toBe(0);
    await act(master, "reset");
    expect(await inventory(a)).toBe(1);
    await act(master, "start", { heroId: a.h.id });
    await act(master, "roll", miss);
    await act(master, "finish");
    await act(master, "close");
    expect(await inventory(a)).toBe(0);
    await act(master, "cancel");
    expect(await inventory(a)).toBe(1);
    id = randomUUID();
    await act(master, "save", { spec: chest });
    await act(master, "start", { heroId: a.h.id });
    const removed = await act(master, "delete");
    expect(removed.challenges.some((c: any) => c.id === id)).toBe(false);
    id = randomUUID();
    const cost = {
      ...chest,
      requires: "burglar",
      tool: undefined,
      quantity: 2,
      consumable: true,
    };
    for (const quantity of [0, 1.2, -1, 1000])
      await act(master, "save", { spec: { ...cost, quantity } }, 400);
    await act(master, "save", { spec: cost });
    await act(master, "start", { heroId: a.h.id }, 409);
    await act(master, "start");
    expect((await run(a, "read")).challenges[0]).toMatchObject({
      phase: "active",
      participants: [],
      queued: true,
    });
    await act(master, "assign", { heroId: a.h.id }, 409);
    await act(master, "roll", miss, 403);
    await act(master, "close", {}, 409);
    await give(a.uid);
    await act(master, "assign", { heroId: a.h.id });
    await act(master, "roll", miss);
    await act(master, "finish");
    expect(await inventory(a)).toBe(0);
    await give(a.uid);
    await act(master, "roll", miss, 409);
    await give(a.uid);
    await act(master, "roll", miss);
    await act(master, "finish");
    expect(await inventory(a)).toBe(0);
    await act(master, "reset");
    expect(await inventory(a)).toBe(4);
    await act(master, "save", { spec: { ...cost, consumable: false } });
    await act(master, "start", { heroId: b.h.id });
    await act(master, "roll", { heroId: b.h.id, rolls: [1] });
    await act(master, "finish");
    expect(await inventory(b)).toBe(1);
    await act(master, "reset");
    await act(master, "save", {
      spec: { ...cost, dc: null, success: undefined, failure: undefined },
    });
    await act(master, "start", { heroId: a.h.id });
    await act(master, "roll", miss);
    await act(master, "finish");
    expect(await inventory(a)).toBe(2);
    id = randomUUID();
    await act(master, "save", {
      spec: { ...cost, private: false, quantity: 3 },
    });
    await act(master, "start");
    expect((await run(b, "read")).challenges[0].participants).toHaveLength(0);
    await give(a.uid);
    expect(
      (await run(b, "read")).challenges[0].participants.map((p: any) => p.id),
    ).toEqual([a.h.id]);
    await act(master, "roll", miss);
    await act(master, "finish");
    expect(await inventory(a)).toBe(0);
    await act(master, "reset");
    id = randomUUID();
    await act(master, "save", {
      spec: { ...spec, mode: "story", requires: "tools", options: ["А", "Б"] },
    });
    await act(master, "start");
    await act(master, "finish", { choice: "А" }, 409);
    const encounter = randomUUID();
    await run(master, "battle", {
      op: "save",
      id: encounter,
      requires: "tools",
      title: "У входа",
      monsters: ["wolf"],
    });
    const announce = { id: encounter, op: "announce", revision: 0 };
    await run(a, "battle", announce, 403);
    await run(master, "battle", announce);
    expect((await run(a, "read")).battles[0]).toMatchObject({
      announced: true,
      monsters: [],
      fighters: [],
    });
    await run(
      master,
      "battle",
      { id: encounter, op: "start", revision: 1 },
      409,
    );
    await run(master, "economy", {
      id: randomUUID(),
      op: "grant",
      userId: a.uid,
      item: "tools",
      qty: 1,
    });
    await act(master, "finish", { choice: "А" });
    const started = await run(master, "battle", {
      id: encounter,
      op: "start",
      revision: 1,
    });
    expect(started.battles[0].phase).toBe("active");
    expect(started.battles[0].announced).toBeUndefined();
    expect(await qty()).toBe(3);
  } finally {
    await app.close();
  }
}, 30000);
it("проверяет все атаки бестиария и удвоение костей", () => {
  expect(bestiary).toHaveLength(334);
  for (const m of bestiary)
    for (const a of m.attacks) {
      expect(
        !!dice(a.formula) || /^\d+$/.test(a.formula),
        m.name + " " + a.formula,
      ).toBe(true);
    }
  expect(critical("2к6+1к4+4")).toBe("4к6+2к4+4");
  expect(hit([20, 1], "adv", 0, 30).critical).toBe(true);
  expect(hit([20, 1], "dis", 30, 10).hit).toBe(false);
});
it("проверяет цепочки событий, ход боя, откат и смену игрового дня", async () => {
  const app = await createApp();
  try {
    async function post(
      cookie: string,
      path: string,
      body: object,
      status = 200,
    ) {
      const r = await app.inject({
        method: "POST",
        url: "/api/" + path,
        headers: { cookie },
        payload: body,
      });
      expect(r.statusCode, r.body).toBe(status);
      return r.json();
    }
    async function account(login: string) {
      const r = await app.inject({
        method: "POST",
        url: "/api/register",
        payload: {
          login,
          firstName: login,
          lastName: "Тест",
          gender: "other",
          password: "testing12345",
          confirm: "testing12345",
        },
      });
      const cookie = "md_session=" + r.cookies[0].value;
      const { draft } = await post(cookie, "draft", {});
      const {
        characters: [h],
      } = await post(cookie, "characters", {
        ...initial,
        classId: login === "bob" ? "wizard" : "fighter",
        firstName: login,
        lastName: "Тест",
        revision: draft.revision,
      });
      return { h, cookie, uid: r.json().user.id };
    }
    const [master, a, b] = await Promise.all(
      ["owner", "alice", "bob"].map(account),
    );
    const { id: roomId } = await post(master.cookie, "rooms", {
      action: "create",
      name: "Тест",
      private: false,
    });
    const run = (who: typeof a, action: string, cmd = {}, status = 200) =>
      post(who.cookie, "rooms", { roomId, action, ...cmd }, status);
    for (const p of [a, b]) await run(p, "join", { characterId: p.h.id });

    const first = randomUUID(),
      second = randomUUID();
    const spec = {
      title: "Ключ",
      description: "Дверь",
      formula: "1к20",
      private: false,
      stat: 1,
      dc: 1,
      tiers: [],
      mode: "check",
      success: {
        text: "Путь открыт",
        hp: 0,
        items: [{ qty: 1, item: "rope" }],
      },
      failure: { text: "Ловушка", hp: -1, items: [] },
    };
    const act = (id: string, op: string, data = {}, status = 200) =>
      run(master, "check", { op, id, ...data }, status);
    const moveAll = (path: string) =>
      run(master, "place", { op: "move", userId: "*", path });
    const house = "Дом",
      basement = "Дом › Подвал",
      secret = basement + " › Тайник";
    const inspect = randomUUID();
    await act(inspect, "save", {
      note: "Секрет ведущего",
      spec: {
        ...spec,
        title: "Поиск кладки",
        location: basement,
        success: { text: "", hp: 0, items: [] },
      },
    });
    await run(master, "place", {
      op: "save",
      path: basement,
      description: "Тёмный подвал",
      note: "Только ведущему",
    });
    await run(master, "place", {
      op: "save",
      path: secret,
      after: inspect,
      outcome: "success",
    });
    await run(
      master,
      "place",
      { op: "save", path: house, name: house, parent: secret },
      400,
    );
    const detached = await run(master, "place", {
      op: "save",
      path: basement,
      name: "Подвал",
      parent: "",
    });
    expect(detached.places.map((p: any) => p.path)).toContain(
      "Подвал › Тайник",
    );
    expect(detached.challenges[0].location).toBe("Подвал");
    await run(master, "place", {
      op: "save",
      path: "Подвал",
      parent: house,
      name: "Подвал",
      description: "Тёмный подвал",
      note: "Только ведущему",
    });
    const walk = (path: string, status = 200) =>
      run(a, "place", { op: "move", path }, status);
    const toggle = (path: string, active: boolean, status = 200) =>
      run(master, "place", { op: "toggle", path, active }, status);
    const privateId = randomUUID(),
      sharedId = randomUUID(),
      ambushId = randomUUID();
    for (const id of [privateId, sharedId]) {
      await act(id, "save", {
        spec: {
          ...spec,
          private: id === privateId,
          location: basement,
          success: { text: "Путь свободен", hp: 0, items: [] },
          failure: { text: "", hp: 0, items: [] },
        },
      });
      await act(id, "start");
    }
    expect((await run(a, "read")).challenges).toHaveLength(0);
    await walk(house, 403);
    await toggle(basement, true, 400);
    await toggle(house, true);
    await walk(basement, 403);
    await walk(house);
    await walk(basement);
    const opened = (await run(a, "read")).challenges;
    expect(
      opened.find((c: any) => c.id === sharedId).participants,
    ).toHaveLength(1);
    const claim = {
      op: "rollSelf",
      heroId: a.h.id,
      id: privateId,
      revision: opened.find((c: any) => c.id === privateId).revision,
    };
    await run(a, "check", { ...claim, heroId: b.h.id }, 403);
    const result = await run(a, "check", claim);
    expect(result.challenges.find((c: any) => c.id === privateId).phase).toBe(
      "done",
    );
    expect(result.eventNotes).toBeUndefined();
    await run(a, "check", claim, 409);
    await act(privateId, "cancel");
    await act(sharedId, "delete");
    await walk(house);
    await run(master, "battle", {
      op: "save",
      id: ambushId,
      location: basement,
      title: "В подвале",
      monsters: ["wolf"],
    });
    const armed = await run(master, "battle", {
      op: "start",
      id: ambushId,
      revision: 0,
    });
    expect(armed.battles[0].onEntry).toBe(true);
    expect((await run(a, "read")).battles).toHaveLength(0);
    const inBattle = await walk(basement);
    expect(inBattle.battles[0].phase).toBe("active");
    expect(inBattle.battles[0].fighters).toHaveLength(2);
    await walk(house, 409);
    const beforeEntry: Battle = (
      await run(master, "battle", {
        op: "end",
        id: ambushId,
        revision: inBattle.battles[0].revision,
      })
    ).battles[0];
    await run(b, "place", { op: "move", path: house });
    const joined: Battle = (
      await run(b, "place", { op: "move", path: basement })
    ).battles[0];
    expect(joined.fighters).toHaveLength(3);
    const entrant = joined.fighters.find((f) => f.id === b.h.id)!;
    expect(entrant.die).toBeGreaterThanOrEqual(1);
    expect(entrant.die).toBeLessThanOrEqual(20);
    expect(entrant.initiative).toBe(entrant.die + mod(b.h.values[1]));
    expect(joined.fighters.map((f) => f.initiative)).toEqual(
      joined.fighters.map((f) => f.initiative).sort((a, b) => b - a),
    );
    expect(joined.fighters[joined.index].id).toBe(
      beforeEntry.fighters[beforeEntry.index].id,
    );
    expect(joined.round).toBe(beforeEntry.round);
    expect(joined.actions).toEqual(beforeEntry.actions);
    const repeat = (
      await run(master, "place", { op: "move", path: basement, userId: b.uid })
    ).battles[0];
    expect(repeat.fighters).toHaveLength(3);
    expect(repeat.revision).toBe(joined.revision);
    const restoredBattle: Battle = (
      await run(master, "battle", {
        op: "undo",
        id: ambushId,
        revision: joined.revision,
      })
    ).battles[0];
    expect(restoredBattle.fighters.find((f) => f.id === b.h.id)?.die).toBe(
      entrant.die,
    );
    expect(restoredBattle.fighters[restoredBattle.index].id).toBe(
      inBattle.battles[0].fighters[inBattle.battles[0].index].id,
    );
    await run(master, "battle", {
      op: "delete",
      id: ambushId,
      revision: restoredBattle.revision,
    });
    const secondBattle = randomUUID();
    await run(master, "battle", {
      op: "save",
      id: secondBattle,
      title: "Засада",
      monsters: ["wolf"],
      location: basement,
    });
    const locked = await run(master, "battle", {
      op: "start",
      id: secondBattle,
      revision: 0,
      exclude: [a.h.id],
    });
    expect(locked.battles[0].fighters.some((f: any) => f.id === a.h.id)).toBe(
      false,
    );
    await walk(house, 409);
    await run(master, "place", { op: "move", path: house, userId: a.uid }, 409);
    await run(master, "battle", {
      op: "delete",
      id: secondBattle,
      revision: locked.battles[0].revision,
    });
    await walk(house);
    await walk(basement);
    await run(master, "place", { op: "move", path: "", userId: b.uid });
    await walk(secret, 403);
    const started = await act(inspect, "start");
    const changePlace = {
      op: "event",
      kind: "check",
      id: inspect,
      from: basement,
      path: house,
      phase: "active",
      revision: started.challenges[0].revision,
    };
    await run(a, "place", changePlace, 403);
    await run(master, "place", changePlace, 400);
    const shifted = await run(master, "place", {
      ...changePlace,
      withParty: true,
    });
    expect(shifted.members.find((m: any) => m.userId === a.uid).place).toBe(
      house,
    );
    expect(shifted.challenges[0].location).toBe(house);
    await run(master, "place", { ...changePlace, withParty: true }, 409);
    await run(master, "place", {
      ...changePlace,
      from: house,
      path: basement,
      revision: shifted.challenges[0].revision,
      withParty: true,
    });
    expect(started.eventNotes[inspect]).toBe("Секрет ведущего");
    expect(started.challenges[0].participants).toHaveLength(1);
    const view = JSON.stringify(await run(a, "read"));
    expect(view).toContain("Тёмный подвал");
    for (const word of ["Только ведущему", "Секрет ведущего", "Тайник"])
      expect(view).not.toContain(word);
    expect(JSON.stringify(await run(b, "read"))).not.toContain("Поиск кладки");
    await run(b, "check", { op: "rollSelf", id: inspect, heroId: b.h.id }, 403);
    await act(inspect, "roll", { heroId: a.h.id, rolls: [20] });
    await act(inspect, "finish");
    await walk(secret);
    await run(master, "place", { op: "save", path: "Двор" });
    await run(a, "place", { op: "delete", path: basement }, 403);
    const reorder = {
      op: "order",
      path: "Двор",
      to: house,
      previous: [house, "Двор"],
    };
    const ordered = await run(master, "place", reorder);
    expect(ordered.places.map((p: any) => p.path)).toEqual([
      "Двор",
      house,
      basement,
      secret,
    ]);
    await run(master, "place", reorder, 409);
    await run(master, "place", { op: "save", path: house, name: "двор" }, 409);
    const renamed = await run(master, "place", {
      op: "save",
      path: house,
      name: "Башня",
    });
    expect(renamed.members.find((m: any) => m.userId === a.uid).place).toBe(
      "Башня › Подвал › Тайник",
    );
    expect(renamed.challenges.find((c: any) => c.id === inspect).location).toBe(
      "Башня › Подвал",
    );
    const lifted = await run(master, "place", {
      op: "delete",
      path: "Башня › Подвал",
    });
    expect(lifted.members.find((m: any) => m.userId === a.uid).place).toBe(
      "Башня › Тайник",
    );
    expect(lifted.challenges.find((c: any) => c.id === inspect).location).toBe(
      "Башня",
    );
    await run(master, "place", { op: "save", path: "Башня", name: house });
    await toggle("Двор", true);
    expect(
      (await toggle(house, false)).members.find((m: any) => m.userId === a.uid)
        .place,
    ).toBe("Двор");
    expect(
      (await toggle("Двор", false)).members.every((m: any) => !m.place),
    ).toBe(true);
    await act(inspect, "cancel");
    const draftFight = randomUUID();
    await run(master, "battle", {
      op: "save",
      id: draftFight,
      title: "На дворе",
      location: "Двор",
      monsters: ["wolf"],
    });
    const deleted = await run(master, "place", { op: "delete", path: "Двор" });
    expect(deleted.battles.find((b: any) => b.id === draftFight).location).toBe(
      "",
    );
    await run(master, "battle", { op: "cancel", id: draftFight, revision: 0 });
    const mixed = randomUUID();
    const tier = (item: string, threshold: number) => ({
      item,
      threshold,
      qty: 1,
    });
    const mixedSpec = {
      ...spec,
      dc: 12,
      success: {
        ...spec.success,
        items: [tier("rope", 14), tier("oil", 15), tier("torch", 14)],
      },
      failure: {
        ...spec.failure,
        text: "Неудачный поиск",
        items: [tier("oil", 8), tier("rope", 9)],
      },
    };
    for (const threshold of [0, 21, 1.5])
      await act(
        mixed,
        "save",
        {
          spec: {
            ...mixedSpec,
            failure: { ...spec.failure, items: [tier("oil", threshold)] },
          },
        },
        400,
      );
    await act(mixed, "save", { spec: mixedSpec });
    await act(mixed, "start");
    await act(mixed, "roll", {
      heroId: a.h.id,
      rolls: [14 - mod(a.h.values[1])],
    });
    await act(mixed, "roll", {
      heroId: b.h.id,
      rolls: [8 - mod(b.h.values[1])],
    });
    const finished = (await act(mixed, "finish")).challenges.find(
      (c: any) => c.id === mixed,
    );
    expect(finished.awards).toHaveLength(3);
    expect(finished.awards).toEqual(
      expect.arrayContaining([
        { heroId: a.h.id, item: "rope", qty: 1 },
        { heroId: a.h.id, item: "torch", qty: 1 },
        { heroId: b.h.id, item: "oil", qty: 1 },
      ]),
    );
    await act(mixed, "cancel");
    await act(first, "save", { spec });
    await act(second, "save", {
      spec: { ...spec, after: first, requires: "rope" },
    });
    await act(first, "save", { spec: { ...spec, after: second } }, 400);
    await act(second, "start", {}, 409);
    await act(first, "start");
    await act(first, "roll", { heroId: a.h.id, rolls: [20] });
    await act(first, "roll", { heroId: b.h.id, rolls: [20] });
    await act(first, "finish");
    expect(JSON.stringify(await run(b, "read"))).toContain("Путь открыт");
    expect(JSON.stringify(await run(b, "read"))).not.toContain("Ловушка");
    await act(second, "start");
    await act(second, "cancel");
    const path = randomUUID(),
      city = randomUUID(),
      forest = randomUUID();
    await act(path, "save", {
      spec: {
        ...spec,
        mode: "story",
        title: "Дым",
        options: ["В город", "В лес"],
      },
    });
    await act(city, "save", {
      spec: { ...spec, location: "Город", after: path, outcome: "В город" },
    });
    await act(forest, "save", {
      spec: { ...spec, location: "Лес", after: path, outcome: "В лес" },
    });
    await act(path, "start");
    await act(path, "finish", { choice: "Иное" }, 400);
    await act(path, "finish", { choice: "В город" });
    await act(forest, "start", {}, 409);
    await moveAll("Город");
    await act(city, "start");
    await act(city, "cancel");
    await moveAll("");
    const parallel = randomUUID(),
      trigger = randomUUID(),
      ambush = randomUUID();
    await act(parallel, "save", { spec });
    await act(trigger, "save", {
      spec: {
        ...spec,
        private: true,
        success: { ...spec.success, ends: false },
      },
    });
    await run(master, "battle", {
      op: "save",
      monsters: ["wolf"],
      title: "Засада",
      id: ambush,
      after: trigger,
      outcome: "success",
      auto: true,
      opening: "outcome",
    });
    await act(parallel, "start");
    await act(parallel, "roll", { heroId: b.h.id, rolls: [7] });
    await act(trigger, "start", { heroId: a.h.id });
    await act(trigger, "roll", { heroId: a.h.id, rolls: [20] });
    expect((await act(trigger, "finish")).battles[0].phase).toBe("draft");
    const auto = (await act(trigger, "close")).battles[0];
    expect(auto.phase).toBe("active");
    expect(
      (await run(a, "read")).challenges.some((c: any) => c.id === parallel),
    ).toBe(false);
    await run(a, "check", { op: "rollSelf", id: parallel }, 409);
    const plan = randomUUID();
    await act(plan, "save", { spec });
    const board = await run(master, "read");
    const visible = new Set(
      [...board.challenges, ...board.battles]
        .filter((e) => !e.location && (e.phase === "draft" || e.id === ambush))
        .map((e) => e.id),
    );
    const previous = board.eventOrder.filter((key: string) => visible.has(key));
    const reordered = await run(master, "orderEvents", {
      from: plan,
      to: ambush,
      previous,
    });
    expect(reordered.eventOrder.indexOf(parallel)).toBe(
      board.eventOrder.indexOf(parallel),
    );
    await act(parallel, "roll", { heroId: a.h.id, rolls: [7] }, 409);
    const returned = await run(master, "battle", {
      op: "reset",
      revision: auto.revision,
      id: ambush,
    });
    expect(
      (await run(a, "read")).challenges.some((c: any) => c.id === parallel),
    ).toBe(true);
    expect(returned.battles[0]).toMatchObject({
      phase: "draft",
      fighters: [],
      opening: "outcome",
    });
    expect(
      returned.challenges[0].participants.find((p: any) => p.id === b.h.id)
        .rolls,
    ).toEqual([7]);
    await act(plan, "cancel");
    await act(parallel, "delete");
    await act(trigger, "cancel");
    await run(master, "battle", {
      op: "cancel",
      id: ambush,
      revision: returned.battles[0].revision,
    });
    for (const result of ["success", "failure"]) {
      const parent = randomUUID(),
        success = randomUUID(),
        failure = randomUUID();
      await act(parent, "save", {
        spec: {
          ...spec,
          dc: 10,
          private: true,
          success: undefined,
          failure: undefined,
          tiers: [],
        },
      });
      for (const [child, outcome] of [
        [success, "success"],
        [failure, "failure"],
      ]) {
        await act(child, "save", {
          spec: { ...spec, private: true, auto: true, after: parent, outcome },
        });
      }
      await act(parent, "start", { heroId: a.h.id });
      await act(parent, "roll", {
        heroId: a.h.id,
        rolls: [result === "success" ? 20 : 1],
      });
      const branches = (await act(parent, "finish")).challenges;
      for (const [child, outcome] of [
        [success, "success"],
        [failure, "failure"],
      ]) {
        expect(branches.find((c: any) => c.id === child)?.phase).toBe(
          result === outcome ? "active" : "draft",
        );
        await act(child, "cancel");
      }
    }
    const id = randomUUID();
    await run(master, "economy", {
      id: randomUUID(),
      op: "grant",
      item: "healing",
      qty: 1,
      userId: a.uid,
      reason: "Тест",
    });
    await run(master, "battle", {
      op: "save",
      monsters: ["wolf", "wolf"],
      title: "Стая",
      location: "Поле",
      opening: "outcome",
      id,
      after: first,
    });
    expect((await run(a, "read")).battles).toHaveLength(0);
    await moveAll("Поле");
    let battle: Battle = (
      await run(master, "battle", { op: "start", id, revision: 0, exclude: [] })
    ).battles[0];
    expect(battle.opening).toBe("heroes");
    const wolves = battle.fighters.filter((f) => f.monster);
    expect(wolves[0].initiative).toBe(wolves[1].initiative);
    expect(battle.fighters).toHaveLength(4);
    async function step(op: string, data = {}, who = master, status = 200) {
      const result = await run(
        who,
        "battle",
        { id, revision: battle.revision, op, ...data },
        status,
      );
      if (status === 200) battle = result.battles[0];
    }
    async function turn(id: string) {
      for (let i = 0; i < 5 && battle.fighters[battle.index].id !== id; i++)
        await step("end");
      expect(battle.fighters[battle.index].id).toBe(id);
    }
    await step("undo", {}, master, 409);
    await run(a, "previewRoll", { formula: "1к20" }, 403);
    const preview = await run(master, "previewRoll", { formula: "2к6+1к4+4" });
    expect(rolled("2к6+1к4+4", preview.values)).not.toBeNull();
    expect((await run(master, "read")).battles[0].revision).toBe(
      battle.revision,
    );
    await step("adjust", { target: wolves[0].id, delta: -999 });
    expect(battle.endsAt).toBeUndefined();
    await step("adjust", { target: wolves[1].id, delta: -999 });
    expect(battle.resolution).toBe("victory");
    const deadline = battle.endsAt!;
    expect(deadline - Date.now()).toBeGreaterThan(27000);
    expect((await run(a, "read")).battles[0].endsAt).toBe(deadline);
    await step("end", {}, master, 409);
    await step("finish", {}, a, 403);
    await step("undo");
    expect(battle.endsAt).toBeUndefined();
    await step("undo");
    await step("adjust", { target: a.h.id, delta: -999 });
    await step("adjust", { target: b.h.id, delta: -b.h.hp });
    expect(battle.endsAt).toBeUndefined();
    await step("adjust", { target: b.h.id, delta: -999 });
    expect(battle.resolution).toBe("defeat");
    await step("adjust", { target: b.h.id, delta: 1 });
    expect(battle.endsAt).toBeUndefined();
    for (let i = 0; i < 4; i++) await step("undo");
    expect(battle.resolution).toBeUndefined();
    const firstActor = battle.fighters[battle.index].id;
    await step("end");
    await step("end");
    await step("undo", {}, a, 403);
    {
      const path = "Дом";
      await run(
        master,
        "place",
        {
          op: "event",
          kind: "battle",
          id: battle.id,
          from: battle.location,
          path,
          phase: "active",
          revision: battle.revision,
          withParty: true,
        },
        409,
      );
      expect((await run(master, "read")).battles[0].location).toBe("Поле");
      expect((await run(a, "read")).battles[0].id).toBe(battle.id);
    }
    await run(master, "place", { op: "save", path: "Поле", name: "Поляна" });
    await step("undo");
    expect(battle.location).toBe("Поляна");
    await step("undo");
    expect(battle.location).toBe("Поляна");
    await run(master, "place", { op: "save", path: "Поляна", name: "Поле" });
    expect(battle.fighters[battle.index].id).toBe(firstActor);
    expect(battle.round).toBe(1);
    expect(battle.undoLabel).toBeUndefined();
    await turn(a.h.id);
    await step("adjust", { target: a.h.id, delta: -2 });
    const beforeWind = [...battle.actions];
    await step("request", { actionType: "bonus", digital: true }, a);
    expect(battle.last).toContain("восстановлено 2 ОЗ");
    expect(battle.bonus).toBe(false);
    expect(battle.actions).toEqual(beforeWind);
    await step("request", { actionType: "bonus", digital: true }, a, 400);
    await step("undo");
    expect(battle.bonus).toBe(true);
    await step("undo");
    const potions = async () =>
      (await run(a, "read")).members.find((m: any) => m.userId === a.uid).bag
        .items.healing ?? 0;
    const firstTransfer = await run(a, "economy", {
      id: randomUUID(),
      op: "transfer",
      userId: b.uid,
      item: "healing",
      qty: 1,
      battleRevision: battle.revision,
    });
    battle = firstTransfer.battles[0];
    expect(await potions()).toBe(0);
    await step("undo");
    expect(await potions()).toBe(1);
    await step("mode", { mode: "adv" }, a, 403);
    await step("mode", { mode: "dis" });
    await step(
      "request",
      {
        actionType: "attack",
        target: wolves[0].id,
        attack: 0,
        digital: true,
        mode: "adv",
        rolls: [90, 91],
      },
      a,
    );
    expect(battle.last).toContain("к20:");
    expect(battle.last).not.toContain("90");
    await step("undo");
    expect(battle.turnMode).toBe("dis");
    await step("undo");
    await turn(wolves[0].id);
    await run(
      a,
      "economy",
      {
        id: randomUUID(),
        op: "transfer",
        userId: b.uid,
        item: "healing",
        qty: 1,
        battleRevision: battle.revision,
      },
      409,
    );
    const attack = { attack: 0, target: a.h.id, rolls: [20], mode: "normal" };
    await step("attack", attack, a, 403);
    await step("attack", attack);
    expect(battle.pending?.formula).toBe("4к4+2");
    expect((await run(a, "read")).battles[0].pending).toEqual(battle.pending);
    const revision = battle.revision;
    await step("damage", { rolls: [4] });
    await step("damage", { revision, rolls: [4] }, master, 409);
    await step("undo");
    expect(battle.pending?.critical).toBe(true);
    expect(battle.fighters.find((f) => f.id === a.h.id)?.hp).toBe(a.h.hp);
    await step("undo", { revision }, master, 409);
    await step("damage", { rolls: [4] });
    await turn(a.h.id);
    await step(
      "request",
      { actionType: "use", item: "healing", target: a.h.id },
      a,
    );
    await step("use", { roll: 2 }, a, 403);
    await step("use", { roll: 2 });
    await step("undo");
    expect(
      (await run(a, "read")).members.find((m: any) => m.userId === a.uid).bag
        .items.healing,
    ).toBe(1);
    await step("resolve", { roll: 999 }, a);
    await step("undo");
    await step("use", { roll: 2 });
    expect(battle.fighters.find((f) => f.id === a.h.id)?.hp).toBe(a.h.hp - 2);
    await turn(b.h.id);
    await step(
      "request",
      { actionType: "attack", target: wolves[1].id, attack: 0, mode: "normal" },
      b,
    );
    await step("attack", { rolls: battle.round === 1 ? [1, 1] : [1] });
    expect(battle.last).toContain("промах");
    const slots = async () =>
      (await run(b, "read")).members.find((m: any) => m.userId === b.uid).bag
        .slots;
    await turn(b.h.id);
    const cast = {
      actionType: "cast",
      spell: "missile",
      target: wolves[1].id,
      mode: "normal",
    };
    await step("request", { ...cast, spell: "cure" }, b, 400);
    await step("request", cast, b);
    await step("cast", {}, b, 403);
    await step("cast");
    expect(await slots()).toBe(1);
    await step("damage", { rolls: [3] });
    await step("undo");
    await step("undo");
    expect(await slots()).toBe(2);
    expect(battle.request?.spell).toBe("missile");
    await step("resolve", {}, a, 403);
    await step("resolve", {}, b);
    expect(await slots()).toBe(1);
    const oldTarget = battle.fighters.find((f) => f.id === wolves[1].id)!.hp;
    await step("resolve", { rolls: [999] }, b);
    expect(battle.fighters.find((f) => f.id === wolves[1].id)!.hp).toBeLessThan(
      oldTarget,
    );
    await step("undo");
    await step("damage", { rolls: [3] });
    await turn(b.h.id);
    await step("request", { ...cast, spell: "fire" }, b);
    await step("cast", { rolls: [1] });
    expect(await slots()).toBe(1);
    await step("adjust", { target: a.h.id, delta: -(a.h.hp - 2) });
    await turn(a.h.id);
    await step("death", { roll: 1 });
    expect(battle.fighters.find((f) => f.id === a.h.id)?.failure).toBe(2);
    await step("cancel");
    await moveAll("");
    expect(await slots()).toBe(2);
    const econ = (who: typeof b, op: string, status = 200) =>
      run(
        who,
        "economy",
        { id: randomUUID(), userId: b.uid, characterId: b.h.id, op },
        status,
      );
    await econ(b, "spendSlot");
    await econ(b, "restoreSlot", 403);
    await econ(master, "restoreSlot");
    expect(await slots()).toBe(2);
    await econ(b, "spendSlot");
    const restored = (await run(a, "read")).members.find(
      (m: any) => m.userId === a.uid,
    );
    expect(restored.hp).toBe(a.h.hp);
    expect(restored.bag.items.healing).toBe(1);
    await run(master, "hp", { id: randomUUID(), userId: a.uid, delta: -4 });
    const rest = {
      op: "short",
      day: 1,
      rests: 0,
      heroes: { [a.h.id]: { rolls: [10] }, [b.h.id]: { recover: true } },
    };
    await run(a, "rest", rest, 403);
    await run(master, "rest", rest);
    expect(await slots()).toBe(2);
    await run(master, "rest", { ...rest, rests: 1 }, 400);
    await run(master, "rest", { ...rest, rests: 1, heroes: {} });
    await run(master, "rest", { ...rest, rests: 2, heroes: {} }, 400);
    const tomorrow = await run(master, "rest", {
      op: "long",
      day: 1,
      rests: 2,
    });
    expect(tomorrow.day).toBe(2);
    expect(tomorrow.rests).toBe(0);
    const duel = randomUUID();
    await run(master, "battle", {
      op: "save",
      monsters: ["rat"],
      title: "Подвал",
      id: duel,
    });
    let fight = (
      await run(master, "battle", {
        op: "start",
        id: duel,
        revision: 0,
        exclude: [],
      })
    ).battles[0];
    for (let i = 0; i < 3 && fight.fighters[fight.index].id !== a.h.id; i++)
      fight = (
        await run(master, "battle", {
          op: "end",
          id: duel,
          revision: fight.revision,
        })
      ).battles[0];
    const transfer = {
      id: randomUUID(),
      op: "transfer",
      userId: b.uid,
      item: "healing",
      qty: 1,
      battleRevision: fight.revision,
    };
    const moved = await run(a, "economy", transfer);
    expect(moved.battles[0].actions).toHaveLength(0);
    expect(
      moved.members.find((m: any) => m.userId === b.uid).bag.items.healing,
    ).toBe(1);
    expect((await run(a, "economy", transfer)).battles[0].revision).toBe(
      fight.revision + 1,
    );
    expect(
      tomorrow.members.find((m: any) => m.userId === a.uid).bag.spentDice,
    ).toBe(0);
  } finally {
    await app.close();
  }
}, 30000);
it("даёт эльфам расовый заговор и учитывает подготовку заклинаний жреца", () => {
  const h = { ...sheet(initial, [14, 14, 14, 14, 14, 14]), id: "a" };
  const bag = starter(h);
  expect(spellbook(h, bag).spells).toHaveLength(0);
  expect(
    spellbook({ ...h, race: "elf", classId: "rogue" }, bag).spells[0].level,
  ).toBe(0);
  const cleric = spellbook({ ...h, classId: "cleric" }, bag);
  expect(cleric.prepared).toHaveLength(3);
  expect(cleric.spells.find((s) => s.id === "cure")?.kind).toBe("heal");
});
