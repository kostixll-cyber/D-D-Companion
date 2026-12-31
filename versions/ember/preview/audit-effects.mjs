import { build } from "vite";
import { webkit, chromium } from "playwright";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const dist = await build({
  configFile: false,
  logLevel: "error",
  build: { write: false, lib: { entry: resolve("preview/sprites.ts"), name: "fx", formats: ["iife"] } },
});
const b = await (process.argv[2] === "chrome" ? chromium : webkit).launch();
try {
  const p = await b.newPage({ viewport: { width: 1152, height: 1250 } });
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  await p.addScriptTag({ content: (Array.isArray(dist) ? dist[0] : dist).output[0].code });
  await p.evaluate(() => {
    window.item = (id, theme) => {
      const family = fx.family(id),
        shield = family === "shield";
      return {
        id,
        name: id,
        shield,
        kind: shield || ["light", "medium", "heavy"].includes(family) ? "armor" : "weapon",
        rarity: "artifact",
        forge: fx.preset(id, "artifact", 0, theme),
      };
    };
    window.canvas = (width, height = width) => {
      const c = document.createElement("canvas");
      c.width = width;
      c.height = height;
      return c;
    };
  });
  const result = await p.evaluate(() => {
    document.body.replaceChildren();
    const themes = Object.keys(fx.themes),
      models = Object.keys(fx.models);
    const invalid = [],
      signatures = new Map();
    for (const id of models)
      for (const theme of themes) {
        const it = item(id, theme);
        if (fx.forgeFor(it).theme !== theme) invalid.push([id, theme, "parse"]);
        for (const [w, h, s] of [
          [64, 64, 1.3],
          [96, 112, 0.82],
          [112, 112, 0.85],
        ]) {
          const effect = fx.artifactFx(it, s, w, h),
            calls = [];
          const ctx = {
            canvas: { width: w * 3, height: h * 3 },
            save() {},
            restore() {},
            setTransform() {},
            fillRect() {},
            drawImage(img, x, y, ww, hh) {
              calls.push([x, y, ww, hh]);
              if (x < 0 || y < 0 || x + ww > w * 3 || y + hh > h * 3) invalid.push([id, theme, x, y]);
            },
          };
          for (let t = 0; t < 48; t++)
            effect(ctx, w === 64 ? 32 : it.kind === "weapon" ? 17 : w - 18, w === 64 ? 30 : 37, t);
          if (new Set(calls.map((c) => c.slice(0, 2).join(","))).size < 8) invalid.push([id, theme, "static"]);
          if (w === 64 && theme === "classic") {
            const key = JSON.stringify(calls);
            signatures.set(key, [...(signatures.get(key) ?? []), id]);
          }
        }
      }
    return {
      models: models.length,
      themes: themes.length,
      n: themes.length * models.length,
      invalid: invalid.slice(0, 5),
      same: [...signatures.values()].filter((s) => s.length > 1),
    };
  });
  console.log(result);
  assert.deepEqual(result.same, []);
  assert.deepEqual(result.invalid, []);
  await p.evaluate(() => {
    const it = item("plate", "dragon");
    const c = canvas(256),
      m = canvas(288, 336),
      h = canvas(336);
    document.body.append(c, m, h);
    const intervals = new Set();
    window.intervals = intervals;
    const setI = window.setInterval.bind(window),
      clearI = window.clearInterval.bind(window);
    window.setInterval = (cb, ms) => {
      const t = setI(cb, ms);
      intervals.add(t);
      return t;
    };
    window.clearInterval = (t) => {
      intervals.delete(t);
      clearI(t);
    };
    fx.drawIcon(c.getContext("2d"), it, 256);
    const ms = fx.paintMannequin(m.getContext("2d"), "human", [it], []);
    window.stops = [
      fx.animateArtifacts(c, [{ item: it, x: 32, y: 30 }], 64, 64, 1.3),
      fx.animateArtifacts(m, ms, 96, 112, 0.82),
      fx.liveHero(h, fx.defaults({ race: "human", classId: "fighter" }), [it]),
    ];
  });
  const frames = () => p.locator("canvas").evaluateAll((cs) => cs.map((c) => c.toDataURL()));
  await p.waitForTimeout(330);
  const a = await frames();
  await p.waitForTimeout(370);
  const d = await frames();
  assert.equal(await p.evaluate(() => intervals.size), 1);
  assert.ok(a.every((x, i) => x !== d[i]));
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.waitForTimeout(200);
  const f = await frames();
  await p.waitForTimeout(350);
  assert.deepEqual(f, await frames());
  assert.equal(await p.evaluate(() => intervals.size), 0);
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => intervals.size), 1);
  assert.equal(
    await p.evaluate(() => {
      stops.forEach((s) => s());
      return intervals.size;
    }),
    0,
  );
  assert.deepEqual(errors, []);
  console.log("motion, reduce, clock, cleanup ok");
} finally {
  await b.close();
}
