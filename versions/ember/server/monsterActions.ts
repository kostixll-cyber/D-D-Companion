import type { Battle, Fighter, Monster } from "../src/battle.js";
import type { Member } from "../src/rooms.js";
import {
  abilities,
  charges,
  labels,
  speed,
  type Ability,
} from "../src/monsterActions.js";
import { passive, testBonus } from "../src/skills.js";
import { throwDice } from "./roll.js";
import { randomInt } from "node:crypto";

export function valid(
  condition: unknown,
  message = "Бонусное действие недоступно",
): asserts condition {
  if (!condition) throw Object.assign(Error(message), { statusCode: 400 });
}
export function d20(value?: number) {
  const n = value ?? randomInt(1, 21);
  valid(
    Number.isInteger(n) && n >= 1 && n <= 20,
    "Укажите результат к20 от 1 до 20",
  );
  return n;
}
export function clearTurn(b: Battle) {
  delete b.knocked;
  delete b.rampage;
  delete b.moved;
  for (const f of b.fighters) {
    delete f.disengaged;
    delete f.dash;
    delete f.bonusMove;
    delete f.divine;
  }
}
export function usePower(
  b: Battle,
  actor: Fighter,
  m: Monster,
  target: Fighter | undefined,
  cmd: Record<string, any>,
  member: (id: string) => Member | undefined,
  health: (f: Fighter, delta: number) => void,
) {
  const power: Ability = cmd.power;
  valid(b.bonus && actor.hp > 0 && !actor.dead && abilities(m).includes(power));
  const slots = actor.slots ?? [4, 3, 2];
  let detail = "";
  let attack: number | undefined;
  const enemy = target?.user && !target.dead;
  const distance = cmd.feet;
  function travel(max: number) {
    valid(
      Number.isInteger(distance) && distance >= 0 && distance <= max,
      "Проверьте расстояние",
    );
    return distance + " фт.";
  }
  switch (power) {
    case "dash":
      actor.dash = true;
      detail = "доступно ещё " + speed(m) + " фт.";
      break;
    case "disengage":
      actor.disengaged = true;
      detail = "перемещение не провоцирует атак до конца хода";
      break;
    case "rush":
      valid(
        enemy && cmd.confirm === true && distance > 0,
        "Подтвердите видимость врага и движение к нему",
      );
      detail = "к цели " + target!.name + " на " + travel(speed(m));
      actor.bonusMove = { feet: distance, toward: target!.name };
      break;
    case "phase":
      actor.ethereal = !actor.ethereal;
      detail = actor.ethereal ? "Эфирный план" : "Материальный план";
      break;
    case "light":
      actor.light = actor.light ? 0 : 10;
      detail = actor.light
        ? "яркий свет 10 фт. и тусклый ещё 10 фт."
        : "пламя погашено";
      break;
    case "radius":
      valid(
        Number.isInteger(cmd.radius) && cmd.radius >= 5 && cmd.radius <= 20,
      );
      actor.light = cmd.radius;
      detail = "яркий свет " + actor.light + " фт. и столько же тусклого";
      break;
    case "divine": {
      const n = cmd.level;
      valid(
        Number.isInteger(n) &&
          n >= 1 &&
          n <= 3 &&
          slots[n - 1] > 0 &&
          b.actions.length,
        "Нужна ячейка и доступная атака",
      );
      slots[n - 1]--;
      actor.slots = slots;
      actor.divine = n + 2;
      detail =
        "ячейка " + n + " · +" + actor.divine + "к6 излучением до конца хода";
      break;
    }
    case "consume": {
      valid(
        enemy && target && target.hp === 0 && cmd.confirm === true,
        "Нужна живая цель с 0 ОЗ в пределах 5 футов",
      );
      const hero = member(target.id)!.character;
      const roll = d20(cmd.roll);
      b.fx = {
        kind: "roll",
        title: "Поглощение жизни · Телосложение",
        values: [roll],
      };
      const total = roll + testBonus(hero, { stat: 2, save: true }).modifier;
      detail = target.name + " · Телосложение " + total + " против 10";
      if (total < 10) {
        const faces: number[] = [];
        const heal = cmd.heal ?? throwDice("3к6", faces)[0];
        b.fx = {
          kind: "heal",
          title: "Поглощение жизни · " + roll + " на к20",
          values: [heal],
          formula: "3к6",
          faces,
          extra: [roll],
        };
        valid(
          Number.isInteger(heal) && heal >= 3 && heal <= 18,
          "Введите сумму 3к6",
        );
        target.dead = true;
        target.stable = false;
        const before = actor.hp;
        health(actor, heal);
        detail += " · гибель · восстановлено " + (actor.hp - before) + " ОЗ";
      } else detail += " · спасение";
      break;
    }
    case "hide": {
      valid(cmd.confirm === true, "Подтвердите условия для скрытности");
      const bonus =
        m.id === "shadow"
          ? 6
          : Number(
              m.skills
                .find((x) => x.startsWith("Скрытность"))
                ?.match(/[+-]?\d+/)?.[0] ?? actor.dex,
            );
      const roll = d20(cmd.roll);
      const total = roll + bonus;
      b.fx = { kind: "roll", title: "Скрытность", values: [roll], total };
      const hidden = b.fighters.filter((f) => {
        if (!f.user || f.dead) return false;
        const h = member(f.id)!.character;
        return total > passive(h);
      });
      actor.hiddenFrom = hidden.map((f) => f.id);
      detail =
        "Скрытность " +
        total +
        (hidden.length
          ? " · скрыт от " + hidden.map((f) => f.name).join(", ")
          : " · замечен");
      break;
    }
    case "rampage":
    case "pounce":
    case "trample":
    case "strike": {
      valid(enemy && target && !actor.ethereal, "Выберите живую цель");
      if (power === "rampage") {
        valid(
          b.rampage === true,
          "Сначала опустите цель до 0 ОЗ атакой ближнего боя",
        );
        detail = travel(Math.floor(speed(m) / 2));
        actor.bonusMove = { feet: distance };
      } else if (power !== "strike")
        valid(
          b.knocked === target.id && target.prone,
          "Сначала сбейте цель с ног",
        );
      attack =
        power === "strike"
          ? cmd.attack
          : actor.attacks.findIndex(
              (a) =>
                a.key === (power === "rampage" ? "Bite" : charges[m.id][2]),
            );
      valid(
        Number.isInteger(attack) &&
          attack !== undefined &&
          actor.attacks[attack],
        "Нет подходящей атаки",
      );
      break;
    }
  }
  b.bonus = false;
  return {
    attack,
    note: actor.name + " · " + labels[power] + (detail ? " · " + detail : ""),
  };
}
