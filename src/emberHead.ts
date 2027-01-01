import { pixelTools } from "./pixelTools";
import { type Look, cloaks, locks, eyes, skin } from "./portraitStyle";

const black = "0e0c19",
  edge = "1b1220",
  brass = "815037",
  gold = "d39348",
  gleam = "ffe3a1";

// Coordinates in the artwork are thirds of a figure pixel, top of skull at 0.
// Snap silhouettes to whole pixels for the figure and keep the finer grid in close-ups.
function brushes(ctx: CanvasRenderingContext2D, detail: boolean) {
  const brush = pixelTools(ctx);
  const k = detail ? 1 : 3;
  const snap = (n: number) => Math.round(n / k);
  const p = (color: string, ...points: number[]) => brush.poly(color, ...points.map(snap));
  const l = (color: string, ...points: number[]) => brush.line(color, ...points.map(snap));
  const r = (color: string, x: number, y: number, w = 1, h = 1) =>
    brush.r(color, snap(x), snap(y), Math.max(1, snap(w)), Math.max(1, snap(h)));
  const d = (color: string, x: number, y: number, w: number, h = w) =>
    brush.disc(color, snap(x), snap(y), Math.max(1, snap(w)), Math.max(1, snap(h)));
  return { p, l, r, d, detail };
}
type Brushes = ReturnType<typeof brushes>;

export function emberHead(ctx: CanvasRenderingContext2D, look: Look, blink = false, hurt = false, detail = false) {
  ctx.save();
  ctx.translate(0, -15);
  if (detail) ctx.scale(1 / 3, 1 / 3);
  const b = brushes(ctx, detail);
  if (look.head === 3) helm(b);
  else if (look.head === 4) wizard(b, blink, hurt);
  else {
    if (look.head === 2) hoodBack(b, look);
    else hairBack(b, look);
    face(b, look, blink, hurt);
    if (look.head === 2) hood(b, look);
    else hair(b, look);
    if (look.head === 1) circlet(b, look);
  }
  ctx.restore();
}

function helm({ p, l, r, d, detail }: Brushes) {
  const dusk = "1b2031",
    iron = "334051",
    slate = "51667a",
    steel = "8397a5",
    frost = "b6d2d6",
    light = "edf8ed";
  // A wind-swept horsehair crest, secured by a brass socket.
  p(black, -23, -10, -20, -17, -14, -21, -4, -22, -9, -25, 0, -24, 8, -20, 12, -14, 12, 2, -13, 2, -16, -11);
  p("53142b", -21, -12, -15, -19, -3, -19, -5, -24, 4, -21, 10, -16, 11, -4, -12, 1, -11, -13);
  p(
    "86132e",
    -15,
    -18,
    -3,
    -19,
    -5,
    -23,
    4,
    -20,
    8,
    -16,
    10,
    -10,
    8,
    -5,
    4,
    -10,
    4,
    -5,
    -3,
    -13,
    -10,
    -10,
    -8,
    -16,
    -17,
    -15,
  );
  p("bc213b", -6, -18, -1, -18, -3, -22, 4, -19, 8, -14, 8, -9, 4, -14, 0, -15, -6, -13);
  l("f4544b", -2, -21, 3, -19, 6, -16);
  p(black, -8, -6, 9, -7, 11, 0, -7, 1);
  p(brass, -6, -5, 7, -5, 9, -1, -6, 0);
  r(gold, 2, -5, 5, 4);
  r(gleam, 5, -5, 2, 2);
  // Dome and hinge.
  p(black, -21, 14, -18, 6, -12, 1, -5, -2, 7, -2, 15, 2, 20, 11, 20, 30, 17, 40, 9, 46, 1, 46, -15, 41, -21, 32);
  p(dusk, -19, 13, -15, 5, -8, 1, 6, -1, 15, 5, 19, 15, 16, 36, 5, 44, -14, 39, -18, 29);
  p(iron, -14, 9, -7, 3, 7, 0, 14, 5, 17, 17, -3, 19, -13, 15);
  p(slate, -6, 9, 0, 2, 7, 0, 14, 5, 16, 11, 7, 8, 2, 10, -9, 12);
  p(steel, 1, 7, 4, 2, 9, 2, 14, 6, 15, 9, 10, 7, 7, 6);
  l(frost, 6, 2, 10, 3, 12, 5);
  l(slate, -19, 16, -16, 7, -12, 4);
  p(iron, -18, 25, -13, 19, -8, 23, -6, 38, -13, 36, -16, 32);
  l("3f8995", -19, 23, -17, 31, -13, 36);
  p(black, -14, 15, 9, 8, 21, 12, 23, 21, 21, 34, 11, 44, 3, 45, -11, 39, -14, 30);
  p(slate, -12, 16, 10, 10, 20, 14, 20, 18, 11, 14, -8, 20);
  p(steel, -6, 15, 11, 10, 19, 14, 20, 16, 10, 13, 1, 16);
  l(frost, 0, 13, 10, 10, 17, 13);
  r(light, 10, 10, 4, 2);
  p(iron, -11, 25, 11, 19, 21, 22, 19, 34, 10, 42, 3, 43, -9, 37);
  p(slate, -5, 24, 11, 19, 20, 22, 19, 33, 10, 41, 0, 40);
  p(steel, 6, 22, 11, 19, 19, 22, 15, 35, 10, 40, 7, 37);
  l(frost, 0, 22, 11, 19, 19, 22);
  // The slots turn with the visor, narrowing on its far cheek.
  if (detail) {
    for (const [x, y, w, h] of [
      [-8, 26, 3, 9],
      [-2, 24, 3, 12],
      [4, 23, 3, 14],
      [14, 23, 2, 12],
      [18, 24, 2, 8],
    ]) {
      r(black, x, y, w, h);
      r(dusk, x, y + h - 2, w, 2);
      r(steel, x, y + h, w);
    }
    l(frost, 11, 20, 10, 38);
    r(light, 11, 19, 2, 7);
    l(dusk, -10, 36, 3, 41, 10, 41, 17, 35);
    r(gold, -6, 37, 2, 2);
    r(gold, 14, 36, 2, 2);
  } else {
    r(black, -6, 24, 3, 10);
    r(black, 0, 24, 3, 13);
    r(black, 6, 21, 3, 15);
    r(black, 15, 24, 3, 10);
    r(frost, 10, 19, 3, 15);
    r(light, 11, 19);
  }
  d(black, -13, 20, 6);
  d(iron, -13, 20, 4);
  d(steel, -12, 19, 2);
  r(frost, -12, 18);
}

