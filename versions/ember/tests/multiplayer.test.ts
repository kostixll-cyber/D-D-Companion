import { missileFormula, splitDarts } from "../src/areaSpells";
import { rolled } from "../src/dice";
import { growSlots, charges } from "../src/progression";
import { limits, advance, xp, choicesFor } from "../src/progression";
import { spellbook } from "../src/magic";
import { sheet, type Character } from "../src/rules";
import { starter } from "../src/equipment";
import { suggested } from "../src/skills";
it("Повышение уровня всех классов, компетентность и доступные круги", () => {
  for (const classId of ["wizard", "cleric", "rogue", "fighter"] as const) {
    let h: Character = {
      ...sheet({ ...initial, classId }, [10, 10, 10, 10, 10, 10]),
      id: randomUUID(),
      xp: 355000,
    };
    h.training = suggested(h);
    for (let n = 2; n <= 20; n++) {
      const stat = Math.floor(n / 4) % 6;
      h = advance(h, {
        stats: [stat, stat],
        expert: choicesFor(h).expert.slice(0, 2),
      });
      const magic = classId === "wizard" || classId === "cleric";
      expect(limits(h).length).toBe(magic ? Math.min(9, Math.ceil(n / 2)) : 0);
      if (magic)
        expect(
          spellbook(h, starter(h)).options.some(
            (s) => s.level === limits(h).length,
          ),
        ).toBe(true);
    }
    if (classId === "rogue") expect(h.training?.expertise).toHaveLength(4);
    expect(() => advance(h, {})).toThrow();
  }
});
import { createApp } from "../server/app";
import { it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { initial } from "../src/rules";
it("Ячейка IX круга позволяет распределить 11 дротиков по разным целям", () => {
  const all = Array.from({ length: 11 }, (_, n) => String(n));
  expect(
    rolled(
      missileFormula(all),
      all.map(() => 2),
    ),
  ).toBe(33);
  expect(splitDarts(["a", "b", "a"])).toEqual([
    { id: "a", count: 2 },
    { id: "b", count: 1 },
  ]);
});
it("Новые ячейки не восстанавливают потраченные, волшебник выбирает два заклинания", () => {
  const h = {
    ...sheet({ ...initial, classId: "wizard" }, [10, 10, 10, 10, 10, 10]),
    xp: 900,
    id: randomUUID(),
  };
  const bag = starter(h);
  bag.slots = 0;
  const second = advance(h, {});
  growSlots(bag, second, h);
  expect(bag.slots).toBe(1);
  expect(() => advance(second, { spells: ["fireball", "misty"] })).toThrow();
  const third = advance(second, { spells: ["web", "misty"] });
  growSlots(bag, third, second);
  expect(charges(bag, 1)).toBe(2);
  expect(charges(bag, 2)).toBe(2);
  expect(
    spellbook(third, bag)
      .options.filter((s) => s.level === 2)
      .map((s) => s.id)
      .sort(),
  ).toEqual(["misty", "web"]);
});
it("Характеристики ограничены 20, Умелый выдаёт три разных владения вместо характеристик", () => {
  const h = {
    ...sheet(initial, [19, 10, 10, 10, 10, 10]),
    level: 3,
    id: randomUUID(),
    xp: 2700,
    training: suggested(initial),
  };
  expect(() => advance(h, { stats: [0, 1] })).toThrow();
  const skills = choicesFor(h).skills.slice(0, 3);
  expect(() =>
    advance(h, { skills: [skills[0], skills[0], skills[1]] }),
  ).toThrow();
  const next = advance(h, { skills });
  expect(next.values).toEqual(h.values);
  expect(next.training.skills).toHaveLength(5);
  expect(advance(h, { stats: [2, 2] }).hp).toBe(h.hp + 10);
});
it("Две локации с независимыми боями, награда, голосование и удаление кампании", async () => {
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
    const promote = async (hero: typeof b, level: number) => {
      const args = {
        heroId: hero.h.id,
        userId: hero.uid,
        xp: xp[level - 1],
        level,
      };
      await run(hero, "progress", { ...args, op: "milestone" }, 403);
      await run(master, "progress", { ...args, op: "milestone" });
      return run(hero, "progress", { ...args, xp: xp[level], op: "level" });
    };
    await promote(b, 1);
    const leveled = await promote(b, 2);
    const wiz = (state: any) =>
      state.members.find((m: any) => m.userId === b.uid);
    expect(wiz(leveled).character.level).toBe(3);
    expect(wiz(leveled).bag.higher[2]).toBe(2);
    const prepare = async (spell: string) =>
      run(b, "economy", { id: randomUUID(), op: "prepare", prepared: [spell] });
    await prepare("missile");
    const skirmish = randomUUID();
    await run(master, "battle", {
      op: "save",
      id: skirmish,
      title: "Магия",
      monsters: ["wolf", "wolf", "goblin", "skeleton"],
    });
    let scene = (
      await run(master, "battle", { op: "start", id: skirmish, revision: 0 })
    ).battles[0];
    const go = async (who: typeof b, op: string, data = {}, status = 200) => {
      const state = await run(
        who,
        "battle",
        { id: skirmish, revision: scene.revision, op, ...data },
        status,
      );
      if (status === 200)
        scene = state.battles.find((x: any) => x.id === skirmish);
      return state;
    };
    async function wizardTurn() {
      for (let i = 0; i < 8 && scene.fighters[scene.index].id !== b.h.id; i++)
        await go(master, "end");
    }
    await wizardTurn();
    const [x, y] = scene.fighters
      .filter((f: any) => f.monster === "wolf")
      .map((f: any) => f.id);
    const spell = {
      actionType: "cast",
      spell: "missile",
      mode: "normal",
      circle: 2,
      target: x,
      digital: true,
    };
    await go(b, "request", { ...spell, targets: [x, y] }, 400);
    await go(b, "request", { ...spell, targets: [x, x, y, y] });
    expect(scene.pending.formula).toBe("2к4+2к4+4");
    const find = (id: string) => scene.fighters.find((f: any) => f.id === id);
    const hp = find(x).hp;
    await go(master, "damage", { rolls: [4, 3] });
    expect(find(x).hp).toBe(hp - 6);
    expect(find(y).hp).toBe(hp - 5);
    await go(master, "undo");
    expect(find(x).hp).toBe(hp);
    expect(find(y).hp).toBe(hp);
    expect(wiz(await go(master, "undo")).bag.higher[2]).toBe(2);
    await go(master, "reset");
    await prepare("sleep");
    await go(master, "start");
    await wizardTurn();
    const foes = scene.fighters.filter((f: any) => f.monster);
    const goblin = foes.find((f: any) => f.monster === "goblin").id;
    const idsInArea = foes.map((f: any) => f.id);
    await go(b, "request", {
      ...spell,
      spell: "sleep",
      target: idsInArea[0],
      targets: idsInArea,
    });
    expect(scene.pending.formula).toBe("7к8");
    await go(master, "damage", { rolls: [17] });
    expect(find(goblin).sleep).toBeGreaterThan(0);
    expect(scene.fighters.filter((f: any) => f.sleep)).toHaveLength(1);
    await go(master, "adjust", { target: goblin, delta: -1 });
    expect(find(goblin).sleep).toBeUndefined();
    await go(master, "delete");
    const ids = [randomUUID(), randomUUID()];
    for (const [i, who] of [a, b].entries()) {
      const location = i ? "Башня" : "Лес";
      await run(master, "battle", {
        id: ids[i],
        op: "save",
        location,
        title: "Волки",
        monsters: ["wolf"],
      });
      await run(master, "place", {
        op: "move",
        path: location,
        userId: who.uid,
      });
    }
    const start = (i: number) =>
      run(master, "battle", { op: "start", id: ids[i], revision: 0 });
    await start(0);
    await run(master, "place", { op: "move", path: "Башня", userId: "*" }, 409);
    const id = randomUUID();
    const outcome = {
      text: "Монеты",
      hp: -2,
      items: [{ qty: 3, item: "gp", threshold: 1 }],
    };
    await run(master, "check", {
      op: "save",
      id,
      spec: {
        title: "Тайник",
        location: "Башня",
        description: "Золото",
        private: true,
        formula: "1к20+4",
        mode: "check",
        stat: 1,
        dc: 1,
        tiers: [],
        success: outcome,
        failure: outcome,
      },
    });
    await run(master, "check", { op: "start", id });
    const read = () => run(b, "read");
    const me = (room: any) => room.members.find((m: any) => m.userId === b.uid);
    const room = await read();
    await run(b, "economy", {
      id: randomUUID(),
      op: "prepare",
      prepared: ["armor"],
    });
    const gold = me(room).wallet.gp;
    await run(b, "check", {
      op: "rollSelf",
      heroId: b.h.id,
      id,
      revision: room.challenges[0].revision,
    });
    expect(me(await read()).wallet.gp).toEqual(gold + 3);
    expect(
      (await start(1)).battles.filter((x: any) => x.phase === "active"),
    ).toHaveLength(2);
    expect((await read()).battles).toHaveLength(1);
    const ac = me(room).character.ac;
    let fight = (await read()).battles[0];
    const step = async (who: typeof b, op: string, args = {}) => {
      const state = await run(who, "battle", {
        id: ids[1],
        revision: fight.revision,
        op,
        ...args,
      });
      fight = state.battles.find((x: any) => x.id === ids[1]);
      return state;
    };
    if (fight.fighters[fight.index].id !== b.h.id) await step(master, "end");
    const cast = () =>
      step(b, "request", {
        actionType: "cast",
        spell: "armor",
        target: b.h.id,
        mode: "normal",
        digital: true,
      });
    expect(me(await cast()).character.ac).toBe(ac + 3);
    expect(fight.fighters.find((x: any) => x.id === b.h.id).ac).toBe(ac + 3);
    expect(me(await step(master, "undo")).character.ac).toBe(ac);
    await cast();
    for (const id of ids) {
      const fight = (await run(master, "read")).battles.find(
        (x: any) => x.id === id,
      );
      await run(master, "battle", {
        op: "delete",
        id,
        revision: fight.revision,
      });
    }
    await run(master, "check", { op: "cancel", id });
    expect(me(await read()).wallet.gp).toEqual(gold);
    expect(me(await read()).character.ac).toBe(ac);
    await run(b, "economy", {
      id: randomUUID(),
      op: "spendSlot",
      spell: "armor",
    });
    expect(me(await read()).character.ac).toBe(ac + 3);
    const day = { day: room.day, rests: room.rests };
    await run(a, "rest", { op: "long", ...day }, 403);
    expect(
      (await run(master, "previewHitDie", { heroId: b.h.id })).roll,
    ).toBeLessThanOrEqual(6);
    const vote = async () =>
      (await run(b, "voteRest", { op: "start", count: 1, ...day })).restVote.id;
    await run(a, "voteRest", { op: "no", voteId: await vote(), ...day });
    expect(me(await read()).bag.spentDice ?? 0).toBe(0);
    const done = await run(a, "voteRest", {
      op: "yes",
      voteId: await vote(),
      ...day,
    });
    expect(me(done).character.ac).toBe(ac);
    expect(done.rests).toBe(1);
    expect(me(done).bag.spentDice).toBe(1);
    await run(a, "deleteRoom", { confirm: "Тест" }, 403);
    await run(master, "deleteRoom", { confirm: "Тест" });
    await run(b, "read", {}, 404);
  } finally {
    await app.close();
  }
});
