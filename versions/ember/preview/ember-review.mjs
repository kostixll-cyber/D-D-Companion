// Run from the Ember root: node --import tsx preview/ember-review.mjs
import { build } from "vite";
import { webkit, chromium } from "playwright";
import { writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { base } from "../src/equipment.ts";
import { defaults } from "../src/portraitStyle.ts";
const out = resolve(".test-data/ember");
await mkdir(out, { recursive: true });
const result = await build({
  configFile: false,
  logLevel: "error",
  build: {
    write: false,
    lib: {
      entry: resolve("preview/sprites.ts"),
      name: "art",
      formats: ["iife"],
    },
  },
});
const browser = await (
  process.argv.includes("webkit") ? webkit : chromium
).launch();
try {
  const page = await browser.newPage();
  await page.addScriptTag({
    content: (Array.isArray(result) ? result[0] : result).output[0].code,
  });
  const sheets = await page.evaluate(
    ({ base, look, fast }) => {
      const get = (id) => base.find((it) => it.id === id);
      const ranks = Object.keys(art.rarities),
        themes = Object.keys(art.themes);
      const gear = (id, rank = "rare", theme = "classic", opts = {}) => ({
        ...base.find((i) => art.compatible(i, id)),
        rarity: rank,
        forge: { ...art.preset(id, rank, 0, theme), ...opts },
      });
      const defaults = [
        [
          { ...look, job: 2, head: 4, sky: 3, cloak: 4, weapon: 0, locks: 0 },
          [],
        ],
        [
          { ...look, head: 3, sky: 0 },
          [get("longsword"), gear("plate", "common")],
        ],
        [
          {
            ...look,
            job: 1,
            head: 0,
            sky: 2,
            hair: 10,
            locks: 2,
            race: 1,
            skin: 0,
            eyes: 1,
            cloak: 2,
            sex: 1,
            build: 0,
            style: 2,
          },
          [gear("longbow", "veryRare", "elf"), get("leather")],
        ],
      ];
      const sheets = {};
      const sheet = (name, cols, rows, cell, draw, bg = "#958778") => {
        const c = document.createElement("canvas");
        c.width = cell * cols;
        c.height = cell * rows;
        const d = c.getContext("2d");
        d.imageSmoothingEnabled = false;
        for (let i = 0; i < rows * cols; i++) {
          const [l, worn, label, sky = true, state] = draw(i);
          const x = cell * (i % cols),
            y = cell * Math.floor(i / cols);
          d.fillStyle = bg;
          d.fillRect(x, y, cell, cell);
          const hero = document.createElement("canvas");
          hero.width = hero.height = 336;
          if (l.mannequin) {
            hero.width = 288;
            art.paintMannequin(
              hero.getContext("2d"),
              art.ancestry[l.race],
              worn,
              [],
              art.physiqueOf(l),
            );
            const w = Math.round((cell * 96) / 112);
            d.drawImage(hero, x + (cell - w) / 2, y - 15, w, cell);
          } else if (state) {
            const stop = art.liveHero(
              hero,
              l,
              worn,
              state,
              state.antitoxin,
              sky,
            );
            d.drawImage(hero, x, y, cell, cell);
            stop?.();
          } else if (l.frame === 0)
            d.drawImage(art.renderAvatar(l, 448, worn), x, y, cell, cell);
          else {
            art.paintHero(hero.getContext("2d"), l, worn, undefined, sky);
            d.drawImage(hero, x, y, cell, cell);
          }
          if (label) {
            d.fillStyle = "#15121ffe";
            d.fillRect(x, y + cell - 19, cell, 19);
            d.fillStyle = "#f1d8ac";
            d.font = "13px Arial";
            d.textAlign = "center";
            d.fillText(label, x + cell / 2, y + cell - 5);
          }
        }
        sheets[name] = c.toDataURL();
      };
      sheet("Trio", 3, 1, 448, (i) => defaults[i]);
      sheet(
        "Company",
        3,
        2,
        336,
        (i) => [art.company[i].look, art.company[i].worn, undefined, false],
        "#a4b39e",
      );
      const ids = [
        "plate",
        "leather",
        "chain",
        "scale",
        "studded",
        "hide",
        "padded",
        "chainshirt",
        "ring",
        "halfplate",
        "splint",
        "breastplate",
      ];
      sheet(
        "Styles",
        4,
        3,
        336,
        (i) => {
          const th = themes[i] ?? "classic",
            id = ids[i];
          return [
            {
              ...look,
              head: [3, 0, 0, 2, 1, 0, 3, 2, 1, 0, 3, 0][i],
              race: [0, 1, 2, 0, 0, 3, 1, 0, 1, 0, 2, 0][i],
              sex: i % 2,
              hair: i,
              locks: [1, 3, 2, 4, 0, 1, 2, 3, 4, 0, 2, 1][i],
              cloak: [1, 2, 3, 4, 1, 5, 1, 0, 3, 2, 2, 3][i],
              beard: i === 2 ? 3 : 0,
            },
            [gear(id, "legendary", th)],
            art.models[id] + " · " + art.themes[th],
            false,
          ];
        },
        "#a4b39e",
      );
      sheet(
        "Bodies",
        6,
        4,
        224,
        (i) => [
          {
            ...look,
            race: Math.floor(i / 6),
            sex: Number(i % 6 >= 3),
            build: i % 3,
            cloak: 3,
            head: 0,
            hair: i % 6 < 3 ? 0 : 4,
          },
          [],
          art.lineages[Math.floor(i / 6)] +
            " · " +
            ["Стройное", "Обычное", "Крепкое"][i % 3],
          false,
        ],
        "#b99c7e",
      );
      if (!fast) {
        sheet(
          "Details",
          4,
          3,
          336,
          (i) => {
            if (i < 4)
              return [
                {
                  ...look,
                  sex: Number(i >= 2),
                  fantasy: i % 2,
                  hair: i >= 2 ? 1 : 0,
                },
                [gear("plate", "rare")],
                "Грязные фантазии · " + (i % 2 ? "вкл." : "выкл."),
                false,
              ];
            if (i < 8)
              return [
                { ...look, mannequin: true, race: i - 4, sex: i % 2 },
                art.company[[0, 1, 5, 3][i - 4]].worn,
                art.lineages[i - 4],
                false,
              ];
            const states = [
              ["Ранение", { hurt: true }],
              ["Отравление", { poisoned: true }],
              ["Доспехи мага", { magic: true }],
              ["Благословение", { blessed: true }],
            ];
            const [label, state] = states[i - 8];
            return [
              { ...look, sky: 5, cloak: 3 },
              [get("longsword"), get("plate")],
              label,
              true,
              state,
            ];
          },
          "#af9a83",
        );
        sheet(
          "Wear",
          5,
          2,
          224,
          (i) => [
            {
              ...look,
              head: i < 5 ? 3 : 0,
              hair: 1,
              cloak: i < 5 ? 1 : 2,
              sex: Number(i >= 5),
            },
            [
              gear(i < 5 ? "plate" : "studded", "rare", "classic", {
                condition: i % 5,
              }),
            ],
            art.conditions[i % 5],
            false,
          ],
          "#a4b39e",
        );
        sheet("Portraits", 3, 2, 448, (i) => {
          const [l, w] = defaults[i % 3];
          return [
            {
              ...l,
              frame: 0,
              ...(i >= 3
                ? {
                    head: i === 3 ? 2 : 0,
                    race: i - 2,
                    hair: i,
                    beard: i === 4 ? 3 : 0,
                    sky: [5, 4, 1][i - 3],
                  }
                : {}),
            },
            w,
          ];
        });
        sheet(
          "Forge",
          6,
          3,
          224,
          (i) => [
            {
              ...look,
              head: i < 6 ? 3 : 0,
              sex: Number(i >= 6),
              hair: 1,
              cloak: i < 6 ? 1 : 2,
              fantasy: Number(i >= 12),
            },
            [gear("plate", ranks[i % 6], "classic")],
            art.rarities[ranks[i % 6]],
            false,
          ],
          "#a4b39e",
        );
        const all = Object.keys(art.models).filter((id) => !ids.includes(id));
        sheet(
          "Gear",
          8,
          6,
          224,
          (i) => {
            if (i === 47)
              return [
                { ...look, head: 3 },
                [
                  gear("longsword", "artifact", "dragon"),
                  gear("plate", "artifact", "dragon"),
                  gear("kite", "artifact", "dragon"),
                ],
                "Полный комплект",
                false,
              ];
            const id = all[i];
            return [
              { ...look, race: i % 4, sex: i % 2, hair: i % 12, cloak: i % 6 },
              [gear(id, ranks[i % 6], themes[i % 11]), get("chain")],
              art.models[id],
              false,
            ];
          },
          "#aaa59a",
        );
        sheet("Outfits", 4, 2, 336, (i) => [
          {
            ...look,
            job: i % 4,
            garb: i >> 2,
            head: [3, 2, 4, 1, 0, 0, 4, 0][i],
            race: [0, 3, 1, 2, 1, 0, 2, 3][i],
            sex: i >> 2,
            sky: i % 6,
            hair: i,
            cloak: i % 6,
          },
          undefined,
        ]);
      }
      return sheets;
    },
    {
      base,
      look: { ...defaults({ race: "human", classId: "fighter" }), frame: 1 },
      fast: process.argv.includes("fast"),
    },
  );
  for (const [name, url] of Object.entries(sheets))
    await writeFile(
      resolve(out, name + ".png"),
      Buffer.from(url.split(",")[1], "base64"),
    );
} finally {
  await browser.close();
}
