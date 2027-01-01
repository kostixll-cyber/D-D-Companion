// node --import tsx preview/weapons-review.mjs
import { build } from "vite";
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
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
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.addScriptTag({
    content: (Array.isArray(result) ? result[0] : result).output[0].code,
  });
  const data = await page.evaluate(
    ({ base, look, form }) => {
      const themes = Object.keys(art.themes);
      const ids = Object.keys(art.models)
        .filter(
          (id) =>
            !["light", "medium", "heavy", "shield"].includes(art.family(id)),
        )
        .sort(
          (a, b) =>
            Object.keys(art.families ?? {}).indexOf(art.family(a)) -
            Object.keys(art.families ?? {}).indexOf(art.family(b)),
        );
      const gear = (id, rank, theme, plain = false) => ({
        ...(base.find((i) => i.id === id) ??
          base.find((i) => art.compatible(i, id))),
        rarity: rank,
        forge: plain
          ? { ...art.preset(id, rank), theme }
          : art.preset(id, rank, 0, theme),
      });
      const canvas = (w, h = w) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        return c;
      };
      const sheets = {};
      function sheet(name, title, sub, w, h, paint) {
        const c = canvas(w, h + 68),
          d = c.getContext("2d");
        d.imageSmoothingEnabled = false;
        const text = (
          s,
          x,
          y,
          style = "bold 16px Arial",
          color = "#eee4d2",
          align = "left",
        ) => {
          d.font = style;
          d.fillStyle = color;
          d.textAlign = align;
          d.fillText(s, x, y);
        };
        d.fillStyle = "#151419";
        d.fillRect(0, 0, w, h + 68);
        text("Угли   /   " + title, 22, 43, "bold 29px Georgia");
        text(sub, w - 22, 42, "17px Arial", "#daaf89", "right");
        d.translate(0, 68);
        const icon = (item, x, y, n, mono = false) => {
          const c = canvas(n),
            ctx = c.getContext("2d");
          art.drawIcon(ctx, item, n);
          if (mono) {
            ctx.globalCompositeOperation = "source-in";
            ctx.fillStyle = "#ecdfc8";
            ctx.fillRect(0, 0, n, n);
          }
          d.drawImage(c, x, y);
        };
        paint(d, text, icon);
        sheets[name] = c.toDataURL().split(",")[1];
      }
      sheet(
        "Swords",
        "Длинный меч",
        "Обычный меч и 11 легендарных вариантов    ·    Одинаковый износ",
        1520,
        798,
        (d, text, icon) => {
          ["classic", ...themes].forEach((theme, i) => {
            const x = 8 + (i % 4) * 380,
              y = Math.floor(i / 4) * 266;
            d.fillStyle = "#292730";
            d.fillRect(x, y, 364, 256);
            text(
              (i ? "" : "Обычный · ") + art.themes[theme],
              x + 13,
              y + 24,
              "bold 17px Arial",
              i ? "#f4b77a" : "#e4d7c6",
            );
            const sword = gear("longsword", i ? "legendary" : "common", theme);
            const c = canvas(224);
            art.paintHero(
              c.getContext("2d"),
              look,
              [sword, gear("plate", "common", "classic")],
              undefined,
              true,
            );
            d.drawImage(c, x + 135, y + 30);
            icon(sword, x + 2, y + 71, 132);
          });
        },
      );
      function table(name, title, sub, rows, cell, rank, plain = false) {
        const left = 192;
        sheet(
          name,
          title,
          sub,
          left + cell * 11,
          cell * rows.length + 47,
          (d, text, icon) => {
            themes.forEach((t, i) =>
              text(
                art.themes[t],
                left + (i + 0.5) * cell,
                21,
                "bold " + Math.floor(cell * 0.127) + "px Arial",
                "#efbc88",
                "center",
              ),
            );
            rows.forEach((id, j) => {
              const y = j * cell + 34;
              d.fillStyle = j % 2 ? "#23232c" : "#2b2a34";
              d.fillRect(12, y, left + cell * 11 - 24, cell - 1);
              text(art.models[id], 24, y + cell / 2 + 5, "bold 15px Arial");
              themes.forEach((t, i) =>
                icon(
                  gear(id, rank, t, plain),
                  left + i * cell,
                  y + 4,
                  cell - 8,
                  plain,
                ),
              );
            });
          },
        );
      }
      if(form) {
        sheet("Form","Фаллическая форма","Кузница    ·    Выборочные образцы",1040,620,(d,text,icon)=>{
          const sample="longsword greatsword dagger katana scimitar club greatclub mace hammer axe spear staff wand longbow flail".split(" ");
          sample.forEach((id,i)=>{
            const x=10+i%5*205,y=Math.floor(i/5)*205;
            d.fillStyle="#2b2932";
            d.fillRect(x,y,198,197);
            const item=gear(id,["common","legendary","rare","veryRare","legendary"][i%5],["classic","dwarf","elf","imperial","dragon"][i%5]);
            item.forge.shape="phallic";
            icon(item,x+19,y+1,160);
            text(art.models[id],x+99,y+180,"bold 16px Arial","#eee4d2","center");
          });
        });
        return sheets;
      }
      const blades =
        "longsword greatsword shortsword dagger rapier scimitar saber katana".split(
          " ",
        );
      table(
        "Blades",
        "Клинки",
        "Меняется только стиль    ·    Без цвета и свечения",
        blades,
        112,
        "common",
        true,
      );
      table(
        "Armory",
        "Оружейная",
        "41 модель   ×   11 стилей    ·    Легендарная ковка",
        ids,
        104,
        "legendary",
      );
      table(
        "Bows",
        "Луки и арбалеты",
        "11 стилей    ·    Сталь, дерево, обмотка и тетива",
        [
          "longbow",
          "shortbow",
          "heavycrossbow",
          "lightcrossbow",
          "handcrossbow",
        ],
        116,
        "rare",
      );
      return sheets;
    },
    {
      base,
      form: process.argv.includes("form"),
      look: {
        ...defaults({ race: "human", classId: "fighter" }),
        head: 3,
        sky: 0,
        frame: 1,
      },
    },
  );
  for (const [name, b64] of Object.entries(data))
    await writeFile(resolve(out, name + ".png"), Buffer.from(b64, "base64"));
} finally {
  await browser.close();
}
