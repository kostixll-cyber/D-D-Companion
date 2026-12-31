import { build } from "vite";
import { resolve } from "node:path";
import { writeFile } from "node:fs/promises";
import { base } from "../src/equipment.ts";
import { chromium } from "playwright";
const out = await build({
  configFile: false,
  logLevel: "error",
  build: { write: false, lib: { entry: resolve("preview/sprites.ts"), name: "art", formats: ["iife"] } },
});
const b = await chromium.launch();
try {
  const p = await b.newPage();
  await p.addScriptTag({ content: (Array.isArray(out) ? out[0] : out).output[0].code });
  const sheets = await p.evaluate((base) => {
    const sheet = (items, cols, sky = false, size = 336) => {
      const c = document.createElement("canvas"),
        d = c.getContext("2d");
      c.width = size * cols;
      c.height = size * Math.ceil(items.length / cols);
      d.imageSmoothingEnabled = false;
      d.fillStyle = "#9fb5a0";
      d.fillRect(0, 0, c.width, c.height);
      items.forEach(({ look, worn }, i) => {
        const h = document.createElement("canvas");
        h.width = h.height = 336;
        art.paintHero(h.getContext("2d"), look, worn, undefined, sky);
        d.drawImage(h, (i % cols) * size, Math.floor(i / cols) * size, size, size);
      });
      return c.toDataURL().split(",")[1];
    };
    const examples = art.company.map(({ look, worn }, i) => ({ look: { ...look, sky: [3, 2, 0, 4, 5, 1][i] }, worn }));
    const gear = (id, theme = "classic") => ({
      ...base.find((i) => art.compatible(i, id)),
      rarity: "rare",
      forge: art.preset(id, "rare", 0, theme),
    });
    const models = Object.keys(art.models).filter(
      (id) => !["light", "medium", "heavy", "shield"].includes(art.family(id)),
    );
    const all = models.map((id, i) => ({
      look: { ...examples[0].look, job: id === "staff" ? 2 : 0, head: id === "staff" ? 4 : 0 },
      worn: [gear(id), gear("chain")],
    }));
    return {
      dwarf: sheet(
        [0, 2].flatMap((race) =>
          [
            ["axe", "leather", "classic"],
            ["longsword", "plate", "imperial"],
            ["battleaxe", "splint", "dwarf"],
            ["hammer", "scale", "elf"],
          ].map(([weapon, armor, theme], i) => ({
            look: { ...examples[5].look, build: 1, race, cloak: 1, skin: 1, hair: 0, locks: 2, beard: 2 },
            worn: [gear(weapon, theme), gear(armor, theme), ...(i === 1 ? [] : [gear("roundshield", "classic")])],
          })),
        ),
        4,
      ),
      dwarfAll: sheet(
        all.map(({ look, worn }) => ({ look: { ...look, race: 2, build: 2, beard: 2 }, worn })),
        7,
        false,
        224,
      ),
      poses: sheet(examples, 3),
      sky: sheet(examples, 3, true),
      all: sheet(all, 7, false, 224),
      races: sheet(
        [0, 1, 2, 3].flatMap((race) =>
          examples.map(({ look, worn }) => ({ look: { ...look, race, build: race === 2 ? 2 : 0 }, worn })),
        ),
        6,
        false,
        224,
      ),
    };
  }, base);
  for (const [id, png] of Object.entries(sheets))
    await writeFile(".test-data/" + (process.argv[2] || "") + id + ".png", Buffer.from(png, "base64"));
} finally {
  await b.close();
}