function wizard({ p, l, r, detail }: Brushes, blink: boolean, hurt: boolean) {
  const soot = "0a0814",
    fold = "20182b",
    umber = "4c2933",
    copper = "a45531",
    fire = "ed9941";
  p(soot, -15, 10, 15, 9, 17, 36, 21, 49, 10, 46, 3, 56, -8, 46, -21, 50, -15, 34);
  p(fold, -12, 25, -9, 21, -8, 37, -3, 45, -14, 39);
  p(umber, -11, 28, -9, 25, -9, 39, -5, 43, -12, 39);
  p(umber, 12, 22, 15, 21, 15, 39, 9, 47, 5, 47, 10, 39);
  p(copper, 10, 32, 14, 26, 14, 37, 9, 43);
  l(fire, 13, 33, 13, 38, 10, 41);
  // A kink in the cone and a rising brim leave the face in shadow.
  p(
    soot,
    -48,
    25,
    -39,
    19,
    -23,
    12,
    -17,
    8,
    -16,
    -12,
    -25,
    -21,
    -28,
    -14,
    -30,
    -24,
    -26,
    -27,
    -13,
    -26,
    -3,
    -21,
    19,
    2,
    33,
    4,
    46,
    9,
    49,
    12,
    37,
    14,
    19,
    17,
    -4,
    20,
    -28,
    28,
    -40,
    28,
  );
  p(fold, -25, -25, -13, -24, -5, -19, 18, 5, 6, 6, -9, -9, -5, -6, -15, -18);
  p(umber, -19, -24, -12, -23, -5, -19, -2, -15, -12, -20);
  p(umber, -8, -13, -3, -14, 4, -9, 1, -8, -5, -9);
  p(umber, -1, -6, 5, -8, 13, 0, 8, 0);
  l(copper, -10, -21, -6, -19);
  l(copper, -1, -14, 3, -10);
  l(copper, 6, -6, 10, -2);
  p(umber, -18, 7, 1, 2, 17, 1, 19, 5, -3, 7, -20, 12);
  p(copper, -6, 5, 7, 2, 18, 2, 16, 4);
  p(fold, -32, 19, -18, 12, 3, 7, 25, 7, 39, 9, 22, 10, -11, 15, -26, 21);
  p(umber, -37, 22, -9, 13, 3, 10, 25, 6, 42, 9, 24, 10, 3, 13);
  p(copper, -13, 16, 3, 10, 24, 6, 41, 9, 22, 8, 4, 13);
  p(fire, 0, 12, 8, 9, 24, 6, 34, 8, 21, 8);
  l(brass, -36, 21, -24, 18, -20, 18);
  r(gleam, 15, 7, 6);
  if (blink) return;
  for (const [x, y] of [
    [0, 23],
    [10, 22],
  ]) {
    if (detail) {
      r(umber, x - 1, y - 1, 5, 7);
      r(fire, x, y, 3, 5);
      r(hurt ? "ff6256" : "fff9b6", x, y, 3, 4);
    } else r(hurt ? "ff6256" : "fff197", x, y, 3, 6);
  }
}

