import type { Forge } from "./forge";

type CrestDraw = {
  p: (color: string, ...points: number[]) => void;
  line: (color: string, stroke: number, ...points: number[]) => void;
  oval: (
    color: string,
    x: number,
    y: number,
    w: number,
    h?: number,
    n?: number,
  ) => void;
  m: string[];
  t: string[];
  a: string[];
  ink: string;
};

type ArmorDraw = CrestDraw & {
  gem: (
    x: number,
    y: number,
    w: number,
    h?: number,
    colors?: string[],
    n?: number,
  ) => void;
  jewel: string[];
};

// The figure and inventory icon share the same mirrored cutting patterns.
function shoulderTools(
  draw: CrestDraw,
  x: number,
  y: number,
  side: number,
  size: number,
) {
  const { t, ink } = draw;
  const points = (v: number[]) =>
    v.map((n, i) => (i % 2 ? y + size * n : x + side * size * n));
  const p = (c: string, ...v: number[]) => draw.p(c, ...points(v));
  const line = (c: string, ...v: number[]) =>
    draw.line(c, size * 0.78, ...points(v));
  const disc = (c: string, u: number, v: number, w: number, h = w) =>
    draw.oval(c, x + side * size * u, y + size * v, w * size, h * size);
  const outlined = (c: string, ...v: number[]) => {
    p(c, ...v);
    line(ink, ...v, v[0], v[1]);
  };
  const rivet = (u: number, v: number) => {
    disc(ink, u, v, 1.15);
    disc(t[3], u, v - 0.2, 0.76);
    disc(t[4], u - 0.25, v - 0.4, 0.33);
  };
  return { p, line, disc, outlined, rivet, points };
}

// The articulated guard sits below the crest. Its lower edge stays visible
// even under the long fangs and feathers of the larger ornaments.
export function shoulderGuard(
  variant: number,
  draw: CrestDraw,
  x: number,
  y: number,
  side: number,
  size: number,
) {
  if (!variant) return;
  const { m, t, ink } = draw;
  const { p, line, disc, outlined, rivet } = shoulderTools(
    draw,
    x,
    y,
    side,
    size,
  );
  const face = side < 0 ? m[3] : m[2];
  switch (variant) {
    case 1: // Round boss
      disc(ink, 0, 0, 5);
      disc(t[2], 0, 0, 4.4);
      disc(m[1], 0, 0, 3.5);
      disc(face, -0.5, -0.6, 2.8);
      line(m[4], -3, 0, -2, -2, 0, -3);
      rivet(0, 0);
      break;
    case 2: // Boxed turnback
      outlined(m[1], -5, -3, 1, -6, 5, -3, 5, 6, -4, 4);
      p(face, -4, -2, 1, -5, 2, 4, -4, 2);
      line(m[4], -4, -2, 1, -5, 4, -3);
      line(t[3], -4, 3, 4, 5, 4, -2);
      rivet(-1, 0);
      break;
    case 3: // Sliding lames
      for (let i = 2; i >= 0; i--) {
        const v = i * 3,
          u = 4 - i;
        outlined(m[1], -5, v - 4, u, v - 2, u + 1, v + 3, -4, v + 1);
        p(face, -4, v - 3, u - 1, v - 1, u, v + 2, -4, v);
        line(t[3], -4, v, u, v + 2);
      }
      break;
    case 4: // Flared spaulder
      outlined(m[1], -5, -3, 0, -1, 9, -5, 6, 1, 2, 5, -4, 6);
      p(face, -4, -2, 0, 0, 8, -4, 2, 2, -3, 4);
      line(m[4], -4, -2, 0, 0, 8, -4);
      line(t[3], -3, 5, 2, 4, 5, 1);
      rivet(-1, 2);
      break;
    case 5: // Pointed hanging shield
      outlined(m[1], -5, -4, 1, -6, 6, -3, 5, 4, 0, 10, -5, 4);
      p(face, -4, -3, 1, -5, 0, 8, -4, 3);
      line(t[3], -4, -2, -4, 3, 0, 8, 4, 3, 5, -2);
      line(t[4], -3, 0, 0, 3, 4, 0);
      line(m[4], 0, 3, 0, 6);
      break;
  }
}

