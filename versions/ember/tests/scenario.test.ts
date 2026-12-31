import { it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { createApp } from "../server/app";
import { initial } from "../src/rules";
it("переносит сценарий без игроков, проверяет зависимости и восстанавливает только нужные элементы", async () => {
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
    const {
      sets: [pack],
    } = await post(master.cookie, "sets", {
      name: "Архив",
      items: [
        { name: "Карта", kind: "supply" },
        { name: "Лишний", kind: "supply" },
      ],
      monsters: [
        {
          name: "Дух",
          stats: [10, 10, 10, 10, 10, 10],
          speed: "30",
          hp: 8,
          ac: 13,
          cr: 1,
          features: [],
          skills: [],
          attacks: [],
        },
      ],
    });
    const item = pack.items[0].id,
      monster = pack.monsters[0].id;
    await post(
      master.cookie,
      "sets",
      {
        ...pack,
        items: [
          { id: item, kind: "armor", name: "Карта", ac: 11, dex: "none" },
        ],
      },
      409,
    );
    const { id: roomId } = await post(master.cookie, "rooms", {
      action: "create",
      setIds: [pack.id],
      name: "Тест",
      private: false,
    });
    const run = (who: typeof a, action: string, cmd = {}, status = 200) =>
      post(who.cookie, "rooms", { roomId, action, ...cmd }, status);

    await run(a, "join", { characterId: a.h.id });
    await run(a, "exportScenario", {}, 403);
    await run(a, "importScenario", {}, 403);
    const id = randomUUID();
    await run(master, "check", {
      op: "save",
      id,
      note: "Секрет",
      spec: {
        title: "Разведка",
        description: "Тропа",
        private: true,
        mode: "check",
        stat: 1,
        dc: 11,
        formula: "1к20",
        tiers: [],
        success: {
          text: "Удача",
          hp: 0,
          items: [{ threshold: 11, qty: 1, item }],
        },
      },
    });
    await run(master, "check", { op: "start", id, heroId: a.h.id });
    await run(master, "battle", {
      op: "save",
      id: randomUUID(),
      title: "Осада",
      monsters: [monster, monster, "goblin"],
      after: id,
      auto: true,
      outcome: "success",
      opening: "outcome",
      location: "Дом › Зал",
      requires: item,
      exclude: [a.h.id],
    });
    const file = await run(master, "exportScenario");
    expect(file.collections[0].items).toHaveLength(1);
    expect(file.collections[0].monsters).toHaveLength(1);
    expect(JSON.stringify(file)).not.toContain(a.h.id);
    expect(JSON.stringify(file)).not.toContain(a.uid);
    expect(file.events[0]).not.toHaveProperty("participants");
    file.events.reverse();
    file.locations[1].after = id;
    file.locations[1].note = "Подсказка";
    const other = await post(b.cookie, "rooms", {
      action: "create",
      name: "Копия",
      private: false,
    });
    const copy = (scenario: any, status = 200) =>
      post(
        b.cookie,
        "rooms",
        { roomId: other.id, action: "importScenario", scenario },
        status,
      );
    expect((await copy(file)).restored).toBe(2);
    const read = () =>
      post(b.cookie, "rooms", { action: "read", roomId: other.id });
    const snapshot = await read();
    const c = snapshot.challenges[0],
      fight = snapshot.battles[0];
    expect(c.phase).toBe("draft");
    expect(c.targets).toEqual([]);
    expect(c.id).not.toBe(id);
    expect(snapshot.eventNotes[c.id]).toBe("Секрет");
    expect(snapshot.places[1]).toMatchObject({
      after: c.id,
      note: "Подсказка",
      active: false,
    });
    expect(snapshot.eventOrder).toEqual([fight.id, c.id]);
    expect(fight.after).toBe(c.id);
    expect(fight.exclude).toEqual([]);
    expect(fight.monsters).toEqual([
      snapshot.customMonsters[0].id,
      snapshot.customMonsters[0].id,
      "goblin",
    ]);
    expect(fight.requires).toBe(c.success.items[0].item);
    expect(fight.requires).not.toBe(item);
    const broken = structuredClone(file);
    broken.events[1].formula = "нет";
    expect((await copy(broken, 400)).message).toMatch(
      /events\[1\].*Разведка.*формул/,
    );
    expect((await read()).eventOrder).toEqual(snapshot.eventOrder);
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/sets",
          headers: { cookie: b.cookie },
        })
      ).json().sets,
    ).toHaveLength(1);
    broken.events[1].formula = "1к20";
    broken.events[1].after = broken.events[0].id;
    expect((await copy(broken, 400)).message).toContain("цепочка");
    expect((await read()).eventOrder).toEqual(snapshot.eventOrder);
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/sets",
          headers: { cookie: b.cookie },
        })
      ).json().sets,
    ).toHaveLength(1);
    delete broken.events[1].after;
    broken.events[1].success.items[0].qty = -1;
    expect((await copy(broken, 400)).message).toContain("success.items[0].qty");
    pack.items[0].name = "Новая карта";
    await post(master.cookie, "sets", pack);
    expect(
      (await run(master, "importScenario", { scenario: file })).restored,
    ).toBe(0);
    const updated = await run(master, "exportScenario");
    expect(updated.collections[0].items[0].name).toBe("Новая карта");
    expect(updated.events[1].id).not.toBe(id);
    // The original owner kept the item, but removed the monster after clearing the room.
    await run(master, "importScenario", {
      scenario: { ...file, events: [], locations: [], collections: [] },
    });
    await post(master.cookie, "sets", {
      ...pack,
      version: pack.version + 1,
      monsters: [],
    });
    expect(
      (await run(master, "importScenario", { scenario: file })).restored,
    ).toBe(1);
    const partial = await run(master, "exportScenario");
    expect(partial.collections).toHaveLength(2);
    expect(partial.events[0].requires).toBe(item);
    expect(partial.events[0].monsters[0]).not.toBe(monster);
    expect(partial.events[0].monsters[0]).toBe(partial.events[0].monsters[1]);
    expect(
      partial.collections.find((p: any) => p.id === pack.id).items[0].name,
    ).toBe("Новая карта");
    const source = partial.events[1].id;
    await run(master, "check", { op: "start", id: source, heroId: a.h.id });
    await run(master, "check", {
      op: "roll",
      id: source,
      heroId: a.h.id,
      rolls: [1],
    });
    await run(master, "check", { op: "finish", id: source });
    const remaining = await run(master, "exportScenario");
    expect(remaining.events).toHaveLength(1);
    expect(remaining.events[0]).toMatchObject({
      title: "Осада",
      opening: "none",
      requires: item,
    });
    for (const key of ["after", "outcome", "auto"])
      expect(remaining.events[0]).not.toHaveProperty(key);
    expect(remaining.locations[1]).not.toHaveProperty("after");
    expect(JSON.stringify(remaining)).not.toContain(source);
    await copy(remaining);
  } finally {
    await app.close();
  }
}, 60000);