function hoodBack({ p, l }: Brushes, look: Look) {
  const [, dark, fold, cloth] = cloaks[look.cloak];
  p(black, -35, 42, -30, 29, -29, 13, -24, 2, -14, -8, 3, -11, 15, -8, 24, 3, 26, 18, 24, 34, 29, 44, 16, 50, -13, 49);
  p(dark, -32, 41, -28, 30, -27, 14, -22, 2, -13, -6, 2, -9, 14, -6, 22, 4, 24, 16, 22, 35, 26, 43, 17, 47, -12, 47);
  p(fold, -26, 20, -21, 3, -12, -5, -3, -5, -19, 8);
  l(cloth, -19, 1, -11, -5, -6, -6);
  p(black, -21, 27, -16, 11, 6, 0, 20, 7, 23, 23, 16, 45, -8, 48, -24, 40);
}

function hood({ p, l, r, detail }: Brushes, look: Look) {
  const [, dark, fold, cloth, light] = cloaks[look.cloak];
  const [, deep, mid] = locks[look.locks];
  // The deep cowl obscures the ears. A lock of hair escapes under the hem.
  if (look.hair !== 5) {
    p(deep, -14, 11, 12, 4, 14, 9, 7, 11, -4, 18, -2, 14, -8, 19, -9, 32, -15, 21);
    l(mid, -8, 16, 2, 10, 9, 9);
  }
  p(
    black,
    -29,
    39,
    -24,
    25,
    -25,
    14,
    -17,
    1,
    1,
    -7,
    14,
    -5,
    22,
    6,
    23,
    22,
    20,
    34,
    16,
    37,
    18,
    23,
    14,
    11,
    9,
    8,
    2,
    11,
    -9,
    20,
    -12,
    32,
    -7,
    44,
    -2,
    50,
    -22,
    42,
  );
  p(dark, -29, 38, -24, 17, -16, 2, 0, -6, 13, -3, 20, 5, 21, 24, 18, 13, 12, 6, 6, 7, -4, 12, -13, 21, -16, 33, -11, 43);
  p(fold, -23, 18, -14, 5, 2, -4, 13, -3, 20, 7, 20, 15, 15, 6, 9, 4, -3, 9, -14, 20, -19, 33, -20, 26, -26, 34);
  p(cloth, -14, 10, -3, 2, 6, -3, 14, 0, 18, 5, 11, 2, 3, 4);
  l(light, 4, -1, 10, -2, 15, 1);
  p(fold, -23, 32, -19, 27, -17, 35, -11, 41, -19, 38);
  l(cloth, -24, 38, -19, 35, -14, 40);
  l(brass, -13, 31, -12, 22, -7, 15, 8, 5, 14, 7, 19, 15);
  l(gold, -4, 13, 8, 5, 12, 6);
  if (detail) {
    l(light, -15, 18, -10, 13, -4, 10);
    l(black, -23, 24, -20, 15, -15, 10);
    for (const [x, y] of [
      [-12, 16],
      [-6, 11],
      [0, 7],
      [6, 4],
      [12, 4],
      [17, 9],
    ])
      r(gleam, x, y);
  }
}

function circlet({ p, l, r, detail }: Brushes, look: Look) {
  const [, stone, glow] = eyes[look.eyes];
  p(black, -19, 13, -14, 10, 1, 12, 9, 5, 16, 11, 19, 8, 18, 14, 14, 15, 9, 20, 2, 16, -14, 15);
  p(brass, -18, 12, -13, 11, 1, 13, 9, 6, 15, 12, 18, 10, 17, 13, 13, 14, 9, 18, 1, 15, -12, 14);
  l(gold, -15, 12, 0, 13, 9, 7, 15, 12, 18, 11);
  l(gleam, -3, 13, 2, 13, 7, 9);
  l(gleam, 11, 9, 15, 12);
  p(black, 5, 13, 9, 8, 13, 13, 9, 18);
  p(stone, 6, 13, 9, 9, 12, 13, 9, 16);
  r(glow, 9, 11, 2, 4);
  r("fffdea", 9, 11);
  if (detail) {
    l(gold, -15, 11, -18, 8, -12, 9, -7, 12);
    l(gleam, -14, 9, -10, 10);
    r(gold, -9, 14, 2, 2);
    r(gleam, -8, 14);
    r(glow, 8, 14, 2);
    r(gleam, 10, 17);
  }
}

