import { advantageSource } from "../src/skills";
import { it, expect } from "vitest";
import { initial, sheet, classes, races, type Choices } from "../src/rules";
import {
  validTraining,
  suggested,
  paths,
  testBonus,
  skillIds,
  passive,
} from "../src/skills";

it("преимущества применяются к нужному спасброску и только пока действует противоядие", () => {
  const poison = { stat: 2, save: true, threat: "poison" as const };
  expect(advantageSource(initial, poison, 5, 5)).toBeUndefined();
  expect(advantageSource(initial, poison, 6, 5)).toBe("Противоядие");
  expect(advantageSource({ ...initial, race: "dwarf" }, poison, 6, 5)).toBe(
    "Дварфская устойчивость",
  );
  expect(
    advantageSource(
      { ...initial, race: "elf" },
      { ...poison, threat: "charm" },
    ),
  ).toBe("Наследие фей");
  expect(
    advantageSource(
      { ...initial, race: "halfling" },
      { ...poison, threat: "fear" },
    ),
  ).toBe("Храбрость полурослика");
});
it("допустимые владения и спасброски для каждой пары расы и класса", () => {
  expect(skillIds).toHaveLength(18);
  for (const race of Object.keys(races) as Choices["race"][])
    for (const classId of Object.keys(classes) as Choices["classId"][]) {
      const c = { ...initial, race, classId },
        training = suggested(c);
      expect(validTraining(c, training)).toBe(true);
      expect(training.skills.length).toBe(classId === "rogue" ? 4 : 2);
      expect(
        validTraining(c, {
          ...training,
          skills: training.skills.map(() => training.skills[0]),
        }),
      ).toBe(false);
      const h = sheet({ ...c, training }, [10, 12, 14, 16, 18, 8]);
      for (let stat = 0; stat < 6; stat++) {
        expect(testBonus(h, { stat }).bonus).toBe(0);
        expect(testBonus(h, { stat, save: true }).bonus).toBe(
          paths[classId].saves.includes(stat) ? 2 : 0,
        );
      }
    }
});
it("внимательность эльфа, компетентность плута и инструменты не суммируют владение дважды", () => {
  const c = { ...initial, classId: "rogue", race: "elf" } as Choices;
  const t = suggested(c);
  expect(t.skills).not.toContain("perception");
  t.expertise = ["perception", "tools"];
  expect(validTraining(c, t)).toBe(true);
  const h = sheet({ ...c, training: t }, [10, 12, 14, 16, 18, 8]);
  expect(passive(h)).toBe(18);
  expect(passive({ ...h, training: undefined })).toBe(16);
  expect(testBonus(h, { stat: 1, skill: "tools" }).bonus).toBe(4);
  expect(testBonus(h, { stat: 1, save: true }).bonus).toBe(2);
  expect(validTraining(c, { ...t, expertise: ["arcana", "tools"] })).toBe(
    false,
  );
  expect(validTraining(c, { ...t, expertise: ["tools", "tools"] })).toBe(false);
});
it("знание камня даёт двойное мастерство только в тематических проверках", () => {
  const h = sheet({ ...initial, race: "dwarf" }, [10, 12, 14, 16, 18, 8]);
  expect(testBonus(h, { stat: 3, skill: "history" }).bonus).toBe(0);
  expect(
    testBonus(h, { stat: 3, skill: "history", stonework: true }).modifier,
  ).toBe(7);
});
