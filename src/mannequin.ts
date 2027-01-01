import { pixelTools } from "./pixelTools";
import { renderPortrait } from "./pixelPortrait";
import { ancestry, jobs, physiqueOf, type Look } from "./portraitStyle";
import { base, startingGear, type Item } from "./equipment";
import { classes, defaultPhysique, type Choices, type Physique } from "./rules";
import type { Mount } from "./itemMagic";
import { drawWeapon } from "./forgeArt";
import { cap, cuirass, skirt, beltAndScarf } from "./armorLayers";
import { emberHead } from "./emberHead";
import { emberSky } from "./emberSky";
import { rig, type Rig, type Pose, ink, gilt } from "./emberRig";
import { cloak, arm, glove, legs } from "./emberBody";

function square(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas;
}
let layer: HTMLCanvasElement | undefined;
export function paintHero(ctx: CanvasRenderingContext2D, look: Look, equipment?: Item[], pose?: Pose, withSky = false) {
  let worn = equipment;
  let carried: string[] = [];
  if (!worn) {
    const gear = startingGear(classes[jobs[look.job]].kits[look.garb]);
    carried = Object.keys(gear.items);
    worn = base.filter((i) => gear.equipped.includes(i.id) && (look.weapon || (i.kind !== "weapon" && !i.shield)));
  }
  return project(ctx, rig(ancestry[look.race], physiqueOf(look), worn, carried, look, pose), withSky || !equipment);
}

export function renderAvatar(look: Look, size = 320, equipment?: Item[]) {
  // Legacy looks may still carry frame=1. Only equipment uses paintHero.
  return renderPortrait(look, size, equipment);
}
export function paintMannequin(
  ctx: CanvasRenderingContext2D,
  race: Choices["race"],
  worn: Item[],
  carried: string[],
  physique: Physique = defaultPhysique,
) {
  return project(ctx, rig(race, physique, worn, carried), false);
}

// One surface for the whole skeleton. Attachments follow the same projection,
// including the six breathing poses and the narrow 96-column fitting-room crop.
function project(ctx: CanvasRenderingContext2D, s: Rig, sky: boolean) {
  const form = (layer ??= square(336)).getContext("2d")!;
  form.setTransform(3, 0, 0, 3, 0, 0);
  form.clearRect(0, 0, 112, 112);
  const mounts = figure(form, s);
  const cols = s.look ? 112 : 96;
  const { w, h, left, top } = projection(s);
  ctx.save();
  ctx.setTransform(ctx.canvas.width / cols, 0, 0, ctx.canvas.height / 112, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, cols, 112);
  if (s.look && sky) emberSky(ctx, s.look.sky);
  const { disc: d, r } = pixelTools(ctx);
  if (!s.look) {
    d(ink, 48, 104, 39, 6);
    d("694334", 48, 103, 38, 6);
    d("b38152", 48, 102, 38, 6);
    d("493340", 48, 102, 37, 5);
    d("201a2a", 48, 101, 34, 4);
    for (const x of [19, 32, 47, 63, 76]) r(gilt[3], x, x === 19 || x === 76 ? 106 : 108, 2);
  }
  // Contact shadows must end above the fixed front edge of the pedestal.
  d("090617b8", cols / 2, 101, Math.round(w * 0.27), s.look ? 3 : 1);
  d("090617ad", cols / 2 - 3, 100, Math.round(w * 0.2), 2);
  ctx.drawImage(form.canvas, left, top, w, h);
  ctx.restore();
  return mounts.map(({ item, x, y }) => ({ item, x: left + (x * w) / 112, y: top + (y * h) / 112 }));
}

function projection(s: Rig) {
  const cols = s.look ? 112 : 96;
  const w = Math.round((s.width * cols) / 100),
    h = s.dwarf ? w : Math.round(1.12 * s.height);
  return { w, h, left: Math.round((cols - w) / 2), top: 102 - Math.round((102 * h) / 112) };
}

export function flameMount(look: Look, worn: Item[]) {
  const s = rig(ancestry[look.race], physiqueOf(look), worn, [], look);
  if (!s.fire) return;
  const { w, h, left, top } = projection(s);
  return { x: left + (s.ox * w) / 112, y: top + ((s.oy - 4) * h) / 112, hot: s.hot, k: h / 112 };
}