// Temple, cheek width, angle of jaw, jaw height, chin width and length.
const shapes = [
  [16, 16, 11, 35, 5, 43],
  [17, 18, 14, 34, 6, 42],
  [17, 17, 15, 37, 8, 43],
  [15, 15, 10, 37, 5, 45],
  [18, 17, 10, 33, 3, 43],
  [15, 18, 8, 35, 4, 44],
];
function face(b: Brushes, look: Look, blink: boolean, hurt: boolean) {
  const { p, l, r, detail } = b;
  const { sex, race, mark, mood } = look;
  const dwarf = race === 2,
    small = race === 3,
    elf = race === 1;
  const [, dark, half, base, lit] = skin[look.skin];
  const [temple, width, jaw, corner, chin, length] = shapes[look.face];
  const size = (dwarf ? 2 : 0) - sex;
  const cheek = width + size,
    jawX = -jaw - size + sex,
    end = length - (small ? 2 : 0);
  const chinL = 4 - chin - size,
    chinR = 6 + chin + size;
  const right = temple + Math.min(1, size);
  // Jaw silhouette, reflected light and the plane facing the light.
  p(
    black,
    -temple,
    10,
    -10,
    3,
    -4,
    1,
    7,
    1,
    14,
    5,
    right,
    12,
    right,
    21,
    cheek,
    27,
    cheek - 1,
    34,
    chinR,
    end - 2,
    chinR - 3,
    end,
    chinL,
    end,
    jawX,
    corner,
    -cheek,
    26,
  );
  p(
    dark,
    1,
    2,
    11,
    4,
    right - 1,
    12,
    right - 1,
    22,
    cheek - 1,
    28,
    cheek - 2,
    34,
    chinR - 1,
    end - 3,
    chinR - 3,
    end - 1,
    chinL,
    end - 1,
    jawX + 1,
    corner - 1,
    -cheek + 1,
    25,
    -temple + 1,
    12,
    -10,
    5,
  );
  p(
    half,
    -12,
    16,
    -7,
    7,
    2,
    3,
    11,
    5,
    right - 1,
    13,
    right - 2,
    22,
    cheek - 1,
    27,
    cheek - 2,
    33,
    chinR - 1,
    end - 4,
    chinR - 4,
    end - 2,
    chinL + 2,
    end - 2,
    jawX + 3,
    corner - 2,
    -7,
    27,
    -10,
    23,
  );
  if (detail) {
    // Broad planes of light leave the eyes and mouth as the only dark accents.
    p(base, -6, 15, 2, 6, 10, 6, right - 2, 12, right - 2, 22, cheek - 1, 27,
      cheek - 3, 33, chinR - 2, end - 4, chinR - 4, end - 3, 3, end - 3,
      -1, 36, -4, 29, -5, 23);
    p(lit, 1, 14, 7, 9, 12, 10, right - 2, 15, 10, 16, 2, 16);
    p(half, -7, 20, -3, 17, 5, 19, 5, 22, -2, 25, -7, 25);
    p(lit, -3, 27, 0, 26, 4, 26, 2, 28, -2, 28);
  } else {
    p(
      base,
      -7,
      16,
      -3,
      8,
      7,
      5,
      13,
      9,
      right - 1,
      15,
      right - 2,
      22,
      cheek - 1,
      27,
      cheek - 3,
      33,
      chinR - 2,
      end - 4,
      chinR - 5,
      end - 2,
      3,
      end - 3,
      -2,
      36,
      -5,
      28,
      -1,
      22,
    );
    p(lit, 0, 15, 5, 10, 13, 10, right - 2, 15, right - 2, 19, 10, 20, 5, 18, -1, 18);
    p(half, -9, 24, -3, 20, 6, 21, 5, 25, -3, 28);
    p(lit, -4, 28, 2, 26, 6, 26, 4, 29, -1, 30);
    p(lit, 12, 25, cheek - 1, 25, cheek - 2, 31, 13, 29);
    p(half, -5, 29, -1, 32, 1, 37, -3, 34, -5, 33);
  }
  // Ears stay clear of the cheek. The swept point extends past the hair.
  if (look.head !== 2) {
    const x = elf ? -29 : small ? -23 : -19 - size,
      y = elf ? 15 : small ? 20 : 22;
    p(black, -10, 31, -16, 30, x, y, x + 5, y, -10, 22);
    p(half, -10, 28, -14, 29, x + 2, y + 1, x + 6, y + 1, -10, 23);
    l(base, x + 2, y + 1, x + 7, y + 1, -10, 24);
    p(dark, x + 5, y + 3, -13, 24, -11, 27, -14, 27);
    if (elf || sex) {
      r(gold, -15, 28, 2, 3);
      r(gleam, -15, 28);
    }
  }
  if (detail) {
    // A small lit tip suggests the turn of the head without outlining the bridge.
    const tip = dwarf ? 12 : 10;
    p(lit, 8, 24, tip, 27, tip, 28, 8, 28);
    r(half, 6, 29, 2);
    r(half, 7, 30, tip - 6);
    r(half, tip + 1, 29);
    if (dwarf) r(half, 5, 29, 2);
    const smile = !hurt && mood === 1,
      frown = hurt || mood === 2;
    const lip = sex && look.skin < 3 ? "873d43" : "411d2b";
    const mouth = small && !look.beard ? 34 : 35;
    r(lip, 3, mouth, 7);
    if (smile) {
      l(lip, 1, mouth - 2, 3, mouth);
      r(lip, 10, mouth - 1);
    } else if (frown) {
      r(lip, 2, mouth + 1, 2);
    }
    r(half, 5, mouth + (sex ? 1 : 2), 4);
  } else {
    r(lit, 10, 26, 3, 4);
    r(dark, 7, 30, 5);
    r(sex ? dark : edge, 4, 35, 8);
    if (mood === 1 && !hurt) r(dark, 1, 33);
    if (mood === 2 || hurt) r(dark, 1, 38);
  }
  expression(b, look, blink, hurt, detail ? Math.min(10, right - 6) : Math.min(12, right - 4));
  if (mark === 1 || small) {
    for (const [x, y] of [
      [-5, 28],
      [-1, 27],
      [2, 28],
      [4, 27],
      [7, 28],
      [Math.min(14, cheek - 2), 27],
      [0, 30],
    ])
      if (detail || x === -5 || x === 2) r(detail ? dark : half, x, y);
  }
  if (mark === 2) {
    l(dark, -4, 33, 0, 26, 3, 19, 4, 15);
    if (detail) {
      l(lit, -3, 33, 1, 26);
      l(lit, 4, 19, 5, 15);
    }
  }
  if (mark === 3) {
    l("553158", -5, 24, -1, 28, -5, 31, -6, 26, -2, 30);
    l("69e5d5", -5, 24, -2, 27, -4, 30);
    r("cefeee", -3, 27);
  }
  if (mark === 4) {
    l(edge, -15, 15, -1, 21, 15, 30);
    p(black, -5, 20, 3, 20, 6, 22, 5, 26, 2, 28, -3, 27);
    p("3b2935", -3, 21, 3, 21, 4, 23, 2, 26, -1, 26);
    r(brass, -4, 21, 2, 2);
  }
  if (look.beard) beard(b, look, chinL, end);
}

