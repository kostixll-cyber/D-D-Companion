import { build } from "esbuild";
import { webkit, chromium } from "playwright";
import { writeFileSync } from "node:fs";
const res = await build({
  stdin: {
    contents:
      'export * from "./src/emberHead";export * from "./src/pixelPortrait";export * from "./src/portraitStyle";export * from "./src/equipment";export * from "./src/forge";',
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "iife",
  write: false,
  globalName: "art",
});
for (const engine of [webkit, chromium]) {
  const b = await engine.launch();
  try {
    const page = await b.newPage();
    await page.addScriptTag({ content: res.outputFiles[0].text });
    let result = await page.evaluate(() => {
      const canvas = (w, h = w) => Object.assign(document.createElement("canvas"), { width: w, height: h });
      const look = art.defaults({ race: "human", classId: "fighter" });
      let heads = 0,
        body = 0,
        faces = 0;
      const c = canvas(112),
        ctx = c.getContext("2d", { willReadFrequently: true });
      const margin = (size, ctx) => {
        const a = ctx.getImageData(0, 0, size, size).data;
        for (let i = 0; i < size; i++)
          for (let j of [i, size * (size - 1) + i, i * size, i * size + size - 1]) if (a[j * 4 + 3]) return false;
        return true;
      };
      for (let sex = 0; sex < 2; sex++)
        for (let race = 0; race < 4; race++)
          for (let head = 0; head < 5; head++)
            for (let hair = 0; hair < 12; hair++)
              for (const detail of [false, true]) {
                const current = { ...look, sex, race, head, hair, beard: hair % 4, face: hair % 6, mark: hair % 5 };
                ctx.clearRect(0, 0, 112, 112);
                ctx.save();
                ctx.translate(54, 75);
                ctx.scale(3, 3);
                art.emberHead(ctx, current, hair % 3 === 0, hair % 4 === 0, detail);
                ctx.restore();
                if (!margin(112, ctx)) throw Error("margin " + JSON.stringify(current));
                heads++;
              }
      const atlas = canvas(12 * 96, 8 * 96),
        out = atlas.getContext("2d");
      out.imageSmoothingEnabled = false;
      const seen = new Set(),
        sizes = [];
      for (let sex = 0; sex < 2; sex++)
        for (let race = 0; race < 4; race++)
          for (let build = 0; build < 3; build++)
            for (let job = 0; job < 4; job++) {
              const current = {
                ...art.defaults({ race: art.ancestry[race], classId: art.jobs[job] }),
                sex,
                build,
                fantasy: sex,
              };
              const frame = art.renderPortrait(current, 320),
                encoded = art.embedStyle(frame.toDataURL("image/jpeg", 0.93).split(",")[1], current);
              const decoded = art.readStyle(
                Uint8Array.from(atob(encoded), (x) => x.charCodeAt(0)),
                { race: art.ancestry[race], classId: art.jobs[job] },
              );
              if (!decoded || art.lookCode(decoded) !== art.lookCode(current)) throw Error("code");
              seen.add(encoded);
              sizes.push(encoded.length);
              out.drawImage(frame, 96 * (job * 3 + build), 96 * (4 * sex + race), 96, 96);
              body++;
            }
      const states = {};
      for (const key of [
        "hair",
        "face",
        "beard",
        "head",
        "mark",
        "mood",
        "skin",
        "eyes",
        "locks",
        "cloak",
        "sky",
        "build",
        "sex",
        "fantasy",
        "weapon",
        "style",
        "garb",
      ]) {
        const variants = new Set();
        for (let i = 0; i < art.settings[key].length; i++) {
          const current = { ...look, sex: key === "fantasy" ? 1 : 0, [key]: i };
          variants.add(art.renderPortrait(current, 224).toDataURL());
        }
        states[key] = variants.size;
      }
      const headCanvas = canvas(256),
        headContext = headCanvas.getContext("2d", { willReadFrequently: true });
      for (let i = 0; i < 6; i++) {
        headContext.clearRect(0, 0, 256, 256);
        headContext.save();
        art.paint(headContext, { ...look, hair: 5, face: i }, "head");
        headContext.restore();
        if (!margin(256, headContext)) throw Error("face " + i);
        faces++;
      }
      const sample = canvas(48 * 8, 48 * 6),
        o = sample.getContext("2d");
      o.imageSmoothingEnabled = false;
      const weapons = new Map(),
        collisions = [];
      for (const item of art.base.filter((i) => ["armor", "weapon"].includes(i.kind))) {
        const v = art.renderPortrait(look, 224, [item]);
        o.drawImage(v, 48 * (weapons.size % 8), 48 * Math.floor(weapons.size / 8), 48, 48);
        const image = v.toDataURL();
        if (weapons.has(image)) collisions.push([item.id, weapons.get(image)]);
        weapons.set(image, item.id);
      }
      return {
        image: atlas.toDataURL(),
        items: sample.toDataURL(),
        heads,
        faces,
        body,
        unique: seen.size,
        maxEmbedded: sizes.reduce((a, b) => Math.max(a, b)),
        states,
        uniqueWorn: weapons.size,
        collisions,
      };
    });
    for (const key of ["image", "items"]) {
      writeFileSync(".test-data/head-" + key + ".png", Buffer.from(result[key].split(",")[1], "base64"));
      delete result[key];
    }
    if (result.uniqueWorn !== 48 || result.unique !== 96 || result.collisions.length) throw Error(JSON.stringify(result));
    console.log(engine.name(), result);
  } finally {
    await b.close();
  }
}
