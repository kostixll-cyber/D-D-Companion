import { isCoin, type Coin } from "../src/equipment.js";
async function changeWallet(
  q: Query,
  room: string,
  hero: string,
  coin: Coin,
  qty: number,
) {
  const [updated] = await q(
    "UPDATE characters SET wallet=jsonb_set(wallet,ARRAY[$2::text],to_jsonb((wallet->>$2)::bigint+$3::bigint)) WHERE id=$1 AND (wallet->>$2)::bigint+$3::bigint BETWEEN 0 AND 1000000000 AND NOT EXISTS(SELECT 1 FROM seats WHERE hero=$1 AND active AND room<>$4) RETURNING id",
    [hero, coin, qty, room],
  );
  check(
    updated,
    "Проверьте баланс кошелька и участие героя в других комнатах",
    409,
  );
}
import { local, locationKey } from "../src/rooms.js";
import { penalties } from "../src/equipment.js";
import { throwDice } from "./roll.js";
import { randomUUID } from "node:crypto";
import { gates } from "./gates.js";
import type { Query } from "./accounts.js";
import { dice, rolled } from "../src/dice.js";
import {
  earned,
  amount,
  spends,
  partyResult,
  winner,
  type Challenge,
  type Tier,
  type Spec,
  type Award,
} from "../src/checks.js";
import { equip, type Item, type Bag } from "../src/equipment.js";
import { advantageSource, threats, skills, testBonus } from "../src/skills.js";
import { fullName, uuid, type Member } from "../src/rooms.js";
function check(
  value: unknown,
  msg = "Проверьте параметры события",
  status = 400,
): asserts value {
  if (!value) throw Object.assign(Error(msg), { statusCode: status });
}
export function sharedLineup(c: Challenge) {
  return (
    c.phase === "active" &&
    !c.private &&
    !c.participants.some((p) => p.total !== undefined)
  );
}
export function canJoin(c: Challenge, m: Pick<Member, "place" | "bag">) {
  return local(m, c) && (!c.tool || m.bag.items[c.tool] >= amount(c));
}
export async function checkService(
  q: Query,
  log: (
    room: string,
    text: string,
    key?: string,
    place?: string,
  ) => Promise<void>,
) {
  await q(
    "CREATE TABLE IF NOT EXISTS challenges(id uuid primary key, room uuid references rooms(id), data jsonb not null, created timestamptz DEFAULT clock_timestamp())",
  );
  await q("DROP INDEX IF EXISTS one_challenge");
  await q("DROP INDEX IF EXISTS active_challenge");
  return async function processChecks(
    room: string,
    uid: string,
    master: boolean,
    members: Member[],
    catalog: Item[],
    cmd?: Record<string, any>,
  ) {
    const active = members.filter((m) => m.active && !m.dead);
    const hero = (id: string) => active.find((m) => m.character.id === id);
    function effects(c: Challenge, m: Member) {
      const gear = penalties(m.character, m.bag, catalog);
      const gearReason =
        c.stat < 2 && gear.blocked
          ? "Нет владения бронёй или щитом"
          : (c.skill === "stealth" || (c.stat === 1 && c.stealth)) &&
              gear.stealth
            ? "Шумный доспех"
            : undefined;
      const dis = c.disadvantage || gearReason;
      const advantageReason = advantageSource(
        m.character,
        c,
        m.bag.antitoxinUntil,
      );
      return {
        ...testBonus(m.character, c),
        gearReason,
        advantageReason,
        mode:
          c.advantage || advantageReason
            ? dis
              ? ("normal" as const)
              : ("adv" as const)
            : dis
              ? ("dis" as const)
              : ("normal" as const),
      };
    }
    function lineup(c: Challenge) {
      return active
        .filter(
          (m) =>
            canJoin(c, m) && (!c.private || c.targets.includes(m.character.id)),
        )
        .map((m) => ({
          id: m.character.id,
          userId: m.userId,
          name: fullName(m.character),
          ...effects(c, m),
        }));
    }
    const read = async () =>
      (
        await q(
          "SELECT data FROM challenges WHERE room=$1 AND (data->>'phase' IN ('draft','active') OR id IN (SELECT id FROM challenges WHERE room=$1 AND data->>'phase' IN ('done','cancelled') AND jsonb_array_length(data->'participants')>0 ORDER BY COALESCE((data->>'closedAt')::bigint,0) DESC,created DESC LIMIT 30)) ORDER BY (data->>'phase'='active') DESC,COALESCE((data->>'closedAt')::bigint,0) DESC,created DESC",
          [room],
        )
      ).map((r) => {
        const c = r.data as Challenge;
        // A shared check admits new holders until the first roll fixes the party.
        if (sharedLineup(c)) c.participants = lineup(c);
        for (const p of c.participants) {
          const m = hero(p.id);
          if (m && c.phase === "active" && p.total === undefined)
            Object.assign(p, effects(c, m));
        }
        return c;
      });
    const rows = await read();
    if (cmd) {
      const { op, id } = cmd;
      const gate = await gates(q, room, members, catalog);
      check(typeof id === "string" && uuid.test(id));
      check(
        master || op === "rollSelf",
        "Только мастер управляет событиями",
        403,
      );
      let c = rows.find((v) => v.id === id);
      if (c && cmd.revision !== undefined)
        check(
          cmd.revision === (c.revision ?? 0) ||
            (op === "rollSelf" &&
              Number.isInteger(cmd.revision) &&
              c.rollStart !== undefined &&
              cmd.revision >= c.rollStart &&
              cmd.revision < (c.revision ?? 0)),
          "Событие уже изменилось. Обновите карточку",
          409,
        );
      if (op === "save") {
        check(!c || c.phase === "draft", "Черновик уже закрыт", 409);
        const s = cmd.spec as Spec;
        check(
          s &&
            typeof s.title === "string" &&
            s.title.trim() &&
            s.title.length <= 100 &&
            typeof s.description === "string" &&
            s.description.length <= 1000,
          "Заполните название события",
        );
        const formula = dice(s.formula);
        check(formula, "Недопустимая формула");
        check(
          Number.isInteger(s.stat) &&
            s.stat >= 0 &&
            s.stat < 6 &&
            (s.dc === null ||
              (Number.isInteger(s.dc) && Math.abs(s.dc) <= 999)),
        );
        check(
          (s.threat === undefined ||
            (s.save === true &&
              typeof s.threat === "string" &&
              Object.hasOwn(threats, s.threat))) &&
            (s.save === undefined || typeof s.save === "boolean") &&
            (s.skill === undefined ||
              (!s.save &&
                (s.skill === "tools" ||
                  (typeof s.skill === "string" &&
                    Object.hasOwn(skills, s.skill) &&
                    skills[s.skill][1] === s.stat)))) &&
            (!s.stonework || s.skill === "history"),
          "Навык не соответствует характеристике или спасброску",
        );
        check(!s.auto || s.after, "Выберите предшествующее событие");
        check(typeof s.private === "boolean");
        check(
          ["check", "group", "individual", "story"].includes(s.mode) &&
            Array.isArray(s.tiers) &&
            s.tiers.length <= 40,
        );
        function rewards(items: Tier[], legacy = false): Tier[] {
          return items
            .map((t) => {
              const threshold =
                legacy && t?.threshold === undefined ? 1 : t?.threshold;
              check(
                t &&
                  Number.isInteger(threshold) &&
                  threshold >= 1 &&
                  threshold <= 20 &&
                  Number.isInteger(t.qty) &&
                  t.qty > 0 &&
                  t.qty <= 999 &&
                  (catalog.some((i) => i.id === t.item) ||
                    (legacy && typeof t.item === "string" && isCoin(t.item))),
                "Укажите предмет, количество и порог от 1 до 20",
              );
              return { threshold, item: t.item, qty: t.qty };
            })
            .sort((a, b) => b.threshold - a.threshold);
        }
        const tiers = s.mode === "story" ? [] : rewards(s.tiers);
        check(
          s.mode === "check" || s.mode === "story" || tiers.length,
          "Добавьте находки",
        );
        if (s.mode !== "story" && s.tool)
          check(
            catalog.some((i) => i.id === s.tool),
            "Предмет исполнителя не найден",
          );
        const tool =
          s.mode === "story" ? undefined : s.tool || s.requires || undefined;
        const consumable =
          s.mode !== "story" &&
          (s.consumable ??
            !!(s.tool && (s.success?.consume || s.failure?.consume)));
        const quantity = consumable ? (s.quantity ?? 1) : 1;
        check(
          (s.consumable === undefined || typeof s.consumable === "boolean") &&
            (!consumable || tool) &&
            Number.isInteger(quantity) &&
            quantity >= 1 &&
            quantity <= 999,
          "Укажите предмет и количество от 1 до 999",
        );
        function outcome(v: Spec["success"]) {
          if (!v)
            return consumable && s.consumable === undefined
              ? { text: "", hp: 0, items: [], consume: false }
              : undefined;
          check(
            typeof v.text === "string" &&
              v.text.length <= 2000 &&
              Number.isInteger(v.hp) &&
              Math.abs(v.hp) <= 999 &&
              Array.isArray(v.items) &&
              v.items.length <= 60,
          );
          check(
            (v.ends === undefined || typeof v.ends === "boolean") &&
              (v.consume === undefined || typeof v.consume === "boolean"),
          );
          const consume = consumable && (v.consume ?? s.consumable === true);
          if (
            !v.text &&
            !v.hp &&
            !v.items.length &&
            v.ends !== false &&
            consume === consumable
          )
            return;
          check(s.dc !== null, "Для последствий укажите сложность");
          return {
            ends: v.ends !== false,
            consume,
            text: v.text,
            hp: v.hp,
            items: rewards(v.items, true),
          };
        }
        if (s.mode === "story")
          check(
            Array.isArray(s.options) &&
              s.options.length >= 2 &&
              s.options.length <= 10 &&
              s.options.every(
                (x) => typeof x === "string" && x.trim() && x.length <= 100,
              ) &&
              new Set(s.options.map((x) => x.trim())).size === s.options.length,
            "Укажите от 2 до 10 разных вариантов",
          );
        c = {
          revision: (c?.revision ?? 0) + 1,
          auto: s.auto === true,
          tool,
          consumable,
          quantity,
          options:
            s.mode === "story" ? s.options!.map((x) => x.trim()) : undefined,
          success: s.mode === "story" ? undefined : outcome(s.success),
          failure: s.mode === "story" ? undefined : outcome(s.failure),
          id,
          ...gate.clean({ ...s, either: !consumable && s.either }, id),
          phase: "draft",
          title: s.title.trim(),
          description: s.description,
          stat: s.stat,
          skill: s.mode === "story" ? undefined : s.skill,
          save: s.mode !== "story" && s.save === true,
          threat: s.mode === "story" ? undefined : s.threat,
          stonework:
            s.mode !== "story" && s.skill === "history" && s.stonework === true,
          disadvantage:
            s.mode !== "story" && !s.advantage && s.disadvantage === true,
          stealth: !s.skill && !s.save && s.stat === 1 && s.stealth === true,
          advantage: s.mode !== "story" && s.advantage === true,
          formula: formula.formula,
          dc: s.mode === "story" ? null : s.dc,
          mode: !s.private && s.mode === "individual" ? "group" : s.mode,
          private: s.mode !== "story" && s.private,
          targets: [],
          tiers,
          participants: [],
          awards: [],
        };
        if (rows.some((v) => v.id === id))
          await q("UPDATE challenges SET data=$1 WHERE id=$2 AND room=$3", [
            JSON.stringify(c),
            id,
            room,
          ]);
        else
          await q(
            "INSERT INTO challenges(id,room,data) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
            [id, room, JSON.stringify(c)],
          ).then(async () => {
            check(
              (
                await q("SELECT id FROM challenges WHERE room=$1 AND id=$2", [
                  room,
                  id,
                ])
              ).length,
              "Создайте новый черновик",
              409,
            );
          });
      } else {
        check(c, "Событие недоступно", 404);
        const eligible = (m: Member) =>
          local(m, c!) && (!c!.tool || m.bag.items[c!.tool] >= amount(c!));
        if (op === "start" || op === "assign") {
          if (op === "start") {
            check(c.phase === "draft", "Событие уже запущено", 409);
            const separateGate = c.tool && c.requires && c.tool !== c.requires;
            check(
              separateGate
                ? gate.ready(c)
                : (c.either && c.requires) ||
                    gate.ready({ after: c.after, outcome: c.outcome }),
              "Условия запуска ещё не выполнены",
              409,
            );
            if (c.requires && !c.tool) c.tool = c.requires;
            if (
              c.either &&
              c.after &&
              !c.consumable &&
              c.requires === c.tool &&
              gate.ready({ after: c.after, outcome: c.outcome })
            )
              delete c.tool;
          } else {
            check(
              c.private &&
                c.phase === "active" &&
                (!c.participants.some((p) => p.total !== undefined) ||
                  cmd.discard === true),
              "Сначала подтвердите записанную попытку",
              409,
            );
          }
          const later =
            op === "start" &&
            c.private &&
            (cmd.heroId == null || cmd.heroId === "");
          if (c.private) {
            c.free = later;
            if (later) c.targets = [];
          }
          if (c.private && !later) {
            check(
              typeof cmd.heroId === "string" && hero(cmd.heroId),
              "Выберите активного героя",
            );
            c.targets = [cmd.heroId];
          }
          c.participants = lineup(c);
          check(
            c.participants.length ||
              later ||
              (op === "start" && !c.private && (c.tool || c.location)),
            c.tool
              ? "У исполнителя нет нужного предмета"
              : "Выберите активных героев для проверки",
            409,
          );
          c.queued = !c.participants.length;
          c.phase = "active";
        } else if (op === "advantage") {
          check(
            c.phase === "active" &&
              c.mode !== "story" &&
              !c.participants.some((p) => p.total !== undefined) &&
              typeof cmd.enabled === "boolean",
            "Измените преимущество до первого броска",
            409,
          );
          c.advantage = cmd.enabled;
          c.disadvantage = !cmd.enabled && cmd.disadvantage === true;
        } else if (op === "roll" || op === "rollSelf") {
          check(
            c.mode !== "story" && c.phase === "active",
            "Проверка закрыта",
            409,
          );
          if (op === "rollSelf" && c.private && !c.participants.length) {
            const candidate = hero(cmd.heroId);
            check(
              !master && candidate?.userId === uid,
              "Бросок доступен только своему герою",
              403,
            );
            check(
              eligible(candidate),
              "Проверьте локацию и наличие нужных предметов",
              409,
            );
            c.free = true;
            c.targets = [cmd.heroId];
            c.participants = lineup(c);
          }
          const p = c.participants.find((p) => p.id === cmd.heroId);
          check(p && hero(p.id)?.userId === p.userId, "Бросок недоступен", 403);
          check(
            eligible(hero(p.id)!),
            "У исполнителя нет нужного предмета",
            409,
          );
          check(p.total === undefined, "Бросок уже записан", 409);
          const digital = op === "rollSelf";
          if (digital)
            check(
              !master &&
                p.userId === uid &&
                cmd.revision !== undefined &&
                !cmd.rolls,
              "Бросок доступен только исполнителю",
              403,
            );
          const formula = c.formula;
          Object.assign(p, effects(c, hero(p.id)!));
          const twice = p.mode !== "normal";
          const faces: number[][] = [];
          const attempts = digital
            ? Array.from({ length: twice ? 2 : 1 }, (_, i) =>
                throwDice(formula, (faces[i] = [])),
              )
            : twice
              ? [cmd.rolls, cmd.second]
              : [cmd.rolls];
          check(
            attempts.every((values) => rolled(formula, values) !== null),
            "Введите сумму по каждой группе костей без бонуса",
          );
          const best = attempts.reduce((a, b) =>
            (
              p.mode === "dis"
                ? rolled(formula, b)! < rolled(formula, a)!
                : rolled(formula, b)! > rolled(formula, a)!
            )
              ? b
              : a,
          );
          if (twice) p.attempts = attempts;
          if (digital) p.faces = faces;
          const sum = rolled(formula, best);
          check(sum !== null);
          p.order =
            1 + c.participants.filter((v) => v.total !== undefined).length;
          delete c.queued;
          p.rolls = best;
          const roller = hero(p.id)!.character;
          const reliable =
            roller.classId === "rogue" &&
            roller.level >= 11 &&
            c.skill &&
            !c.save &&
            testBonus(roller, c).bonus > 0 &&
            formula === "1к20";
          p.total = (reliable ? Math.max(10, sum) : sum) + p.modifier;
          if (c.dc !== null) p.passed = p.total >= c.dc;
        } else if (op === "finish" && c.mode === "story") {
          check(
            c.phase === "active" && c.options?.includes(cmd.choice),
            "Выберите решение партии",
          );
          check(
            !c.tool || c.participants.length,
            "У активных героев нет нужного предмета",
            409,
          );
          c.result = cmd.choice;
          c.phase = "done";
        } else if (op === "close") {
          check(
            c.phase === "active" &&
              c.mode !== "story" &&
              !c.queued &&
              (c.success?.ends === false || c.failure?.ends === false) &&
              !c.participants.some((p) => p.total !== undefined),
            "Сначала подтвердите броски",
            409,
          );
          const last = c.attempts?.pop();
          if (last) Object.assign(c, last);
          c.phase = "done";
        } else if (op === "finish") {
          check(c.phase === "active", "Событие уже завершено", 409);
          const results = c.participants.filter(
            (p) => p.total !== undefined && hero(p.id),
          );
          check(
            results.length &&
              c.participants.every(
                (p) =>
                  p.total !== undefined ||
                  !hero(p.id) ||
                  !eligible(hero(p.id)!),
              ),
            "Ожидаются результаты активных героев",
          );
          check(
            results.every((p) => eligible(hero(p.id)!)),
            "У исполнителя нет нужного предмета",
            409,
          );
          c.token = randomUUID();
          const awards: Award[] = [];
          function reward(heroId: string, t: Tier) {
            const m = hero(heroId);
            check(
              m && c!.participants.some((p) => p.id === heroId),
              "Выберите активного получателя из участников",
            );
            const existing = awards.find(
              (a) => a.heroId === heroId && a.item === t.item,
            );
            if (existing) existing.qty += t.qty;
            else
              awards.push({
                heroId,
                item: t.item,
                qty: t.qty,
              });
          }
          if (
            c.mode === "check" ||
            c.mode === "group" ||
            (!c.private && c.mode === "individual")
          ) {
            const first = winner(results);
            for (const t of earned(c.tiers, first.total!)) reward(first.id, t);
          } else if (c.mode === "individual")
            for (const p of results)
              for (const t of earned(c.tiers, p.total!)) reward(p.id, t);
          const first = winner(results);
          for (const p of results) {
            const branch =
              p.passed === true
                ? c.success
                : p.passed === false
                  ? c.failure
                  : undefined;
            p.story = branch?.text;
            if (branch && (c.mode === "check" || p.id === first.id))
              for (const t of branch.items)
                if (!t.threshold || p.total! >= t.threshold) reward(p.id, t);
            const m = hero(p.id)!;
            if (spends(c, p.passed) && c.tool) {
              const bag = m.bag,
                item = c.tool;
              const lots = bag.finds?.[item] ?? [],
                qty = amount(c);
              const debits: { event: string; qty: number }[] = [];
              let left = qty;
              while (left && lots.length) {
                const lot = lots.at(-1)!;
                const count = Math.min(left, lot.qty);
                debits.push({ event: lot.event, qty: count });
                lot.qty -= count;
                left -= count;
                if (!lot.qty) lots.pop();
              }
              const original = Math.max(
                0,
                (bag.original?.[item] ?? 0) - (bag.items[item] - qty),
              );
              if (original) bag.original![item] -= original;
              p.spent = {
                waived: bag.waivers?.includes(item),
                original,
                item,
                qty,
                lots: debits,
                equipped:
                  bag.items[item] === qty && bag.equipped.includes(item),
              };
              bag.items[item] -= qty;
              if (!bag.items[item]) {
                delete bag.items[item];
                bag.waivers = bag.waivers?.filter((k) => k !== item);
                bag.equipped = bag.equipped.filter((i) => i !== item);
              }
              await q("UPDATE vitality SET bag=$1 WHERE room=$2 AND hero=$3", [
                JSON.stringify(bag),
                room,
                p.id,
              ]);
            }
            if (!branch) continue;
            p.delta =
              Math.max(0, Math.min(m.character.hp, m.hp + branch.hp)) - m.hp;
            if (p.delta)
              await q(
                "UPDATE vitality SET hp=hp+$1 WHERE room=$2 AND hero=$3",
                [p.delta, room, p.id],
              );
          }
          for (const a of awards) {
            const bag = hero(a.heroId)!.bag;
            bag.finds ??= {};
            bag.finds[a.item] ??= [];
            bag.finds[a.item].push({ event: c.token, qty: a.qty });
            if (isCoin(a.item))
              await changeWallet(q, room, a.heroId, a.item, a.qty);
            else {
              bag.items[a.item] = (bag.items[a.item] ?? 0) + a.qty;
              check(bag.items[a.item] <= 1e9, "Переполнение инвентаря");
            }
            await q("UPDATE vitality SET bag=$1 WHERE room=$2 AND hero=$3", [
              JSON.stringify(bag),
              room,
              a.heroId,
            ]);
          }
          const result = partyResult(c, results);
          if (result && c[result]?.ends === false) {
            (c.attempts ??= []).push({
              result,
              token: c.token,
              participants: c.participants,
              awards,
            });
            delete c.token;
            if (c.free) c.targets = [];
            c.participants = c.free
              ? []
              : c.private
                ? c.participants.map(({ id, userId, name, modifier }) => ({
                    id,
                    userId,
                    name,
                    modifier,
                  }))
                : active
                    .filter((m) => local(m, c!))
                    .map((m) => ({
                      id: m.character.id,
                      userId: m.userId,
                      name: fullName(m.character),
                      ...effects(c!, m),
                    }));
          } else {
            c.result = result;
            c.awards = awards;
            c.phase = "done";
          }
        } else if (["cancel", "reset", "delete"].includes(op)) {
          check(c.phase !== "cancelled", "Событие уже отменено", 409);
          if (op !== "cancel")
            check(c.phase === "active", "Событие уже закрыто", 409);
          for (const attempt of [c, ...(c.attempts ?? []).toReversed()]) {
            const token = attempt.token ?? id;
            for (const p of attempt.participants)
              if (p.delta)
                await q(
                  "UPDATE vitality v SET hp=greatest(0,least((h.data->>'hp')::int,v.hp-$1)) FROM characters h WHERE h.id=v.hero AND v.room=$2 AND v.hero=$3 AND NOT v.dead",
                  [p.delta, room, p.id],
                );
            for (const a of attempt.awards) {
              const [row] = await q(
                "SELECT bag FROM vitality WHERE room=$1 AND hero=$2 FOR UPDATE",
                [room, a.heroId],
              );
              if (!row) {
                check(
                  cmd.keepSpent === true,
                  "Персонаж удалён, награды переданы партии.",
                  409,
                );
                continue;
              }
              const bag: Bag = row.bag;
              const lots = bag.finds?.[a.item] ?? [];
              const spent =
                a.qty - (lots.find((l) => l.event === token)?.qty ?? 0);
              if (bag.finds)
                bag.finds[a.item] = lots.filter((l) => l.event !== token);
              check(
                !spent || cmd.keepSpent === true,
                "Награды уже использованы или переданы. Можно вернуть только оставшиеся вещи.",
                409,
              );
              if (isCoin(a.item)) {
                if (a.qty > spent)
                  await changeWallet(q, room, a.heroId, a.item, spent - a.qty);
                await q(
                  "UPDATE vitality SET bag=$1 WHERE room=$2 AND hero=$3",
                  [JSON.stringify(bag), room, a.heroId],
                );
                continue;
              }
              const left = (bag.items[a.item] ?? 0) - (a.qty - spent);
              check(left >= 0, "Требуется ручная корректировка остатков", 409);
              if (left) bag.items[a.item] = left;
              else {
                delete bag.items[a.item];
                bag.waivers = bag.waivers?.filter((k) => k !== a.item);
                bag.equipped = bag.equipped.filter((v) => v !== a.item);
              }
              await q("UPDATE vitality SET bag=$1 WHERE room=$2 AND hero=$3", [
                JSON.stringify(bag),
                room,
                a.heroId,
              ]);
            }
            for (const p of attempt.participants) {
              if (!p.spent) continue;
              const { item, source, equipped } = p.spent;
              const [row] = await q(
                "SELECT bag FROM vitality WHERE room=$1 AND hero=$2 FOR UPDATE",
                [room, p.id],
              );
              if (!row) continue;
              const bag: Bag = row.bag;
              if (p.spent.waived && !bag.waivers?.includes(item))
                (bag.waivers ??= []).push(item);
              if (p.spent.original && bag.original)
                bag.original[item] =
                  (bag.original[item] ?? 0) + p.spent.original;
              bag.items[item] = (bag.items[item] ?? 0) + (p.spent.qty ?? 1);
              check(bag.items[item] <= 1e9, "Переполнение инвентаря");
              const original = equipped && catalog.find((i) => i.id === item);
              if (original) {
                const restored = { ...bag };
                equip(restored, original, catalog);
                if (restored.equipped.length > bag.equipped.length)
                  bag.equipped = restored.equipped;
              }
              for (const debit of (
                p.spent.lots ?? (source ? [{ event: source, qty: 1 }] : [])
              ).toReversed()) {
                const lots = ((bag.finds ??= {})[item] ??= []),
                  lot = lots.find((l) => l.event === debit.event);
                if (lot) lot.qty += debit.qty;
                else lots.push(debit);
              }
              await q("UPDATE vitality SET bag=$1 WHERE room=$2 AND hero=$3", [
                JSON.stringify(bag),
                room,
                p.id,
              ]);
            }
          }
          c.phase = "cancelled";
        } else check(false);
        if (["done", "cancelled"].includes(c.phase)) c.closedAt = Date.now();
        const waiting = c.queued;
        if (c.phase !== "active") delete c.queued;
        if (
          (c.participants.length || waiting) &&
          op !== "roll" &&
          op !== "rollSelf"
        )
          await log(
            room,
            (
              {
                advantage: c.advantage
                  ? "Проверка с преимуществом"
                  : c.disadvantage
                    ? "Проверка с помехой"
                    : "Обычная проверка",
                start: waiting ? "Открыто событие" : "Начата проверка",
                assign: "Исполнитель · " + c.participants[0]?.name,
                finish:
                  c.phase === "active"
                    ? "Попытка · " +
                      (c.attempts?.at(-1)?.result === "success"
                        ? "Успех"
                        : "Провал")
                    : "Завершена проверка",
                close: "Завершена проверка вручную",
                reset: "Возвращено в планы",
                delete: "Удалено событие",
                cancel: "Отменена проверка",
              } as Record<string, string>
            )[op] +
              " · " +
              c.title +
              (op === "finish" && c.mode === "story" ? " · " + c.result : "") +
              (op === "cancel" && cmd.keepSpent
                ? " · использованные вещи сохранены"
                : ""),
            undefined,
            locationKey(c.location),
          );
        // Concurrent party rolls share a revision until the attempt or rules change.
        if (op === "roll" || op === "rollSelf") c.rollStart ??= c.revision ?? 0;
        else delete c.rollStart;
        c.revision = (c.revision ?? 0) + 1;
        if (op === "reset") {
          c.phase = "draft";
          delete c.free;
          if (c.mode === "story") delete c.tool;
          else if (c.requires && !c.tool) c.tool = c.requires;
          c.targets = [];
          c.participants = [];
          c.awards = [];
          delete c.attempts;
          delete c.closedAt;
          delete c.token;
          delete c.result;
        }
        if (op === "delete")
          await q("DELETE FROM challenges WHERE room=$1 AND id=$2", [room, id]);
        else
          await q("UPDATE challenges SET data=$1 WHERE room=$2 AND id=$3", [
            JSON.stringify(c),
            room,
            id,
          ]);
      }
    }
    const all = cmd ? await read() : rows;
    if (master) return all;
    return all
      .filter(
        (c) =>
          c.phase === "active" ||
          (c.phase !== "draft" && c.participants.length),
      )
      .map(
        ({
          success,
          failure,
          after,
          requires,
          either,
          outcome,
          auto,
          ...c
        }) => ({
          ...c,
          targets: [],
          tiers: [],
          dc: null,
        }),
      );
  };
}