function expression({ r, l, detail }: Brushes, look: Look, blink: boolean, hurt: boolean, far: number) {
  const [, shadow, iris] = eyes[look.eyes];
  const brow = locks[look.locks][1];
  const stern = look.mood === 2 || hurt;
  if (!detail) {
    r(edge, -3, stern ? 21 : 18, 8);
    r(edge, far, stern ? 21 : 18, 5);
    r(black, -1, 23, blink ? 6 : 3);
    r(black, far, 23, blink ? 5 : 3);
    if (!blink) {
      r(iris, 3, 23);
      r(iris, far + 3, 23);
    }
    return;
  }
  const arch = stern ? 20 : look.mood === 1 ? 17 : 18;
  l(brow, -5, 18, -3, 17, 0, 17, 4, arch);
  l(brow, far, arch, far + 3, 17, far + 4, 17);
  if (!look.sex) {
    l(brow, -4, 18, 0, 18, 4, arch + 1);
    l(brow, far, arch + 1, far + 3, 18, far + 4, 18);
  }
  if (blink || hurt) {
    l(edge, -4, 23, -2, 24, 2, 24, 4, 23);
    l(edge, far, 23, far + 1, 24, far + 3, 24, far + 4, 23);
    return;
  }
  const top = stern || !look.sex ? 22 : 21;
  for (const [x, width, pupil] of [[-3, 8, 0], [far, 5, far + 1]]) {
    r(edge, x, top, width);
    r("f6e5d5", x + (x === far ? 0 : 1), top + 1, width - 1, 25 - top);
    r(black, pupil, top, 3, 26 - top);
    r(shadow, pupil, 24, 3);
    r(iris, pupil + 1, 25, 2);
    r("fffbea", pupil + 2, top);
  }
  r(edge, -4, top, 2, 2);
  if (look.sex) r(edge, -5, top - 1, 2);
}

function beard(b: Brushes, look: Look, chin: number, end: number) {
  const { p, r, l, detail } = b,
    [, deep, mid, base, light] = locks[look.locks];
  if (look.beard === 1) {
    l(deep, -10, 30, -8, 35, chin, end - 2, 6, end - 1, 11, end - 4);
    r(deep, 4, 33, 4);
    r(deep, 10, 33, 3);
    if (detail)
      for (const [x, y] of [
        [-9, 28],
        [-8, 31],
        [-6, 34],
        [-4, 33],
        [-5, 36],
        [-2, 36],
        [-1, 38],
        [1, 37],
        [2, 39],
        [3, 40],
        [5, 39],
        [5, 41],
        [7, 40],
        [9, 39],
        [11, 38],
        [13, 36],
      ])
        r(mid, x, y);
    return;
  }
  const long = look.beard === 3;
  p(black, -12, 23, -6, 29, 0, 35, 7, 38, 12, 37, 16, 30, 15, 41, 12, 49, 6, long ? 55 : 51, -3, 48, -10, 40);
  p(deep, -11, 25, -5, 32, 3, 38, 11, 38, 15, 34, 13, 45, 6, 49, -4, 45, -10, 38);
  p(mid, -5, 34, 3, 39, 12, 37, 14, 35, 12, 44, 7, 49, -1, 44);
  p(base, 4, 38, 12, 37, 10, 42, 6, 46);
  p(deep, -2, 38, 3, 32, 9, 31, 14, 32, 16, 37, 9, 34, 4, 35);
  l(base, 1, 34, 7, 32);
  l(light, 10, 32, 13, 33);
  if (long) {
    braid(b, look, -4, 39, 3, 4);
    braid(b, look, 9, 40, -2, 5);
  }
}

