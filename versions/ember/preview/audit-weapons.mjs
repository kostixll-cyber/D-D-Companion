// Compare opaque silhouettes, including the outline but excluding emission.
// One blank per model and rank. Only theme changes between members of a pair.
import assert from "node:assert/strict";
import { base } from "../src/equipment.ts";
import { family, compatible, preset, themes, models } from "../src/forge.ts";
import { rarities } from "../src/rarity.ts";
import { drawIcon } from "../src/forgeArt.ts";
const ids = Object.keys(models).filter(
  (id) => !["light", "medium", "heavy", "shield"].includes(family(id)),
);
assert.equal(ids.length, 41);
for (const size of [48, 96]) {
  const mins = {},
    pairs = {};
  let comparisons = 0;
  for (const id of ids) {
    const item = base.find((i) => compatible(i, id));
    for (const rank in rarities) {
      const drawn = [];
      for (const theme in themes) {
        const mask = new Uint8Array(size ** 2);
        drawIcon(
          {
            save() {},
            restore() {},
            fillRect(x, y, w, h) {
              if (this.fillStyle.length === 7)
                mask.fill(1, x + y * size, x + y * size + w);
            },
          },
          { ...item, rarity: rank, forge: { ...preset(id, rank), theme } },
          size,
        );
        for (const [prev, b] of drawn) {
          let a = 0,
            c = 0;
          for (let i = 0; i < mask.length; i++) {
            a += mask[i] ^ b[i];
            c += mask[i] | b[i];
          }
          comparisons++;
          const delta = a / c;
          if (mins[id] === undefined || mins[id] > delta) {
            mins[id] = delta;
            pairs[id] = [prev, theme, rank];
          }
        }
        drawn.push([theme, mask]);
      }
    }
  }
  const sorted = ids.sort((a, b) => mins[a] - mins[b]);
  console.log(
    size,
    comparisons,
    sorted.slice(0, 8).map((id) => [id, mins[id].toFixed(3), ...pairs[id]]),
  );
  console.log(
    "blades",
    sorted
      .filter((id) => family(id) === "blade")
      .map((id) => [id, mins[id].toFixed(3), ...pairs[id]]),
  );
  assert.equal(comparisons, 41 * 6 * 55);
  // Regression floor for this catalogue, not a measure of human perception.
  for (const id of ids)
    assert.ok(mins[id] >= 0.1, [size, id, ...pairs[id], mins[id]].join(" "));
}
