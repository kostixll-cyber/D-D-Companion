import { flameMount, paintHero } from "./mannequin";
import { pixelTools } from "./pixelTools";
import { forgeFor } from "./forge";
import { rarity, rarityGem } from "./rarity";
import { watchMotion } from "./itemMagic";
import { artifactFx } from "./artifactFx";
import type { Item } from "./equipment";
import type { Look } from "./portraitStyle";
import type { HeroState } from "./heroState";

// Keep the expensive polygon work on a few reusable poses. Live particles
// are composited separately and never enter saved JPEGs or PNGs.
export function liveHero(
  canvas: HTMLCanvasElement,
  look: Look,
  worn: Item[],
  state?: HeroState,
  antitoxin = false,
  withSky = false,
) {
  const ctx = canvas.getContext("2d")!;
  const poses = new Map<number, { frame: HTMLCanvasElement; mounts: ReturnType<typeof paintHero> }>();
  const weapon = worn.find((i) => i.kind === "weapon");
  const forged = weapon && forgeFor(weapon);
  const glow = weapon && (forged?.glow || state?.blessed);
  const artifacts = new Map(worn.filter((i) => rarity(i) === "artifact").map((i) => [i, artifactFx(i, 0.85, 112)]));
  const asleep = state?.down || state?.dead;
  const fixed = asleep || state?.frozen;
  const fire = fixed ? undefined : flameMount(look, worn);
  ctx.setTransform(canvas.width / 112, 0, 0, canvas.height / 112, 0, 0);
  const { star, disc, r, line } = pixelTools(ctx);
  const colors = [
    state?.poisoned && "a1ee4a",
    state?.burning && "ff7c37",
    state?.magic && "83d9ff",
    state?.blessed && "ffe475",
    state?.frozen && "c3adff",
    antitoxin && "70f6c2",
    state?.hurt && "ff6887",
  ].filter((c): c is string => !!c);
  let prev = -1;
  function draw(t: number) {
    const lift = fixed ? 0 : Number(t % 28 >= 9 && t % 28 < 21);
    const blink = !!asleep || t % 37 === 23;
    const sway = fixed ? 0 : [0, 2, 2, 2, 2, 0, -2, -2, -2, -2][Math.floor(t / 2) % 10];
    const key = (sway + 2) * 4 + lift * 2 + Number(blink);
    if (prev === key && !fire && !glow && !artifacts.size && !colors.length) return;
    prev = key;
    let pose = poses.get(key);
    if (!pose) {
      const frame = document.createElement("canvas");
      frame.width = frame.height = canvas.width;
      const mounts = paintHero(
        frame.getContext("2d")!,
        look,
        worn,
        {
          blink,
          lift,
          sway,
          hurt: !!state?.hurt,
          asleep,
        },
        withSky,
      );
      pose = { frame, mounts };
      // Six 336 × 336 RGBA idle poses. Blinks are transient.
      if (!blink || fixed) poses.set(key, pose);
    }
    ctx.clearRect(0, 0, 112, 112);
    ctx.drawImage(pose.frame, 0, 0, 112, 112);
    if (state?.dead) {
      disc("24172f", 56, 94, 10);
      disc("f8edda", 56, 92, 6, 5);
      r("f8edda", 52, 95, 9, 4);
      for (const x of [52, 57]) r("24172f", x, 91, 3, 3);
      for (const x of [54, 57]) r("24172f", x, 97, 1, 2);
      return;
    }
    const small = look.race === 3;
    if (fire) {
      // Tiny lifting cinders are painted over the cached poses at 8 Hz.
      for (let i = 0; i < 8; i++) {
        const age = (t + i * 7) % 19,
          drift = Math.sin(age * 0.46 + i * 3) * 2;
        const x = fire.x + fire.k * (drift + (i % 2 ? 1 : -1) * (2 + (i % 4) + age * 0.16));
        const y = fire.y - lift - fire.k * (5 + age * (fire.hot ? 1.35 : 1.04));
        r(fire.hot ? (age > 11 ? "ee7626" : "ffdf72") : age > 11 ? "10a7c7" : "9dffff", x, y, 1, age < 5 ? 2 : 1);
      }
    }
    for (const { item, x, y } of pose.mounts) {
      const effect = artifacts.get(item);
      if (effect) {
        effect(ctx, x, y, t);
      } else if (item === weapon && glow) {
        const hue = state?.blessed ? "ffe373" : rarityGem[rarity(item)].slice(1);
        disc(hue + "28", Math.round(x), Math.round(y), 7, 10);
        star("fff8df", Math.round(x), Math.round(y) - 2);
      }
    }
    if (state?.hurt) {
      line("ff6557", 46, 74, 42, 79, 44, 82);
      disc("c62642", 44, 83, 2);
    }
    if (colors.length) {
      for (let i = 0; i < 12; i++) {
        const c = colors[i % colors.length];
        const x = 56 + (i % 2 ? 1 : -1) * ((small ? 24 : 35) + ((i * 7) % 14));
        const y = 95 - ((13 * i + t) % 66);
        if (i % 3) star(c, x, y);
        else {
          disc(c + "55", x, y, 3);
          r(c, x - 1, y - 1, 2, 2);
        }
      }
    }
  }
  draw(0);
  if (state?.dead || (fixed && !glow && !artifacts.size && !colors.length)) return;
  return watchMotion(canvas, draw, () => {
    draw(0);
    poses.clear();
  });
}
