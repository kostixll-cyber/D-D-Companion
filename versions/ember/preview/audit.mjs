// node --import tsx preview/audit.mjs
// Test the production pixel runs without a browser. The canvas only receives
// nonoverlapping horizontal spans, so comparing the entire stream is exact.
import assert from "node:assert/strict";
import { base } from "../src/equipment.ts";
import {
  models,
  family,
  themes,
  conditions,
  fittings,
  compatible,
  preset,
  parseForge,
  respectsGrade,
} from "../src/forge.ts";
import { rarityGem, rarities, rarity } from "../src/rarity.ts";
import { drawIcon } from "../src/forgeArt.ts";

const ranks = Object.keys(rarities);
const grades = Object.fromEntries(
  ranks.map((r) => [r, base.filter((i) => rarity(i) === r).length]),
);
const families = {};
const equal = [],
  controls = [],
  small = new Set();
let count = 0,
  shapes = 0,
  controlSamples = 0;
function render(item, size, mask) {
  let pixels = "",
    area = 0,
    stone = item.rarity === "common";
  const ctx = {
    fillStyle: "",
    save() {},
    restore() {},
    fillRect(x, y, w, h) {
      if (
        ![x, y, w, h].every(Number.isInteger) ||
        x < 0 ||
        y < 0 ||
        x + w > size ||
        y + h > size ||
        w <= 0 ||
        h !== 1
      )
        throw Error(JSON.stringify({ item, x, y, w, h }));
      if (this.fillStyle === rarityGem[item.rarity]) stone = true;
      area += w;
      if (mask) {
        if (this.fillStyle.length === 7)
          mask.fill(1, y * size + x, y * size + x + w);
      } else pixels += this.fillStyle + ";" + String.fromCharCode(x, y, w);
    },
  };
  drawIcon(ctx, item, size);
  assert.ok(area > 32 && stone, JSON.stringify(item.forge));
  return pixels;
}

for (const model in models) {
  const key = family(model);
  families[key] = (families[key] ?? 0) + 1;
  const item = base.find((i) => compatible(i, model));
  assert.ok(item);
  const distinct = new Map();
  for (const rank of ranks) {
    const outlines = new Set();
    for (const theme in themes) {
      // Hold material, trim, seed, wear and geometry controls constant.
      const mask = Buffer.alloc(96 * 96);
      render(
        { ...item, rarity: rank, forge: { ...preset(model, rank), theme } },
        96,
        mask,
      );
      outlines.add(mask.toString("base64"));
      shapes++;
      const f = preset(model, rank, 0, theme);
      const value = { ...item, rarity: rank };
      assert.deepEqual(parseForge(f, value), f);
      assert.ok(respectsGrade(f, rank));
      for (const condition of conditions.keys()) {
        const forge = { ...f, condition };
        const img = render({ ...value, forge }, 48);
        const label = [rank, theme, condition];
        if (distinct.has(img)) equal.push([model, distinct.get(img), label]);
        distinct.set(img, label);
        count++;
        if (rank === "common" && theme === "classic" && condition === 2)
          small.add(img);
      }
    }
    assert.equal(outlines.size, Object.keys(themes).length, model + " " + rank);
    const limits = fittings[rank];
    const f = preset(model, rank);
    for (const [field, min, max] of [
      ["guard", limits.min, limits.max],
      ["runes", 0, limits.runes],
      ["grip", 0, 5],
      ["pommel", 0, 5],
      ["curve", 0, 4],
      ["length", 1, 5],
      ["width", 1, 5],
    ]) {
      const seen = new Set();
      controlSamples += max - min + 1;
      for (let v = min; v <= max; v++)
        seen.add(
          render({ ...item, rarity: rank, forge: { ...f, [field]: v } }, 128),
        );
      if (seen.size !== max - min + 1)
        controls.push([model, rank, field, seen.size, max - min + 1]);
    }
  }
}
console.log(
  JSON.stringify(
    {
      grades,
      families,
      modelCount: small.size,
      count,
      shapes,
      controlSamples,
      equal,
      controls,
    },
    null,
    1,
  ),
);
assert.equal(small.size, Object.keys(models).length);
assert.equal(equal.length, 0);
assert.equal(controls.length, 0);
