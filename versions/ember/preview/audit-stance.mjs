// Compare the coloured runs actually sent to the canvas, relative to each wrist.
import { build } from "vite";
import { resolve } from "node:path";
import { base } from "../src/equipment.ts";
import { chromium, webkit } from "playwright";
const out = await build({
  configFile: false,
  logLevel: "error",
  build: { write: false, lib: { entry: resolve("preview/sprites.ts"), name: "art", formats: ["iife"] } },
});
const b = await (process.argv.includes("webkit") ? webkit : chromium).launch();
try {
  const p = await b.newPage();
  await p.addScriptTag({ content: (Array.isArray(out) ? out[0] : out).output[0].code });
  console.log(
    await p.evaluate((base) => {
      const c = document.createElement("canvas");
      c.width = c.height = 336;
      const ctx = c.getContext("2d");
      const proto = CanvasRenderingContext2D.prototype;
      const { scale, restore, fillRect, drawImage } = proto;
      let inside = false,
        pixels = "",
        zoom = 0,
        ratio = 0,
        checks = 0,
        views = 0;
      proto.scale = function (x, y) {
        if (x === y && x > 0 && x <= 0.5) {
          inside = true;
          zoom = x;
        }
        scale.call(this, x, y);
      };
      proto.fillRect = function (x, y, w, h) {
        if (inside) pixels += this.fillStyle + " " + x + "," + y + "," + w + "," + h + "|";
        fillRect.call(this, x, y, w, h);
      };
      proto.restore = function () {
        inside = false;
        restore.call(this);
      };
      proto.drawImage = function (...args) {
        if (this === ctx && args.length === 5) ratio = args[3] / args[4];
        drawImage.apply(this, args);
      };
      const models = Object.keys(art.models).filter((id) => !["light", "medium", "heavy"].includes(art.family(id)));
      function capture(race, physique, item, mannequin = false) {
        pixels = "";
        ratio = zoom = 0;
        if (mannequin) art.paintMannequin(ctx, race, [item], [], physique);
        else art.paintHero(ctx, art.defaults({ race, physique, classId: "fighter" }), [item]);
        views++;
        if (!pixels || !zoom || ratio !== 1) throw Error([item.forge.model, race, ratio, zoom].join(" "));
        return pixels + "@" + zoom;
      }
      for (const id of models)
        for (const [n, theme] of Object.keys(art.themes).entries()) {
          const rank = n % 2 ? "artifact" : "rare";
          const item = {
            ...(base.find((i) => i.id === id) || base.find((i) => art.compatible(i, id))),
            rarity: rank,
            forge: art.preset(id, rank, 0, theme),
          };
          const physique = {
            sex: n % 2 ? "male" : "female",
            build: ["strong", "regular", "slim"][n % 3],
            fantasy: n % 3 === 0,
          };
          c.width = 336;
          const player = capture("human", physique, item);
          if (player !== capture("dwarf", physique, item)) throw Error("different hero " + id + " " + theme);
          c.width = 288;
          if (player !== capture("dwarf", physique, item, true)) throw Error("different mannequin " + id + " " + theme);
          checks++;
        }
      return { checks, views, models: models.length, themes: Object.keys(art.themes).length };
    }, base),
  );
} finally {
  await b.close();
}
