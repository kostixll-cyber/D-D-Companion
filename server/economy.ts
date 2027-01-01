import { limits, charges, setCharges } from "../src/progression.js";
import { originals } from "./inheritance.js";
import { customMonster, validIcon } from "./custom.js";
import { spellbook } from "../src/magic.js";
import { dice } from "../src/dice.js";
import { parseForge, respectsGrade } from "../src/forge.js";
import { isRarity, rarity } from "../src/rarity.js";
import { randomUUID } from "node:crypto";
import type { Query } from "./accounts.js";
import {
  base,
  starter,
  coins,
  isCoin,
  geared,
  penalties,
  equip,
  slotMax,
  type Item,
  type Trade,
  type Pack,
} from "../src/equipment.js";
import { fullName, uuid, type Member } from "../src/rooms.js";

function ensure(
  value: unknown,
  message = "Некорректная операция",
  status = 400,
): asserts value {
  if (!value) throw Object.assign(Error(message), { statusCode: status });
}
function text(s: unknown, max = 70) {
  ensure(
    typeof s === "string" && s.trim() && s.length <= max,
    "Проверьте название или причину",
  );
  return s.trim();
}
export function custom(i: Item, source: string): Item {
  ensure(i && ["weapon", "armor", "supply"].includes(i.kind));
  const item: Item = {
    id: randomUUID(),
    name: text(i.name),
    description: i.description ? text(i.description, 300) : "",
    source,
    kind: i.kind,
    usable: i.kind === "supply" && i.usable === true,
  };
  if (i.rarity !== undefined) {
    ensure(isRarity(i.rarity), "Проверьте редкость предмета");
    item.rarity = i.rarity;
  }
  if (i.icon) {
    ensure(validIcon(i.icon), "Некорректная иконка");
    item.icon = i.icon;
  }
  if (i.kind !== "supply") {
    ensure(!i.training || ["free", "simple", "martial"].includes(i.training));
    item.training = i.training;
    if (i.kind === "weapon") item.heavy = i.heavy === true;
    else {
      ensure(
        i.minStrength === undefined ||
          (Number.isInteger(i.minStrength) &&
            i.minStrength >= 0 &&
            i.minStrength <= 30),
      );
      item.minStrength = i.minStrength;
      item.noisy = i.noisy === true;
    }
  }
  if (i.kind === "weapon") {
    ensure(
      dice(i.damage) && ["str", "dex", "best"].includes(i.stat ?? ""),
      "Укажите кости и характеристику оружия",
    );
    Object.assign(item, {
      damage: dice(i.damage)!.formula,
      addStat: i.addStat !== false,
      stat: i.stat,
      twoHanded: i.twoHanded === true,
    });
  }
  if (i.kind === "armor") {
    ensure(
      Number.isInteger(i.ac) &&
        i.ac! >= 1 &&
        i.ac! <= 30 &&
        ["full", "none", "limited"].includes(i.dex ?? ""),
      "Укажите КД от 1 до 30 и учёт ловкости",
    );
    Object.assign(item, { ac: i.ac, dex: i.dex, shield: i.shield === true });
  }
  if (i.forge !== undefined) {
    item.forge = parseForge(i.forge, item);
    ensure(item.forge && respectsGrade(item.forge, rarity(item)), "Проверьте оформление в Кузнице");
  }
  return item;
}
export async function economyService(
  q: Query,
  log: (room: string, description: string, id?: string) => Promise<void>,
) {
  for (const sql of [
    "CREATE TABLE IF NOT EXISTS potion_requests(id uuid primary key, room uuid references rooms(id),actor uuid,target uuid,item text,unique(room,actor))",
    "CREATE TABLE IF NOT EXISTS gear_sets(id uuid primary key,owner uuid references accounts(id),name text,version int,items jsonb,updated timestamptz default now())",
    "ALTER TABLE gear_sets ADD COLUMN IF NOT EXISTS monsters jsonb NOT NULL DEFAULT '[]'",
    "ALTER TABLE room_events ADD COLUMN IF NOT EXISTS notice jsonb",
    "ALTER TABLE rooms ADD COLUMN IF NOT EXISTS packs jsonb NOT NULL DEFAULT '[]'",
    "ALTER TABLE vitality ADD COLUMN IF NOT EXISTS bag jsonb",
    'ALTER TABLE characters ADD COLUMN IF NOT EXISTS wallet jsonb NOT NULL DEFAULT \'{"cp":0,"sp":0,"ep":0,"gp":0,"pp":0}\'',
    "CREATE TABLE IF NOT EXISTS trades(id uuid primary key,room uuid references rooms(id),data jsonb,expires bigint)",
    "CREATE INDEX IF NOT EXISTS trade_expiry ON trades(expires)",
  ])
    await q(sql);
  async function sets(uid: string, b?: Record<string, any>) {
    const changedRooms: string[] = [];
    if (b) {
      const name = text(b.name);
      ensure(
        Array.isArray(b.items) &&
          Array.isArray(b.monsters ?? []) &&
          b.items.length + (b.monsters?.length ?? 0) > 0,
        "Добавьте предметы или монстров, до 50 каждого вида",
      );
      ensure(
        !b.id || b.version === undefined || Number.isSafeInteger(b.version),
      );
      ensure(!b.id || (typeof b.id === "string" && uuid.test(b.id)));
      const [old] = b.id
        ? await q(
            "SELECT items,monsters FROM gear_sets WHERE id=$1 AND owner=$2 FOR UPDATE",
            [b.id, uid],
          )
        : [];
      ensure(
        b.items.length <= Math.max(50, old?.items.length ?? 0) &&
          (b.monsters?.length ?? 0) <= Math.max(50, old?.monsters.length ?? 0),
        "Лимит набора — 50 предметов и 50 монстров",
      );
      if (old) {
        const kinds = new Map(
          [...old.items, ...old.monsters].map((v) => [
            v.id,
            v.kind ?? "monster",
          ]),
        );
        for (const entry of [...b.items, ...(b.monsters ?? [])])
          ensure(
            entry &&
              (!kinds.has(entry.id) ||
                kinds.get(entry.id) ===
                  (b.items.includes(entry) ? entry.kind : "monster")),
            "Тип сохранённого элемента изменить нельзя",
            409,
          );
      }
      const items: Item[] = b.items.map((i: Item) => {
        const item = custom(i, name);
        if (old?.items.some((v: Item) => v.id === i.id)) item.id = i.id;
        return item;
      });
      if (items.some((i) => i.forge) || old?.items.some((i: Item) => i.forge)) {
        const [room] = await q("SELECT 1 FROM rooms WHERE master=$1 LIMIT 1", [
          uid,
        ]);
        ensure(room, "Кузница доступна мастеру комнаты", 403);
      }
      const monsters = (b.monsters ?? []).map((m: any) =>
        customMonster(m, old?.monsters ?? []),
      );
      ensure(
        new Set([...items, ...monsters].map((v) => v.id)).size ===
          items.length + monsters.length,
        "Повтор элемента набора",
      );
      if (b.id !== undefined) {
        ensure(typeof b.id === "string" && uuid.test(b.id));
        const rows = await q(
          "UPDATE gear_sets SET name=$1,items=$2,monsters=$6,version=version+1,updated=now() WHERE id=$3 AND owner=$4 AND ($5::int IS NULL OR version=$5) RETURNING id,version",
          [
            name,
            JSON.stringify(items),
            b.id,
            uid,
            b.version ?? null,
            JSON.stringify(monsters),
          ],
        );
        ensure(rows.length, "Набор недоступен или был изменён", 409);
        const linked = await q(
          "SELECT id,packs FROM rooms WHERE master=$1 AND packs @> $2::jsonb FOR UPDATE",
          [uid, JSON.stringify([{ id: b.id }])],
        );
        for (const row of linked) {
          const pack: Pack = row.packs.find((v: Pack) => v.id === b.id);
          const removed = pack.items.filter(
            (i) => !items.some((n) => n.id === i.id),
          );
          const previous = (pack.monsters ?? []).filter(
            (m) => !monsters.some((n: any) => n.id === m.id),
          );
          // Keep definitions still referenced by a bag, encounter or reward.
          for (const v of [...removed, ...previous]) {
            const refs = await q(
              "SELECT 1 FROM vitality WHERE room=$1 AND bag->'items' ? $2 UNION ALL SELECT 1 FROM challenges WHERE room=$1 AND strpos(data::text,$2)>0 UNION ALL SELECT 1 FROM battles WHERE room=$1 AND strpos(data::text,$2)>0 LIMIT 1",
              [row.id, v.id],
            );
            if (refs.length)
              ensure(
                false,
                "Нельзя удалить «" + v.name + "» — используется в комнате",
                409,
              );
          }
          Object.assign(pack, {
            name,
            version: rows[0].version,
            items,
            monsters,
          });
          await q("UPDATE rooms SET packs=$1 WHERE id=$2", [
            JSON.stringify(row.packs),
            row.id,
          ]);
          changedRooms.push(row.id);
        }
      } else
        await q(
          "INSERT INTO gear_sets(id,owner,name,version,items,monsters) VALUES($1,$2,$3,1,$4,$5)",
          [
            randomUUID(),
            uid,
            name,
            JSON.stringify(items),
            JSON.stringify(monsters),
          ],
        );
    }
    return {
      changedRooms,
      sets: await q(
        "SELECT id,name,version,items,monsters FROM gear_sets WHERE owner=$1 ORDER BY updated DESC",
        [uid],
      ),
    };
  }
  async function attach(uid: string, id: string, ids: unknown) {
    ensure(
      Array.isArray(ids) &&
        ids.every((s) => typeof s === "string" && uuid.test(s)) &&
        new Set(ids).size === ids.length,
    );
    const packs = (await sets(uid)).sets.filter((s) => ids.includes(s.id));
    ensure(packs.length === ids.length, "Набор недоступен", 403);
    await q("UPDATE rooms SET packs=$1 WHERE id=$2", [
      JSON.stringify(packs),
      id,
    ]);
  }
  async function expire() {
    const rows = await q(
      "DELETE FROM trades WHERE expires<=$1 RETURNING room,data",
      [Date.now()],
    );
    for (const r of rows)
      await log(r.room, "Обмен отклонён · истекли 20 секунд · " + r.data.label);
    return rows.map((r) => r.room as string);
  }
  async function snapshot(
    id: string,
    packs: Pack[],
    members: Member[],
    uid: string,
    master: boolean,
    b?: Record<string, any>,
    resolved = false,
    spendAction?: (catalog: Item[]) => Promise<void>,
  ) {
    const catalog = [...packs.flatMap((p) => p.items), ...base];
    const byId = (i: string) => catalog.find((v) => v.id === i);
    const find = (user: string) => {
      const m = members.find((u) => u.userId === user);
      ensure(m, "Участник недоступен", 409);
      return m;
    };
    for (const m of members) {
      if (!m.bag?.original) {
        m.bag ??= starter(m.character);
        originals(m.character, m.bag);
        await q("UPDATE vitality SET bag=$1 WHERE hero=$2 AND room=$3", [
          JSON.stringify(m.bag),
          m.character.id,
          id,
        ]);
      }
    }
    const now = Date.now();
    const trades: Trade[] = (
      await q(
        "SELECT data FROM trades WHERE room=$1 AND expires>$2 ORDER BY expires",
        [id, now],
      )
    ).map((t) => t.data);
    function label(item: string) {
      const name = isCoin(item) ? coins[item] : byId(item)?.name;
      ensure(name, "Предмет не найден");
      return name;
    }
    function count(m: Member, item: string) {
      return isCoin(item) ? m.wallet[item] : (m.bag.items[item] ?? 0);
    }
    async function adjust(m: Member, item: string, n: number) {
      const total = count(m, item) + n;
      ensure(
        Number.isSafeInteger(total) && total >= 0 && total <= 1e9,
        "Недостаточно предметов или превышен лимит",
        409,
      );
      if (n < 0) {
        if (m.bag.original?.[item])
          m.bag.original[item] = Math.min(m.bag.original[item], total);
        // Most recent awards are consumed first. A later grant never recreates a spent award.
        const lots = m.bag.finds?.[item] ?? [];
        let debit = -n;
        while (lots.length && debit > 0) {
          const lot = lots[lots.length - 1];
          const removed = Math.min(lot.qty, debit);
          lot.qty -= removed;
          debit -= removed;
          if (!lot.qty) lots.pop();
        }
      }
      if (isCoin(item)) {
        ensure(
          !(
            await q(
              "SELECT 1 FROM seats WHERE hero=$1 AND active AND room<>$2",
              [m.character.id, id],
            )
          ).length,
          "Кошелёк занят в другой кампании",
          409,
        );
        m.wallet[item] = total;
        await q("UPDATE characters SET wallet=$1 WHERE id=$2", [
          JSON.stringify(m.wallet),
          m.character.id,
        ]);
      } else if (total) m.bag.items[item] = total;
      else {
        delete m.bag.items[item];
        m.bag.waivers = m.bag.waivers?.filter((id) => id !== item);
        m.bag.equipped = m.bag.equipped.filter((v) => v !== item);
      }
    }
    async function move(from: Member, to: Member, item: string, n: number) {
      await adjust(from, item, -n);
      await adjust(to, item, n);
    }
    const name = (m: Member) => fullName(m.character);
    const tradeText = (from: Member, to: Member, item: string, n: number) =>
      name(from) + " → " + name(to) + " · " + label(item) + " × " + n;
    async function execute(cmd: Record<string, any>) {
      const { op, item, qty, userId, roll } = cmd;
      ensure(typeof cmd.id === "string" && uuid.test(cmd.id));
      if (
        (
          await q("SELECT 1 FROM room_events WHERE room=$1 AND id=$2", [
            id,
            cmd.id,
          ])
        ).length
      )
        return;
      const qtyOp = ["grant", "remove", "transfer"].includes(op);
      if (qtyOp) {
        ensure(
          Number.isInteger(qty) && qty > 0 && qty <= 1000000,
          "Количество от 1 до 1 000 000",
        );
        label(item);
      }
      let message = "";
      if (op === "accept" || op === "decline") {
        ensure(master, "Решение принимает мастер", 403);
        const t = trades.find((v) => v.id === cmd.tradeId);
        ensure(
          t && t.expires > Date.now(),
          "Время истекло или запрос уже закрыт",
          409,
        );
        const from = find(t.from),
          to = find(t.to);
        const description = tradeText(from, to, t.item, t.qty);
        if (op === "accept") {
          ensure(
            from.character.id === t.fromHero &&
              to.character.id === t.toHero &&
              from.active === (t.requester === t.from) &&
              to.active === (t.requester === t.to),
            "Статус или персонаж участника изменился",
            409,
          );
          await move(from, to, t.item, t.qty);
        }
        ensure(t.expires > Date.now(), "Время истекло", 409);
        await q("DELETE FROM trades WHERE id=$1", [t.id]);
        trades.splice(trades.indexOf(t), 1);
        message =
          (op === "accept" ? "Обмен подтверждён" : "Обмен отклонён") +
          " · " +
          description;
      } else if (op === "restoreSlot") {
        ensure(master, "Только мастер", 403);
        const m = find(userId);
        const n = cmd.circle ?? 1;
        ensure(
          m.character.id === cmd.characterId &&
            Number.isInteger(n) &&
            n > 0 &&
            charges(m.bag, n) < limits(m.character)[n - 1],
          "Все ячейки восстановлены",
        );
        setCharges(m.bag, n, charges(m.bag, n) + 1);
        message = name(m) + " · мастер вернул ячейку";
      } else if (op === "waiver") {
        ensure(master, "Только для мастера", 403);
        const target = find(userId);
        ensure(
          target.character.id === cmd.characterId &&
            target.bag.items[item] > 0 &&
            ["weapon", "armor"].includes(byId(item)?.kind ?? "") &&
            typeof cmd.enabled === "boolean",
          "Проверьте предмет и владельца",
        );
        target.bag.waivers = (target.bag.waivers ?? []).filter(
          (v) => v !== item,
        );
        if (cmd.enabled) target.bag.waivers.push(item);
        message =
          name(target) +
          " · " +
          label(item) +
          (cmd.enabled
            ? " · ограничения сняты мастером"
            : " · ограничения восстановлены");
      } else if (op === "transfer" && master) {
        const from = find(cmd.fromUserId),
          to = find(userId);
        ensure(
          from !== to &&
            from.character.id === cmd.fromCharacterId &&
            to.character.id === cmd.characterId,
          "Проверьте отправителя и получателя",
          409,
        );
        ensure(
          !from.bag.waivers?.includes(item) || cmd.resetConfirmed === true,
          "Подтвердите передачу без разрешения мастера",
          409,
        );
        await move(from, to, item, qty);
        message = "Мастер · " + tradeText(from, to, item, qty);
      } else if (op === "grant" || op === "remove") {
        ensure(master, "Только для мастера", 403);
        const target = find(userId);
        ensure(
          !cmd.characterId || cmd.characterId === target.character.id,
          "Персонаж изменился",
          409,
        );
        const reason = cmd.reason?.trim?.() ? text(cmd.reason, 140) : "";
        await adjust(target, item, op === "grant" ? qty : -qty);
        message =
          name(target) +
          (op === "grant" ? " · выдано " : " · изъято ") +
          label(item) +
          " × " +
          qty +
          (reason ? " · " + reason : "");
      } else {
        const actor = find(uid);
        const dressing =
          (op === "equip" || op === "unequip") &&
          cmd.actorId === actor.character.id;
        ensure(
          dressing ||
            (actor.active &&
              (!cmd.actorId || cmd.actorId === actor.character.id)),
          "Войдите в игру текущим героем",
          403,
        );
        const bag = actor.bag;
        if (op === "transfer") {
          ensure(
            !cmd.fromUserId && !cmd.fromCharacterId,
            "Указывать отправителя может только мастер",
            403,
          );
          if (byId(item)?.kind === "potion") await spendAction?.(catalog);
          const other = find(userId);
          ensure(
            other !== actor &&
              (!cmd.characterId || cmd.characterId === other.character.id),
            "Выберите другого героя",
          );
          ensure(
            !cmd.take || !other.active,
            "Нельзя забирать вещи активного героя",
            403,
          );
          const from = cmd.take ? other : actor,
            to = cmd.take ? actor : other;
          ensure(count(from, item) >= qty, "Недостаточно предметов", 409);
          ensure(
            !from.bag.waivers?.includes(item) || cmd.resetConfirmed === true,
            "Подтвердите передачу без разрешения мастера",
            409,
          );
          message = tradeText(from, to, item, qty);
          if (other.active) await move(from, to, item, qty);
          else {
            ensure(
              !trades.some((t) => t.requester === uid),
              "Дождитесь решения мастера",
              409,
            );
            const t = {
              id: cmd.id,
              from: from.userId,
              to: to.userId,
              fromHero: from.character.id,
              toHero: to.character.id,
              item,
              qty,
              requester: uid,
              expires: Date.now() + 20000,
              label: message,
            };
            await q("INSERT INTO trades VALUES($1,$2,$3,$4)", [
              t.id,
              id,
              JSON.stringify(t),
              t.expires,
            ]);
            trades.push(t);
            message = "Запрос обмена · " + message;
          }
        } else if (op === "prepare") {
          const book = spellbook(actor.character, bag);
          ensure(
            Array.isArray(cmd.prepared) &&
              cmd.prepared.length <= book.count &&
              (!book.count || cmd.prepared.length) &&
              cmd.prepared.every((id: string) =>
                book.options.some((o) => o.id === id),
              ),
            "Проверьте число подготовленных заклинаний",
          );
          ensure(
            !book.elf.length || book.elf.some((s) => s.id === cmd.elfSpell),
            "Выберите расовый заговор",
          );
          bag.prepared = [...new Set<string>(cmd.prepared)];
          if (book.elf.length) bag.elfSpell = cmd.elfSpell;
          message = name(actor) + " · подготовлена магия";
        } else if (op === "spendSlot") {
          ensure(
            !penalties(actor.character, bag, catalog).blocked,
            "Нет владения бронёй или щитом",
          );
          const n = cmd.circle ?? 1;
          ensure(
            Number.isInteger(n) &&
              n > 0 &&
              n <= limits(actor.character).length &&
              charges(bag, n) > 0,
            "Нет доступных ячеек",
          );
          if (cmd.spell === "armor") {
            ensure(
              spellbook(actor.character, bag).spells.some(
                (s) => s.id === "armor",
              ),
              "Заклинание не подготовлено",
            );
            ensure(
              !catalog.some(
                (i) =>
                  i.kind === "armor" &&
                  !i.shield &&
                  bag.equipped.includes(i.id),
              ),
              "Снимите доспехи",
            );
            bag.mageArmor = true;
          }
          setCharges(bag, n, charges(bag, n) - 1);
          message = name(actor) + " · израсходована ячейка " + n + "-го уровня";
        } else {
          const entry = byId(item);
          ensure(entry && count(actor, item) > 0, "Предмет отсутствует");
          if (op === "equip" || op === "unequip") {
            ensure(["weapon", "armor"].includes(entry.kind));
            if (op === "equip") equip(bag, entry, catalog);
            else bag.equipped = bag.equipped.filter((v) => v !== item);
            message =
              name(actor) +
              (op === "equip" ? " · экипировано · " : " · снято · ") +
              entry.name;
          } else {
            ensure(
              op === "use" && entry.usable,
              "Этот предмет нельзя расходовать",
            );
            ensure(!actor.dead && actor.hp > 0, "Герой без сознания");
            const target = find(userId ?? uid);
            ensure(
              target.active &&
                !target.dead &&
                (target === actor || entry.kind === "potion") &&
                (!cmd.characterId || cmd.characterId === target.character.id),
              "Цель недоступна",
            );
            message =
              name(actor) +
              (target === actor
                ? " · применено · "
                : " → " + name(target) + " · ") +
              entry.name;
            if (entry.dice && !resolved) {
              ensure(roll === undefined, "Бросок вводит только мастер", 403);
              ensure(target.hp < target.character.hp, "Здоровье уже полное");
              ensure(
                (
                  await q(
                    "INSERT INTO potion_requests VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id",
                    [cmd.id, id, actor.character.id, target.character.id, item],
                  )
                ).length,
                "Зелье уже ожидает решения",
                409,
              );
              return;
            }
            if (entry.dice) {
              ensure(
                Number.isInteger(roll) &&
                  roll >= entry.dice &&
                  roll <= entry.dice * 4,
                "Проверьте сумму костей без бонуса",
              );
              const healed = Math.min(
                target.character.hp - target.hp,
                roll + entry.bonus!,
              );
              ensure(healed > 0, "Здоровье уже полное");
              target.hp += healed;
              message += " · +" + healed + " ОЗ";
              if (target.hp === healed) message += " · снова в сознании";
            } else if (item === "arcane") {
              ensure(
                target.bag.slots < slotMax(target.character),
                "Нет потраченных ячеек 1-го уровня",
              );
              target.bag.slots++;
              message += " · +1 ячейка";
            } else if (item === "antitoxin")
              target.bag.antitoxinUntil = Date.now() + 3600000;
            await adjust(actor, item, -1);
          }
        }
      }
      for (const m of members)
        await q("UPDATE vitality SET bag=$1,hp=$2 WHERE room=$3 AND hero=$4", [
          JSON.stringify(m.bag),
          m.hp,
          id,
          m.character.id,
        ]);
      await log(id, message, cmd.id);
      if (op === "grant" || op === "remove")
        await q("UPDATE room_events SET notice=$1 WHERE room=$2 AND id=$3", [
          JSON.stringify({
            reason: cmd.reason?.trim?.() || undefined,
            hero: find(userId).character.id,
            op,
            label: label(item),
            qty,
          }),
          id,
          cmd.id,
        ]);
    }
    if (b) await execute(b);
    for (const m of members) m.character = geared(m.character, m.bag, catalog);
    return {
      catalog,
      packs: packs.map(({ id, name, version }) => ({ id, name, version })),
      potions: (
        await q(
          "SELECT id,actor,target,item FROM potion_requests WHERE room=$1",
          [id],
        )
      ).filter(
        (p) =>
          master ||
          members.some((m) => m.userId === uid && m.character.id === p.actor),
      ),
      trades: trades.filter((t) => master || t.requester === uid),
      serverTime: Date.now(),
    };
  }
  return { sets, attach, expire, snapshot };
}
