// node --import tsx preview/audit-ember.mjs [webkit]
import { build } from "vite";
import { webkit, chromium } from "playwright";
import { resolve } from "node:path";
import { base } from "../src/equipment.ts";
import assert from "node:assert/strict";
const result = await build({
  configFile: false,
  logLevel: "error",
  build: { write: false, lib: { entry: resolve("preview/sprites.ts"), name: "art", formats: ["iife"] } },
});
const browser = await (process.argv.includes("webkit") ? webkit : chromium).launch();
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: (Array.isArray(result) ? result[0] : result).output[0].code });
  const stats = await page.evaluate(({base,shape}) => {
    const failures = new Set(),
      bodies = new Set(),
      icons = new Set(),
      equipment = new Set(),
      times = [];
    const make = (w, h = w) =>
      Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d", {
        willReadFrequently: true,
      });
    const c = make(336),
      m = make(288, 336),
      icon = make(48);
    const look = { ...art.defaults({ race: "human", classId: "fighter" }), frame: 1 };
    let maxJpeg = 0,
      poses = 0,
      mounts = 0;
    const edges = (ctx, id) => {
      const w = ctx.canvas.width,
        h = ctx.canvas.height;
      const pixels = ctx.getImageData(0, 0, w, h).data;
      for (let i = 0; i < h; i++) {
        if (pixels[i * w * 4 + 3] || pixels[((i + 1) * w - 1) * 4 + 3]) failures.add("side " + id);
      }
      for (let i = 0; i < w; i++) {
        if (pixels[i * 4 + 3]) failures.add("top " + id);
        if (pixels[((h - 1) * w + i) * 4 + 3]) failures.add("bottom " + id);
      }
    };
    for (const item of base) {
      icon.clearRect(0, 0, 48, 48);
      if (item.kind === "armor" || item.kind === "weapon") {
        const start = performance.now();
        art.paintHero(c, look, [item]);
        times.push(performance.now() - start);
        equipment.add(c.canvas.toDataURL());
        art.drawIcon(icon, item, 48);
      } else {
        icon.save();
        icon.scale(2, 2);
        art.paintItem(icon, item.id, true);
        icon.restore();
      }
      icons.add(icon.canvas.toDataURL());
    }
    const forge = (id) => ({
      ...base.find((i) => art.compatible(i, id)),
      rarity: "artifact",
        forge: { ...art.preset(id, "artifact", 0, "demon",shape), length: 5, width: 5, curve: 4 },
    });
    for (const race of art.ancestry)
      for (const sex of ["male", "female"])
        for (const build of ["slim", "regular", "strong"])
          for (const fantasy of [false, true]) {
            const physique = { sex, build, fantasy };
            const persona = { race, physique, classId: "wizard" };
            const l = { ...art.defaults(persona), head: 4, frame: 1 };
            art.paintHero(c, l, []);
            bodies.add(c.canvas.toDataURL());
            const jpeg = art.embedStyle(art.renderAvatar(l).toDataURL("image/jpeg", 0.93).split(",")[1], l);
            maxJpeg = Math.max(maxJpeg, jpeg.length);
            const read = art.readStyle(
              Uint8Array.from(atob(jpeg), (x) => x.charCodeAt(0)),
              persona,
            );
            if (!read || art.lookCode(read) !== art.lookCode(l)) failures.add("code");
            for (const [head, hair] of [
              [4, 0],
              [3, 0],
              [0, 9],
              [1, 8],
              [2, 11],
            ]) {
              const pose = { blink: false, hurt: true, lift: 1, sway: -2 };
              art.paintHero(c, { ...l, hair, head }, [], pose);
              edges(c, race + " head " + head);
              poses++;
            }
            // Check every armour fit with the optional neckline on all builds,
            // in addition to the complete catalogue on the two extreme builds.
            const fitted = fantasy && sex === "female";
            if (!fitted && (fantasy || build === "regular")) continue;
            for (const id of Object.keys(art.models)) {
              if (fitted && !["light","medium","heavy"].includes(art.family(id))) continue;
              const item = forge(id);
              for (const ctx of [c, m]) {
                const w = ctx.canvas.width / 3;
                const a = ctx === c ? art.paintHero(ctx, l, [item]) : art.paintMannequin(ctx, race, [item], [], physique);
                edges(ctx, id + " " + race);
                if (a.length !== 1) throw Error(id + " mount");
                const mount = a[0];
                const effect = art.artifactFx(item, ctx === c ? 0.85 : 0.82, w, 112);
                const test = {
                  canvas: ctx.canvas,
                  save() {},
                  restore() {},
                  setTransform() {},
                  fillRect() {},
                  drawImage(img, x, y, ww, hh) {
                    if (x < 0 || y < 0 || x + ww > w * 3 || y + hh > 336) failures.add(id + " fragment outside");
                    // The dwarf's shoulders sit lower on a square pixel grid.
                    const chin = 102 - (race === "dwarf" ? 59 : 71) * ([1, 1.05, 1, 0.68][l.race] - 0.03 * l.sex);
                    if (
                      ctx === c &&
                      y < chin * 3 &&
                      y + hh > (chin - 16) * 3 &&
                      x + ww > (w / 2 - 8) * 3 &&
                      x < (w / 2 + 6) * 3
                    )
                      failures.add(id + " fragment on face " + race);
                  },
                };
                for (let t = 0; t < 48; t++) effect(test, mount.x, mount.y, t);
                mounts++;
              }
            }
          }
    return {
      poses,
      mounts,
      icons: icons.size,
      heroes: equipment.size,
      bodies: bodies.size,
      maxJpeg,
      medianMs: times.sort((a, b) => a - b)[24],
      failures: [...failures],
    };
  }, {base,shape:process.argv.includes("form")?"phallic":undefined});
  console.log(stats);
  assert.equal(stats.icons, 71);
  assert.equal(stats.heroes, 48);
  assert.equal(stats.bodies, 48);
  assert.equal(stats.mounts, 1888 + 4 * 3 * 12 * 2);
  assert.deepEqual(stats.failures, []);
} finally {
  await browser.close();
}