function braid({ p, l, r, d, detail }: Brushes, look: Look, x: number, y: number, drift: number, n: number) {
  const [, deep, mid, base, light] = locks[look.locks];
  for (let i = 0; i < n; i++) {
    const a = x + Math.round((drift * i) / n),
      v = y + i * 4,
      turn = i % 2 ? 1 : -1;
    d(black, a, v, 5, 4);
    d(deep, a, v, 4, 3);
    p(mid, a + turn * 3, v - 3, a + turn * 4, v, a - turn * 2, v + 3, a - turn * 4, v + 1);
    l(base, a + turn * 3, v - 2, a - turn, v + 1);
    if (detail) r(light, a + 2, v - 2, 2);
  }
  x += drift;
  y += n * 4;
  p(black, x - 3, y - 3, x + 3, y - 3, x + 4, y + 7, x, y + 5, x - 4, y + 6);
  p(mid, x - 1, y, x + 2, y, x + 2, y + 5);
  r(brass, x - 3, y - 3, 7, 4);
  r(gold, x, y - 3, 4, 3);
  r(gleam, x + 1, y - 3, 2, 2);
}

function hairBack(b: Brushes, look: Look) {
  const { p, l, d, r } = b,
    [, deep, mid, base, light] = locks[look.locks];
  switch (look.hair) {
    case 1:
      p(black, -20, 11, 15, 9, 21, 24, 20, 37, 23, 41, 12, 39, 4, 35, -19, 42, -25, 38, -21, 34, -23, 22);
      p(deep, -20, 16, 15, 13, 19, 23, 19, 39, 9, 37, -20, 39, -18, 34, -22, 27);
      l(mid, 17, 17, 19, 29, 18, 35);
      break;
    case 2:
      braid(b, look, -12, 28, -7, 7);
      break;
    case 4:
      p(
        black,
        -13,
        10,
        -22,
        4,
        -32,
        7,
        -38,
        17,
        -37,
        26,
        -32,
        36,
        -33,
        45,
        -39,
        53,
        -28,
        49,
        -22,
        41,
        -21,
        30,
        -26,
        20,
        -21,
        16,
        -14,
        19,
      );
      p(deep, -17, 9, -26, 6, -34, 11, -37, 20, -31, 34, -31, 44, -34, 49, -25, 43, -23, 31, -28, 21, -24, 14);
      p(mid, -18, 10, -26, 7, -33, 11, -35, 19, -31, 15, -26, 15, -23, 13);
      p(mid, -33, 18, -32, 27, -26, 37, -27, 43, -24, 35, -26, 27);
      l(base, -32, 11, -27, 8, -21, 9);
      r(brass, -23, 9, 6, 9);
      r(gold, -23, 9, 6, 3);
      break;
    case 6:
      p(black, -14, 11, -20, 14, -23, 23, -22, 34, -25, 42, -18, 38, -11, 28);
      p(mid, -17, 16, -20, 30, -18, 34, -14, 25);
      break;
    case 7:
    case 10:
      p(black, -19, 11, 15, 6, 20, 19, 22, 44, 28, 58, 14, 52, 9, 44, -4, 45, -25, 63, -22, 50, -31, 56, -23, 35);
      p(deep, -17, 12, 14, 10, 19, 20, 20, 42, 24, 54, 10, 45, -6, 42, -23, 58, -20, 46, -27, 51, -21, 35);
      p(mid, -17, 18, -16, 40, -24, 54, -21, 43, -20, 26);
      l(mid, 17, 14, 19, 39, 22, 49);
      l(base, 18, 20, 20, 40);
      if (look.hair === 7) braid(b, look, 17, 26, 3, 7);
      else {
        p(mid, -20, 24, -23, 44, -29, 49, -24, 40);
        l(base, -22, 33, -24, 42, -28, 46);
      }
      break;
    case 9:
      d(black, -8, -7, 14, 11);
      d(deep, -8, -7, 12, 10);
      p(mid, -18, -9, -14, -14, -4, -16, 3, -12, -6, -12, -11, -10, -15, -5);
      p(base, -10, -14, -3, -15, 2, -11, -6, -12);
      l(light, -6, -15, -1, -14);
      l(mid, -17, -5, -11, -7, -3, -12);
      r(brass, -16, -4, 19, 4);
      r(gold, -8, -4, 9, 3);
      r(gleam, -3, -4, 3);
      break;
    case 11:
      for (let i = 0; i < 6; i++) {
        const x = i === 5 ? 17 : -21 + 3 * i,
          y = 40 + ((i * 7) % 17),
          t = i % 2 === 0 ? -7 : 2;
        p(black, x - 4, 9, x + 4, 10, x + t + 4, y - 8, x + t + 2, y, x + t - 4, y);
        p(deep, x - 3, 13, x + 3, 14, x + t + 2, y - 2, x + t - 3, y - 2);
        l(mid, x + 2, 18, x + t + 2, y - 6);
        if (i % 2 === 0) {
          r(brass, x + t - 4, y - 9, 8, 4);
          r(gold, x + t + 1, y - 9, 3, 3);
        }
      }
      break;
  }
}

