import { validTraining } from "../src/skills.js";
import {
  base,
  equip,
  saveLoadout,
  starter,
  wearable,
} from "../src/equipment.js";
import { collectItems } from "./inheritance.js";
import type { FastifyInstance } from "fastify";
import type { Query, Execute } from "./accounts.js";
import { randomUUID } from "node:crypto";
import { uuid, fullName } from "../src/rooms.js";
import type { Character, Physique } from "../src/rules.js";

export function readPhysique(value: unknown): Physique {
  const { sex, fantasy, build } = (value ?? {}) as Partial<Physique>;
  ensure(
    (sex === "male" || sex === "female") &&
      typeof fantasy === "boolean" &&
      (build === undefined ||
        build === "slim" ||
        build === "regular" ||
        build === "strong"),
    "Проверьте комплекцию персонажа",
  );
  return { sex, fantasy, build };
}

function ensure(value: unknown, message: string, status = 400): asserts value {
  if (!value) throw Object.assign(new Error(message), { statusCode: status });
}
export async function characterService(
  app: FastifyInstance,
  q: Query,
  run: Execute,
  ticket: (cookie?: string) => string,
) {
  await q(
    "CREATE TABLE IF NOT EXISTS portraits(id uuid PRIMARY KEY,hero uuid UNIQUE NOT NULL REFERENCES characters(id) ON DELETE CASCADE,image text NOT NULL)",
  );
  app.get<{ Params: { id: string } }>(
    "/api/portrait/:id",
    async (req, reply) => {
      reply
        .header("Cache-Control", "private, no-store")
        .header("X-Content-Type-Options", "nosniff");
      ensure(uuid.test(req.params.id), "Фото недоступно", 404);
      const [row] = await run(() =>
        q(
          `SELECT p.image FROM portraits p JOIN characters c ON c.id=p.hero
 JOIN sessions s ON s.token=$1 AND s.expires>now() JOIN accounts a ON a.id=s.owner AND NOT a.blocked
 WHERE p.id=$2 AND (c.owner=s.owner OR EXISTS (
 SELECT 1 FROM seats t JOIN rooms r ON r.id=t.room
 WHERE (r.master=s.owner AND (t.candidate=c.id OR t.hero=c.id AND t.state='joined'))
 OR (t.hero=c.id AND t.state='joined' AND EXISTS (SELECT 1 FROM seats other WHERE other.room=t.room AND other.player=s.owner AND other.state='joined'))))`,
          [ticket(req.headers.cookie), req.params.id],
        ),
      );
      ensure(row, "Фото недоступно", 404);
      return reply.type("image/jpeg").send(Buffer.from(row.image, "base64"));
    },
  );
  return async function manage(
    uid: string,
    characters: Character[],
    body: Record<string, unknown>,
  ) {
    const hero = characters.find((h) => h.id === body.id);
    ensure(hero, "Персонаж не найден", 404);
    if (body.op === "equip" || body.op === "unequip") {
      const bag = starter(hero);
      const item = base.find((i) => i.id === body.item);
      ensure(
        item && bag.items[item.id] > 0 && wearable(item),
        "Выберите оружие или доспех из своего рюкзака",
      );
      if (body.op === "equip") equip(bag, item, base);
      else bag.equipped = bag.equipped.filter((id) => id !== item.id);
      saveLoadout(hero, bag);
      await q("UPDATE characters SET data=$1 WHERE id=$2 AND owner=$3", [
        JSON.stringify(hero),
        hero.id,
        uid,
      ]);
      return [];
    }
    const seats = await q(
      "SELECT room,hero,candidate,state FROM seats WHERE hero=$1 OR candidate=$1 FOR UPDATE",
      [hero.id],
    );
    const changed = new Set<string>(seats.map((s) => s.room));
    if (body.op === "physique") {
      hero.physique = readPhysique(body.physique);
      await q("UPDATE characters SET data=$1 WHERE id=$2 AND owner=$3", [
        JSON.stringify(hero),
        hero.id,
        uid,
      ]);
    } else if (body.op === "photo") {
      const photo = body.photo;
      if (photo === null) {
        await q("DELETE FROM portraits WHERE hero=$1", [hero.id]);
        delete hero.photo;
      } else {
        ensure(
          typeof photo === "string" &&
            photo.length <= 180000 &&
            /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo),
          "Нужна фотография JPEG",
        );
        const bytes = Buffer.from(photo, "base64");
        ensure(
          bytes.length > 100 && bytes.readUInt16BE(bytes.length - 2) === 0xffd9,
          "Файл повреждён",
        );
        if (body.physique !== undefined)
          hero.physique = readPhysique(body.physique);
        hero.photo = randomUUID();
        await q(
          "INSERT INTO portraits(id,hero,image) VALUES($1,$2,$3) ON CONFLICT(hero) DO UPDATE SET id=excluded.id,image=excluded.image",
          [hero.photo, hero.id, photo],
        );
      }
      await q("UPDATE characters SET data=$1 WHERE id=$2 AND owner=$3", [
        JSON.stringify(hero),
        hero.id,
        uid,
      ]);
    } else {
      ensure(
        (body.op === "delete" || body.op === "training") &&
          body.confirm === true,
        "Подтвердите изменение персонажа",
      );
      const [busy] = await q(
        `SELECT room FROM battles WHERE data->>'phase'='active' AND (data->'fighters' @> $1::jsonb OR data->'undo' ? $3)
 UNION ALL SELECT room FROM challenges WHERE data->>'phase'='active' AND (data->'participants' @> $1::jsonb OR data->'attempts' @> $2::jsonb) LIMIT 1`,
        [
          JSON.stringify([{ id: hero.id }]),
          JSON.stringify([{ participants: [{ id: hero.id }] }]),
          hero.id,
        ],
      );
      ensure(
        !busy,
        "Персонаж участвует в бою или проверке. Сначала завершите событие.",
        409,
      );
      if (body.op === "training") {
        ensure(!hero.training, "Владения уже выбраны", 409);
        ensure(
          validTraining(hero, body.training),
          "Проверьте владения класса и компетентность",
        );
        hero.training = {
          skills: body.training.skills,
          expertise: body.training.expertise,
        };
        await q("UPDATE characters SET data=$1 WHERE id=$2 AND owner=$3", [
          JSON.stringify(hero),
          hero.id,
          uid,
        ]);
        return [...changed];
      }
      for (const seat of seats) {
        if (seat.hero === hero.id && seat.state === "joined")
          await q("INSERT INTO room_events(room,id,text) VALUES($1,$2,$3)", [
            seat.room,
            randomUUID(),
            fullName(hero) + " · персонаж удалён",
          ]);
      }
      await q(
        "DELETE FROM trades WHERE data->>'fromHero'=$1 OR data->>'toHero'=$1",
        [hero.id],
      );
      await q("DELETE FROM potion_requests WHERE actor=$1 OR target=$1", [
        hero.id,
      ]);
      await q("UPDATE seats SET candidate=NULL WHERE candidate=$1", [hero.id]);
      await q(
        "UPDATE seats SET hero=NULL,active=false,state=CASE WHEN state='revoked' THEN state ELSE 'pending' END WHERE hero=$1",
        [hero.id],
      );
      await q(
        "DELETE FROM seats WHERE player=$1 AND hero IS NULL AND candidate IS NULL AND state='pending'",
        [uid],
      );
      for (const id of await collectItems(q, uid, hero)) changed.add(id);
      await q("DELETE FROM vitality WHERE hero=$1", [hero.id]);
      await q("DELETE FROM characters WHERE id=$1 AND owner=$2", [
        hero.id,
        uid,
      ]);
      characters.splice(characters.indexOf(hero), 1);
    }
    return [...changed];
  };
}
