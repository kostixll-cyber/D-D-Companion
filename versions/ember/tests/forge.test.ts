import { it, expect } from "vitest";
import { base } from "../src/equipment";
import {
  preset,
  fittings,
  fitGrade,
  respectsGrade,
  compatible,
  forgeFor,
  parseForge,
  models,
  themes,
} from "../src/forge";
import { rarities, type Rarity } from "../src/rarity";
import { custom } from "../server/economy";
it("Шкала отделки сохраняет гравировку, руны и свечение на соответствующих ступенях", () => {
  for (const style in themes)
    for (const rank of Object.keys(rarities) as Rarity[]) {
      for (const seed of [0, 7, 555]) {
        const f = preset("longsword", rank, seed, style);
        if (["common", "uncommon", "rare"].includes(rank)) {
          expect(f.motif).toBe(rank === "rare" ? "leaves" : "none");
          expect(f.guard).toBeLessThanOrEqual(fittings[rank].max);
          expect(f.pommel).toBeLessThan(2);
        }
        expect(f.glow).toBe(rank === "legendary" || rank === "artifact");
        if (rank === "veryRare") expect(f.motif).toBe("runes");
        if (rank === "legendary")
          expect(["wave", "serrated"]).toContain(f.edge);
      }
    }
});
const weapon = base.find((i) => i.id === "longsword")!;
it("Дополнительная форма сохраняется только у оружия и не меняет правила", () => {
  for (const id in models) {
    const item = base.find(i=>compatible(i,id))!;
    const plain = preset(id,"rare",42,"elf");
    const shape = preset(id,"rare",42,"elf","phallic");
    if(item.kind==="weapon"){
      expect(shape).toEqual({...plain,shape:"phallic"});
      expect(parseForge(shape,item)).toEqual(shape);
    }else{
      expect(shape).toEqual(plain);
      expect(parseForge({...shape,shape:"phallic"},item)).toBeUndefined();
    }
    expect(parseForge({...plain,shape:"invalid"},item)).toBeUndefined();
  }
  const forge = preset("club","rare",0,"classic","phallic");
  const item = {...base.find(i=>i.id==="club")!,rarity:"rare" as const};
  const {id,forge:saved,...a}=custom({...item,forge},"Набор");
  const {id:other,forge:unused,...b}=custom(item,"Набор");
  expect(saved).toEqual(forge);
  expect(a).toEqual(b);
});
it("Оружие Углей сохраняет ручную позолоту и обходится без неё в образцах", () => {
  for (const id in models) {
    if (!compatible(weapon, id)) continue;
    for (const theme in themes) {
      expect(preset(id, "legendary", 0, theme).material).not.toBe("gold");
      for (const rank of ["veryRare", "legendary", "artifact"] as const) {
        const f = { ...preset(id, rank, 0, theme), material: "gold" as const };
        expect(parseForge(f, { ...weapon, rarity: rank })).toEqual(f);
      }
    }
  }
  expect(preset("plate", "legendary", 0, "imperial").material).toBe("gold");
});
it("Каждый предмет из каталога имеет совместимую основу, стили воспроизводятся по коду", () => {
  const wearable = base.filter(
    (i) => i.kind === "weapon" || i.kind === "armor",
  );
  expect(wearable.length).toBe(48);
  for (const item of wearable) expect(forgeFor(item).model).toEqual(item.id);
  for (const model in models) {
    const item = wearable.find((i) => compatible(i, model))!;
    for (const theme in themes)
      for (const rank of Object.keys(rarities) as Rarity[]) {
        const art = preset(model, rank, 65535, theme);
        expect(respectsGrade(art, rank)).toBe(true);
        expect(parseForge(art, { ...item, rarity: rank })).toEqual(
          preset(model, rank, 65535, theme),
        );
      }
  }
});
it("Новый облик не меняет параметры оружия, старые наборы узнаются по имени", () => {
  const forge = preset("katana", "rare", 4001, "elf");
  const {
    id,
    forge: saved,
    ...original
  } = custom({ ...weapon, rarity: "rare", forge }, "Набор");
  const { id: other, ...plain } = custom(
    { ...weapon, rarity: "rare" },
    "Набор",
  );
  expect(saved).toEqual(forge);
  expect(original).toEqual(plain);
  expect(forgeFor({ ...weapon, id: "old", name: "Сабля зимы" }).model).toBe(
    "saber",
  );
});
it("Сервер отклоняет несовместимые типы, выход за границы и ссылки", () => {
  const f = preset("saber", "legendary");
  for (const bad of [
    { model: "plate" },
    { v: 2 },
    { model: "__proto__" },
    { color: "url()" },
    { material: "constructor" },
    { curve: 5 },
    { length: 2.5 },
    { seed: -1 },
    { glow: 1 },
    { condition: 5 },
    { theme: "constructor" },
    { theme: "__proto__" },
    { runes: 1.5 },
    { runes: -1 },
    { runes: 7 },
    { runes: undefined },
    { edge: "unknown" },
    { edge: "constructor" },
    { model: "longbow", edge: "serrated" },
  ]) {
    expect(() =>
      custom({ ...weapon, forge: { ...f, ...bad } as typeof f }, "A"),
    ).toThrow(/Кузниц/);
  }
  for (const i of base.filter((i) => i.kind !== "weapon"))
    expect(parseForge(f, i)).toBeUndefined();
  expect(parseForge({ ...f, damage: "100d20" }, weapon)).toEqual(f);
});
it("Редкость ограничивает детали новой работы, старая ручная отделка остаётся читаемой", () => {
  const item = { ...weapon, rarity: "artifact" as const };
  const f = preset("longsword", "artifact", 777, "dragon");
  const { theme, runes, ...old } = f;
  expect(custom({ ...item, forge: { ...old, guard: 0 } }, "A").forge).toEqual({
    ...old,
    guard: 0,
  });
  expect(() => custom({ ...item, forge: { ...f, guard: 0 } }, "A")).toThrow(
    /Кузниц/,
  );
  const simpler = fitGrade({ ...f, condition: 0 }, "common");
  expect(simpler).toMatchObject({
    condition: 0,
    theme: "dragon",
    runes: 0,
    glow: false,
    motif: "none",
  });
  expect(respectsGrade(simpler, "common")).toBe(true);
  for (const grade of Object.keys(rarities) as Rarity[]) {
    const limits = fittings[grade];
    for (let n = 0; n < 7; n++) {
      const styled = {
        ...preset("longsword", grade),
        motif: "none" as const,
        runes: n,
      };
      expect(respectsGrade(styled, grade)).toBe(n <= limits.runes);
    }
    const next = fitGrade(f, grade);
    expect(next.guard).toBeGreaterThanOrEqual(limits.min);
    expect(next.guard).toBeLessThanOrEqual(limits.max);
    expect(respectsGrade(next, grade)).toBe(true);
  }
});