// Local origin is the upper outside corner of the shoulder cap.
export function pauldron(
  f: Forge,
  grade: number,
  draw: CrestDraw,
  x: number,
  y: number,
  side: number,
  scale: number,
) {
  if (!f.theme || f.theme === "classic") return;
  const { m, t, a, ink } = draw;
  const size = scale * (grade >= 4 ? 1 : grade > 1 ? 0.9 : 0.82);
  const { p, line, disc, outlined, rivet, points } = shoulderTools(
    draw,
    x,
    y,
    side,
    size,
  );
  const bone = ["#6e3a34", "#cd935e", "#ffe4a3", "#fffbe1"];
  switch (f.theme) {
    case "elf": {
      // The centre ribs of the two leaves meet at the hinge.
      outlined(a[1], -4, 2, -2, -4, 4, -7, 7, -11, 6, -4, 2, 1, -3, 4);
      p(a[2], -3, 1, -1, -4, 4, -6.5, 6, -9);
      line(a[4], -3, 2, 0, -2, 4, -5, 6, -9);
      outlined(m[1], -2, 4, 2, 0, 7, -1, 11, -4, 9, 1, 5, 4, 2, 4, 0, 6);
      p(m[3], 0, 3, 2, 1, 8, -1, 5, 2);
      line(t[4], -2, 4, 2, 2, 6, 1, 10, -3);
      rivet(-2, 2);
      break;
    }
    case "dwarf": {
      // Stepped, interlocking cheek plates on a squared shoulder block.
      outlined(m[1], -5, 2, -5, -4, -2, -7, 6, -7, 10, -3, 10, 5, 6, 8, 1, 6);
      p(m[3], -4, -4, -2, -6, 6, -6, 9, -3, 5, -3, 3, -4);
      p(m[2], -4, -3, 4, -3, 7, 0, 7, 5, 5, 6, -4, 2);
      line(t[4], -4, -4, -2, -6, 5, -6);
      line(t[2], 8, -3, 8, 4, 6, 6, 4, 6);
      p(ink, -3, 0, 1, -4, 5, 0, 1, 4);
      p(t[3], -2, 0, 1, -3, 4, 0, 1, 3);
      p(a[0], -0.5, 0, 1, -1.5, 2.5, 0, 1, 1.5);
      rivet(6, 1);
      break;
    }
    case "orc": {
      for (const [u, v, tip, height] of [
        [-2, 0, 0, -10],
        [2, 1, 8, -9],
        [5, 4, 12, -2],
      ]) {
        outlined(m[1], u - 2, v, tip, height, u + 2.5, v + 1);
        p(m[3], u - 1.4, v, tip, height, u, v + 0.5);
      }
      outlined(m[1], -5, -2, 1, -3, 7, 0, 9, 6, 5, 5, 4, 8, 0, 3, -5, 4);
      line(m[3], -4, -1.4, 1, -2, 6, 0.5);
      p(a[2], -2, 0, 1, -1, 4, 5);
      rivet(-3, 1);
      rivet(5, 2);
      break;
    }
    case "imperial": {
      // Horsehair fan seated in a gilded socket, with a skirt of leather tabs.
      for (let i = 0; i < 3; i++) {
        const u = 2 + i * 2.6;
        outlined(a[1], u - 2, 1, u, 1, u + 2, 8, u, 7);
        line(t[3], u, 6, u + 1.5, 7);
      }
      outlined(
        a[1],
        -4,
        1,
        -5,
        -6,
        0,
        -10,
        6,
        -9,
        10,
        -5,
        11,
        0,
        6,
        -3,
        2,
        -2,
        1,
        2,
      );
      p(a[2], -4, -5, 0, -9, 5, -8, 9, -5, 4, -6, -2, 0);
      line(a[3], -4, -5, 0, -9, 4, -8);
      for (let i = 0; i < 3; i++) line(a[0], i, -3, i * 3 + 1, -8 + i);
      outlined(t[2], -5, 0, -1, -4, 5, -4, 7, 1, 1, 6, -3, 4);
      line(t[4], -4, 0, -1, -3, 4, -3);
      p(a[0], -3, 0, 1, 2, 5, -1, 1, 4);
      rivet(1, -1);
      break;
    }
    case "barbarian": {
      for (let i = 0; i < 3; i++) {
        const u = i * 3;
        outlined(bone[1], u - 2, 1, u + 2, 1, u + 2, 6, u, 10 - i, u - 1, 5);
        line(bone[3], u - 1, 3, u, 8 - i);
      }
      outlined(
        "#5b302c",
        -6,
        1,
        -4,
        -4,
        -1,
        -3,
        0,
        -7,
        4,
        -4,
        6,
        -6,
        8,
        -2,
        11,
        -1,
        9,
        0,
        12,
        4,
        7,
        3,
        6,
        5,
        3,
        2,
        1,
        4,
        -2,
        1,
        -5,
        3,
      );
      for (let i = -1; i < 3; i++) {
        const u = i * 3;
        p("#bb6844", u - 1, -1, u, -4, u + 2, 2, u, 0);
        line(bone[1], u - 1, -1, u, -3, u + 1, 0);
      }
      line("#ffd39d", -3, -2, 0, -4, 2, -2);
      break;
    }
    case "demon": {
      // Broad segmented ram horn and a shorter outward-facing spur.
      outlined(bone[0], 1, 1, 7, 1, 12, -3, 10, 2, 5, 6, 2, 5);
      p(bone[2], 5, 2, 8, 1, 11, -2, 9, 2, 6, 4);
      outlined(
        bone[0],
        -4,
        1,
        -3,
        -4,
        3,
        -5,
        6,
        -8,
        6,
        -13,
        9,
        -8,
        8,
        -4,
        4,
        1,
        1,
        4,
      );
      p(bone[1], -3, 0, -2, -3.5, 4, -5, 6.5, -8, 6, -12, 8, -8, 7, -4, 2, 1);
      p(bone[2], -2, -1, -2, -3, 4, -5, 7, -8, 6, -5, 3, -3);
      line(bone[3], -2, -3, 4, -5, 6, -7);
      line(bone[0], 1, -4, 3, -1);
      line(bone[0], 4, -5, 6, -4);
      outlined(a[1], -5, 2, -3, -3, 0, 0, 4, 1, 2, 5);
      line(a[3], -4, 2, -3, -1, 0, 2, 2, 2);
      break;
    }
    case "necro": {
      for (let i = -1; i <= 1; i++) {
        const u = 2 + 3 * i,
          tip = u + i * 3,
          v = i ? -9 : -12;
        outlined(m[1], u - 2, 0, tip, v, u + 2, 0);
        line(m[4], u, -1, tip, v + 1);
      }
      outlined(
        bone[1],
        -4,
        -1,
        -3,
        -4,
        1,
        -6,
        5,
        -5,
        7,
        -2,
        6,
        2,
        4,
        3,
        3,
        6,
        -1,
        6,
        -2,
        3,
        -4,
        2,
      );
      p(
        bone[2],
        -3,
        -1,
        -2,
        -4,
        2,
        -5,
        5,
        -3,
        4,
        1,
        2,
        3,
        2,
        5,
        -1,
        5,
        -1,
        2,
        -3,
        1,
      );
      line(bone[3], -2, -3, 0, -4, 2, -4);
      for (const u of [-1.4, 3.5]) {
        disc(ink, u, 0, 1.65, 1.75);
        disc(a[2], u, 0, 0.75);
      }
      p(ink, 0, 3, 1, 1, 2, 3);
      for (const u of [0, 2]) line(bone[0], u, 4, u, 5.5);
      break;
    }
    case "celestial": {
      for (let i = 3; i >= 0; i--) {
        const u = i * 2,
          v = i * 3,
          end = 5 + u;
        outlined(
          "#789bc6",
          -4,
          3,
          -3 + u,
          -5 + v,
          end,
          -12 + v,
          end - 1,
          -6 + v,
          1 + u,
          v,
          -1,
          5,
        );
        p("#fffae5", -3, 3, -2 + u, -4 + v, end - 1, -10 + v, 2 + u, -3 + v);
        line("#e1faff", -2, 3, 2 + u, -3 + v, end - 1, -8 + v);
      }
      outlined(t[2], -4, 1, 0, 2, 5, 1, 1, 5, -4, 4);
      line(t[4], -3, 2, 0, 3, 4, 2);
      break;
    }
    case "pirate": {
      // A laid rope loops from the eye down the outer side of the anchor.
      const rope = [2, -6, 6, -5, 9, -1, 9, 3, 6, 6, 0, 7, -3, 5];
      draw.line(ink, 2.8 * size, ...points(rope));
      draw.line("#c77d3a", 1.7 * size, ...points(rope));
      for (const [u, v] of [
        [5, -5],
        [7, -3],
        [9, 0],
        [9, 2],
        [7, 5],
        [4, 6],
        [1, 7],
        [-2, 6],
      ])
        line("#ffdf86", u - 0.5, v - 0.6, u + 0.5, v + 0.6);
      outlined(
        t[2],
        0,
        -6,
        3,
        -6,
        3,
        -4,
        6,
        -4,
        6,
        -2,
        3,
        -2,
        3,
        3,
        6,
        1,
        5,
        0,
        8,
        -1,
        8,
        2,
        7,
        2,
        2,
        6,
        -4,
        2,
        -5,
        2,
        -5,
        -1,
        -2,
        0,
        -3,
        1,
        0,
        3,
        0,
        -2,
        -3,
        -2,
        -3,
        -4,
        0,
        -4,
      );
      line(t[4], -2, -3.5, 5, -3.5);
      line(t[4], 1, -5, 1, 4, -4, 1);
      line(t[3], 2, 4, 7, 1);
      disc(ink, 1.5, -7, 3.2);
      disc(t[3], 1.5, -7, 2.5);
      disc(ink, 1.5, -7, 1.3);
      break;
    }
    case "dragon": {
      // Shingled scales overlap from bottom to top, under the dorsal spine.
      outlined(m[1], -4, 1, 2, -8, 3, -4, 10, -9, 7, -1, 12, -2, 8, 4);
      line(a[3], -2, 1, 2, -6, 3, -3, 9, -8);
      for (let row = 1; row >= 0; row--) {
        for (let i = 2; i >= 0; i--) {
          const u = -2 + i * 4 + row * 1.7,
            v = -3 + row * 4 + (i === 1 ? -1 : 0);
          outlined(
            a[1],
            u - 2.5,
            v,
            u + 2.5,
            v,
            u + 2,
            v + 4,
            u,
            v + 6,
            u - 2,
            v + 4,
          );
          p(m[2], u - 2, v + 0.5, u + 2, v + 0.5, u, v + 5);
          line(a[3], u - 2, v + 1, u, v + 4, u + 1, v + 3);
        }
      }
      break;
    }
  }
}

export function embellishArmor(f: Forge, grade: number, draw: ArmorDraw) {
  const w = 10 + f.width,
    y = -8 - f.length;
  const heavy = ["plate", "chain", "splint", "ring"].includes(f.model);
  for (const side of [-1, 1]) {
    shoulderGuard(
      f.guard,
      draw,
      side * (w + (heavy ? 4 : 2)),
      y + 6,
      side,
      heavy ? 1 : 0.88,
    );
    if (!f.theme || f.theme === "classic") continue;
    const x = side * (w + (heavy ? 1 : -0.5));
    pauldron(f, grade, draw, x, y - 1.5, side, heavy ? 0.96 : 0.83);
    if (grade === 5) draw.gem(side * w * 0.65, y - 2, 1.2, 1.8, draw.jewel, 4);
  }
}
