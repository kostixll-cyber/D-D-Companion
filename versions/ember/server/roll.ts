import { randomInt } from "node:crypto";
import { dice } from "../src/dice.js";

export function throwDice(formula: string, faces?: number[]) {
  const parsed = dice(formula);
  if (!parsed)
    throw Object.assign(Error("Проверьте формулу броска"), { statusCode: 400 });
  return parsed.groups.map(({ count, sides }) => {
    let sum = 0;
    for (let i = 0; i < count; i++) {
      const n = randomInt(1, sides + 1);
      faces?.push(n);
      sum += n;
    }
    return sum;
  });
}