function flame(ctx: CanvasRenderingContext2D, s: Rig) {
  const { disc: d, line: l, poly: p, r } = pixelTools(ctx);
  const x = s.ox,
    y = s.oy - 4,
    j = s.wind;
  const [a, b, c, e, g] = s.hot
    ? ["c03716", "e75b1c", "ff932e", "ffd14d", "fffce5"]
    : ["11477e", "087da5", "10cadd", "55ffed", "efffff"];
  ctx.save();
  ctx.translate(x, y);
  if (s.hot) ctx.scale(1.25, 1.25);
  for (let i = 14; i >= 6; i -= 2) d(c + "12", 0, -4, i);
  p(a, -2, 0, -5, -4, -4, -9, -2, -7, 0, -11, 0, -15, 3 + j, -18, 2 + j, -12, 4, -9, 4, -6, 6, -8, 4, -2, 2, 0);
  p(b, -3, 0, -5, -5, -5, -11, -3, -9, -2, -7, 1, -12, 2 + j, -15, 2, -9, 4, -7, 3, -4, 5, -6, 4, -2, 1, 1);
  p(c, -2, 0, -4, -4, -3, -8, -2, -6, 1, -10, 2, -8, 1, -6, 3, -4, 4, -5, 3, -1, 1, 1);
  p(e, -2, 0, -3, -4, -1, -3, 1, -8, 1, -5, 3, -3, 2, 0);
  p(g, -1, 0, -2, -3, 0, -2, 1, -5, 2, -2, 1, 0);
  l(c, -6, -10, -7, -13);
  r(e, -4, -12, 1, 2);
  for (const [u, v] of [
    [-5, -16],
    [-2, -14],
    [4, -13],
    [1, -19],
    [6, -10],
    [8, -13],
    [-7, -6],
    [5, -20],
    [-1, -22],
    [6, -17],
  ]) {
    r((v + j) % 3 ? b : c, u + j, v + Math.round(j * u * 0.2), 1, v % 3 ? 1 : 2);
  }
  ctx.restore();
}

function figure(ctx: CanvasRenderingContext2D, s: Rig) {
  const mounts: Mount[] = [];
  const { r, shape: q, line: l, disc: d } = pixelTools(ctx);
  const { look, weapon, shield, armor, bodyX: x, chin, tilt, skinTone } = s;
  cloak(ctx, s);
  legs(ctx, s);
  // Long shafts and shoulder-borne blades pass behind the head and pauldrons.
  if (weapon && (s.pole || s.high)) mounts.push(attach(weapon, s.wx, s.wy, 1));
  if (!s.cross) arm(ctx, s, false);
  cap(ctx, s, false);
  if (!s.drawBow && !s.cross && !s.side) glove(ctx, s, false);
  skirt(ctx, s);
  cuirass(ctx, s);
  q(skinTone[0], x - 4, chin - 4, x + 4, chin - 4, x + 5, chin + 3, x, chin + 6, x - 5, chin + 3);
  r(skinTone[1], x, chin - 2, 4, 5);
  if (!look) {
    d(ink, x, chin - 2, 7, 3);
    d(gilt[2], x, chin - 3, 6, 2);
    r(gilt[1], x - 2, chin - 9, 5, 6);
    r(gilt[3], x - 1, chin - 8, 2, 5);
    d(ink, x, chin - 11, 4);
    d(gilt[1], x, chin - 11, 3);
    d(gilt[2], x - 1, chin - 12, 2);
    r(gilt[4], x - 2, chin - 13, 2);
    l(gilt[4], x - 5, chin - 4, x - 2, chin - 5, x + 2, chin - 5);
  }
  if (s.cross) arm(ctx, s, false);
  arm(ctx, s, true);
  cap(ctx, s, true);
  beltAndScarf(ctx, s);
  if (look) {
    ctx.save();
    ctx.translate(x + tilt + 1, chin);
    if (s.race === "halfling") ctx.scale(1.1, 1.13);
    emberHead(ctx, look, s.pose?.blink, s.pose?.hurt);
    ctx.restore();
  }
  if (armor) mounts.push({ item: armor, x: s.near - 4, y: s.top + 1 });
  function attach(item: Item, x: number, y: number, scale: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale / 2, scale / 2);
    const mount = drawWeapon(ctx, item, 0, 0, 2, item === weapon ? (s.hold ?? false) : false);
    ctx.restore();
    if ("pennon" in mount && mount.pennon) {
      const u = x + mount.pennon.x - 1,
        v = y + mount.pennon.y + 2;
      const edge = Math.min(103, u + 20),
        j = s.wind;
      q(
        s.fabric[0],
        u - 1,
        v,
        u + 6,
        v - 1,
        edge - 5,
        v + 3 + j,
        edge,
        v + 2 + j,
        edge - 2,
        v + 5 + j,
        edge,
        v + 6 + j,
        edge - 7,
        v + 6 + j,
        u + 4,
        v + 3,
        u - 3,
        v + 4,
      );
      l(s.fabric[2], u, v + 2, u + 5, v + 1, edge - 6, v + 4 + j, edge - 2, v + 4 + j);
      l(s.fabric[3], u, v + 1, u + 5, v, u + 9, v + 2);
      l(gilt[3], u - 2, v + 2, u, v);
    }
    return { item, x: x + mount.x * scale, y: y + mount.y * scale };
  }
  if (shield) {
    const scale = s.race === "halfling" ? 0.84 : 0.9;
    attach(shield, s.ox, s.oy, scale);
    mounts.push({ item: shield, x: s.ox + 4, y: s.oy - 6 });
  }
  if (weapon && !s.high && !s.pole) {
    mounts.push(attach(weapon, s.wx, s.wy, s.hold ? 1 : s.bow ? 0.93 : s.race === "elf" ? 0.76 : 0.83));
    if (s.drawBow || s.cross || s.side) glove(ctx, s, false);
  }
  glove(ctx, s, true);
  if (s.fire && !s.pose?.asleep) flame(ctx, s);
  return mounts;
}