function hair(b: Brushes, look: Look) {
  const { p, l, r, d, detail } = b,
    [, deep, mid, base, light] = locks[look.locks],
    h = look.hair;
  if (h === 5) return;
  if (h === 6) {
    p(
      black,
      -17,
      15,
      -19,
      -2,
      -14,
      0,
      -13,
      -10,
      -9,
      -5,
      -1,
      -14,
      0,
      -10,
      11,
      -15,
      10,
      -10,
      19,
      -9,
      16,
      -5,
      21,
      -2,
      16,
      7,
      8,
      10,
      1,
      6,
      -10,
      9,
    );
    p(
      deep,
      -15,
      10,
      -16,
      1,
      -11,
      6,
      -12,
      -5,
      -7,
      -2,
      -2,
      -10,
      0,
      -6,
      8,
      -12,
      7,
      -8,
      16,
      -7,
      13,
      -4,
      19,
      -2,
      15,
      5,
      6,
      7,
      -1,
      4,
    );
    p(mid, -9, 5, -4, -5, -2, 1, 4, -6, 12, -7, 10, -3, 17, -2, 13, 5, 7, 6, 2, 3);
    p(base, 1, 2, 9, -5, 7, 0, 15, -2, 11, 4, 7, 4);
    l(light, 7, 1, 11, 0, 14, -1);
    return;
  }
  if (h === 3 || h === 8) {
    const big = h === 8;
    const ring = big
      ? [
          [-19, 21],
          [-23, 13],
          [-24, 4],
          [-20, -5],
          [-11, -10],
          [-2, -11],
          [8, -10],
          [17, -6],
          [22, 2],
          [22, 9],
          [17, 9],
          [9, 7],
          [-1, 7],
          [-10, 13],
        ]
      : [
          [-15, 18],
          [-18, 10],
          [-16, 4],
          [-11, 1],
          [-5, -2],
          [2, -3],
          [9, -1],
          [15, 3],
          [16, 8],
          [9, 7],
          [3, 12],
          [-4, 10],
          [-10, 12],
        ];
    const s = big ? 9 : 6;
    for (const [x, y] of ring) d(black, x, y, s);
    d(deep, 0, 3, big ? 23 : 16, big ? 16 : 10);
    for (const [x, y] of ring) {
      d(deep, x, y, s - 2);
      if (y < 12 || !big) {
        d(mid, x + 1, y - 1, s - 3);
        d(deep, x, y + 1, s - 4);
        if (x >= -7) {
          l(base, x - 1, y - s + 3, x + 2, y - s + 3, x + s - 3, y - 1);
          if (detail) r(light, x + 1, y - s + 3, 2);
        }
      }
    }
    if (big)
      for (const [x, y] of [
        [-13, 1],
        [-5, -4],
        [4, -2],
        [14, 2],
        [-16, 9],
        [-6, 7],
      ]) {
        d(deep, x, y, 6);
        l(mid, x - 4, y, x - 3, y - 3, x + 1, y - 4, x + 4, y - 2);
        if (detail) l(base, x, y - 4, x + 2, y - 3, x + 3, y - 2);
      }
    return;
  }
  // Common swept crown. The fringe, nape and side locks define each cut.
  const swept = h === 4 || h === 7 || h === 9;
  p(
    black,
    -20,
    22,
    -23,
    11,
    -20,
    4,
    -13,
    -2,
    1,
    -5,
    11,
    -3,
    18,
    2,
    20,
    10,
    17,
    15,
    13,
    11,
    7,
    10,
    -2,
    14,
    -8,
    19,
    -10,
    27,
    -15,
    20,
  );
  p(deep, -19, 21, -21, 10, -18, 4, -10, -1, 3, -3, 11, -2, 17, 3, 18, 11, 12, 8, 7, 8, -3, 12, -9, 17, -10, 23, -14, 18);
  p(mid, -18, 10, -15, 4, -7, 0, 3, -2, 12, 0, 17, 5, 13, 7, 7, 4, -5, 8, -9, 12, -8, 7);
  p(base, -8, 4, 1, -1, 9, 0, 14, 3, 6, 2, 0, 4);
  if (detail) {
    l(light, 1, 0, 7, 0, 11, 1);
    l(deep, -18, 8, -11, 5, -4, 4);
    l(base, -14, 10, -10, 7, -7, 6);
  }
  if (swept) {
    p(deep, -21, 12, -7, 9, 8, 4, 14, 8, 6, 9, -5, 15, -11, 20, -15, 17);
    l(mid, -18, 14, -7, 11, 4, 6);
    l(base, 1, 7, 7, 5, 11, 6);
    if (h === 7) {
      braid(b, look, -8, 25, -4, 8);
      for (let j = 0; j < 4; j++) {
        const x = -9 + j * 4,
          y = 19 - j * 3;
        d(deep, x, y, 4);
        l(base, x + 2, y - 3, x + 1, y, x - 2, y + 2);
      }
    }
  } else if (h === 1) {
    p(black, -21, 9, -7, 6, 19, 5, 19, 18, 12, 16, 9, 12, 9, 17, -3, 17, -6, 14, -7, 34, -11, 41, -24, 40, -21, 31);
    p(deep, -19, 9, -6, 7, 17, 5, 17, 15, 11, 12, 7, 8, 7, 15, -2, 15, -7, 11, -9, 35, -13, 39, -21, 38, -19, 31);
    p(mid, -14, 9, -7, 6, 15, 4, 17, 11, 12, 9, 9, 7, 6, 7, 6, 11, -4, 9, -10, 14, -13, 28, -15, 18);
    l(base, -10, 9, -4, 6, 4, 5);
    l(base, 9, 4, 14, 6, 16, 9);
    l(mid, -19, 18, -17, 30, -19, 37);
    l(mid, -10, 23, -11, 34, -13, 38);
  } else if (h === 10 || h === 2) {
    p(black, -14, 12, 5, 3, 14, 6, 18, 15, 11, 10, 6, 9, 0, 15, -5, 18, -7, 29, -5, 35, -10, 31, -12, 23);
    p(deep, -13, 11, 5, 4, 12, 6, 16, 12, 6, 7, 0, 13, -7, 17, -8, 30, -11, 23);
    p(mid, -12, 12, 2, 5, 5, 5, 0, 11, -8, 15, -9, 24);
    l(base, -7, 12, 1, 7, 5, 5);
    l(light, -2, 9, 2, 7);
    if (h === 10) {
      p(deep, -11, 17, -8, 21, -9, 34, -5, 45, -7, 56, -9, 42, -13, 35);
      l(base, -9, 21, -11, 34, -7, 44);
    }
  } else if (h === 11) {
    for (let i = 0; i < 5; i++) {
      const x = -10 + i * 6,
        y = i < 2 ? 24 - i * 5 : 10 + i;
      p(black, x - 3, 4, x + 4, 4, x + 4, y - 4, x, y, x - 4, y);
      p(deep, x - 2, 4, x + 2, 3, x + 2, y - 4, x - 2, y - 2);
      l(mid, x + 1, 4, x + 2, y - 6);
      if (i === 1 || i === 4) {
        r(brass, x - 3, y - 6, 7, 3);
        r(gold, x + 1, y - 6, 3, 3);
      }
    }
  } else {
    p(
      black,
      -21,
      12,
      -27,
      11,
      -20,
      5,
      -22,
      0,
      -11,
      3,
      9,
      -2,
      20,
      -3,
      18,
      1,
      24,
      3,
      18,
      8,
      21,
      14,
      12,
      10,
      1,
      17,
      4,
      11,
      -7,
      16,
      -11,
      24,
      -15,
      17,
      -22,
      22,
    );
    p(
      deep,
      -19,
      15,
      -23,
      12,
      -17,
      9,
      -18,
      4,
      -9,
      6,
      12,
      0,
      17,
      -1,
      13,
      3,
      21,
      4,
      15,
      7,
      18,
      11,
      12,
      8,
      4,
      14,
      6,
      9,
      -8,
      14,
      -11,
      20,
      -13,
      14,
      -19,
      18,
    );
    p(mid, -16, 9, -5, 2, 9, 0, 15, 0, 11, 4, 17, 4, 8, 8, 2, 8, -8, 12, -5, 7);
    p(base, -5, 5, 1, 2, 11, 1, 6, 4, 12, 4, 7, 6, 2, 5);
    if (detail) {
      l(light, 2, 2, 7, 1);
      l(mid, -16, 13, -11, 10);
      l(base, 13, 6, 16, 5);
    }
  }
}
