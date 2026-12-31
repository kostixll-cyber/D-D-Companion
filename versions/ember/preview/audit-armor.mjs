import { build } from "vite";
import { chromium } from "playwright";
import { resolve } from "node:path";
import { base } from "../src/equipment.ts";

const res = await build({
  configFile: false,
  logLevel: "error",
  build: { write: false, lib: { entry: resolve("preview/sprites.ts"), name: "art", formats: ["iife"] } },
});
const b = await chromium.launch();
try {
  const p = await b.newPage({ viewport: { width: 1800, height: 100 } });
  await p.addScriptTag({ content: (Array.isArray(res) ? res[0] : res).output[0].code });
  console.log(
    await p.evaluate(
      ({ base }) => {
        const ranks = Object.keys(art.rarities),
          themes = Object.keys(art.themes);
        let count = 0;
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
        const canvas = document.createElement("canvas"),
          form = document.createElement("canvas");
        canvas.width = canvas.height = 64;
        form.width = 288;
        form.height = 336;
        const ctx = canvas.getContext("2d", { willReadFrequently: true }),
          body = form.getContext("2d", { willReadFrequently: true });
        for (const id of ids)
          for (const grade of ranks) {
            const silhouettes = new Set(),
              bodies = new Set();
            for (const theme of themes) {
              const forge = { ...art.preset(id, grade, 0, "classic"), theme };
              const gear = [{ ...base.find((e) => e.id === id), rarity: grade, forge }];
              if (art.forgeFor(gear[0]).theme !== theme) throw Error("Rejected " + theme);
              ctx.clearRect(0, 0, 64, 64);
              art.drawIcon(ctx, gear[0], 64);
              const pixels = ctx.getImageData(0, 0, 64, 64).data;
              silhouettes.add(pixels.filter((c, k) => k % 4 === 3).join(""));
              art.paintMannequin(body, "human", gear, [], { sex: "male", build: "regular" });
              const data = body.getImageData(0, 0, 288, 336).data;
              let rgb = Number.parseInt(art.rarityGem[grade].slice(1), 16),
                found = 0;
              for (let j = 0; j < data.length; j += 4)
                if ((data[j] << 16) + (data[j + 1] << 8) + data[j + 2] === rgb) found++;
              if (!found) throw new Error(id + " " + grade + " " + theme + " gem missing");
              bodies.add(data.filter((c, k) => k % 4 === 3).join(""));
              count++;
            }
            if (silhouettes.size !== 11 || bodies.size !== 11)
              throw Error([id, grade, silhouettes.size, bodies.size].join(" "));
          }
        return count;
      },
      { base },
    ),
  );
} finally {
  await b.close();
}
