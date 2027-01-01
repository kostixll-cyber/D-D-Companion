import { type Forge } from "./forge";

type Draw = {
  p: (color: string, ...points: number[]) => number;
  line: (color: string, stroke: number, ...points: number[]) => number;
  oval: (
    color: string,
    x: number,
    y: number,
    w: number,
    h?: number,
    n?: number,
  ) => void;
  gem: (
    x: number,
    y: number,
    w: number,
    h?: number,
    palette?: string[],
    n?: number,
  ) => void;
  m: string[];
  t: string[];
  a: string[];
  jewel: string[];
  ink: string;
};

export function embellish(f: Forge, grade: number, draw: Draw) {
  const { p, line, oval, gem, t, a, m, ink, jewel } = draw;
  const { model: id, width, length, theme = "classic" } = f;
  const sides = [-1, 1];
  const bone = ["#472633", "#8b5846", "#cf9c6c", "#ffe4ae", "#ffffdd"];
  const brass = ["#3c1f2c", "#914925", "#d59845", "#ffda79", "#fff4c0"];
  const pearl = ["#253058", "#506197", "#88b4d7", "#d6f7ff", "#ffffff"];
  const dark = ["#1d1428", "#41283b", "#74414b", "#b36251", "#ffad78"];

  // A fitting's local axes point outwards and up. Reflect both the relief
  // and its mounting on the two limbs, keeping speculars on the same side.
  function fitting(x: number, y: number, sx: number, sy: number, royal = true) {
    const scale = Math.abs(sx);
    const coords = (v: number[]) =>
      v.map((z, i) => (i % 2 ? y + sy * z : x + sx * z));
    const face = (c: string, ...v: number[]) => p(c, ...coords(v));
    const ridge = (c: string, d: number, ...v: number[]) =>
      line(c, d * scale, ...coords(v));
    const disc = (c: string, u: number, v: number, r: number, h = r) =>
      oval(c, x + u * sx, y + v * sy, r * scale, h * Math.abs(sy), 10);
    const stud = (u: number, v: number, r: number, c = t) =>
      gem(x + u * sx, y + v * sy, r * scale, r * Math.abs(sy), c, 6);
    const left = sx < 0;
    const edge = left ? 4 : 3;
    if (royal && grade === 4) {
      // A folded, fan-shaped counterguard, with a bright leading rib.
      for (let j = 0; j < 2; j++) {
        const d = 10 - j * 2.7,
          h = 2 - j * 4.2;
        face(
          t[0],
          -1,
          1,
          d * 0.68,
          h + 0.4,
          d,
          h + 2,
          d - 1.6,
          h - 2,
          3,
          -3.3,
          0,
          -1,
        );
        face(t[2], 0, 0, d * 0.7, h, d, h + 2, d - 2, h - 1, 3, -2.4);
        ridge(t[edge], 0.88, 0, 0, d * 0.69, h, d, h + 2);
      }
    } else if (royal && grade === 5) {
      // A backward-pointing, cleft spur locked under the mount.
      face(ink, -1, 1, 6, 0, 8, -2, 7, -4, 9, -9, 3, -5, 2, -2, -1, -1);
      face(t[2], 0, 0, 6, -0.5, 7, -2, 6, -4, 9, -9, 3.8, -4.7, 2.4, -1.7);
      face(jewel[1], 1, -0.2, 5, -1, 4.7, -3.6, 8.5, -8.5, 4, -4.2);
      ridge(jewel[3], 0.83, 0, 0, 5, -1.5, 5, -3.5, 8, -7.8);
    }

    switch (theme) {
      case "elf": {
        // Two swept leaves sharing a single midrib.
        face(a[0], -1, -1, 1, 6, 5, 11, 5, 6.4, 3.3, 2.8, 9, 5, 7, 1, 3, -0.6);
        face(a[2], -0.8, 0, 1.3, 6, 5, 11, 4.3, 6, 2, 2);
        face(a[3], 0, 0.2, 4.6, 10, 3.8, 5.9, 1.9, 1.8);
        face(a[2], 1, 0, 5, 2.9, 9, 5, 6.2, 1.2);
        ridge(brass[3], 0.68, -0.6, -0.6, 2.2, 3.2, 4.8, 10.6);
        ridge(a[edge], 0.58, 1.1, 0, 5.4, 2.2, 8.7, 4.7);
        break;
      }
      case "dwarf": {
        face(
          ink,
          -1,
          -1,
          0,
          5,
          2.4,
          5,
          2.4,
          6.5,
          7.8,
          6.5,
          7.8,
          0,
          5,
          -2,
          1,
          -2,
        );
        face(
          brass[1],
          0,
          -1,
          0,
          4.4,
          3,
          4.4,
          3,
          6,
          7.3,
          6,
          7.3,
          0.2,
          4.8,
          -1.4,
        );
        face(
          brass[2],
          0.3,
          0.2,
          0.3,
          4,
          3.3,
          4,
          3.3,
          6,
          6.2,
          6,
          6.2,
          1.1,
          5,
          0.2,
        );
        ridge(brass[edge], 1, 0, 4.4, 3, 4.4, 3, 6, 7.3, 6);
        ridge(ink, 0.94, 1.3, 0, 4.6, 0, 4.6, 3, 2.2, 3, 2.2, 1.6);
        break;
      }
      case "orc": {
        face(ink, -1, 1, 2.5, 6, 3, 3.7, 9, 7, 7, 0, 3, -2, -1, -1);
        face(m[2], 0, 1, 2.5, 6, 3, 3, 9, 7, 6, 0, 3, -1.5);
        face(m[3], 3, 3, 9, 7, 6, 2, 3, 0);
        ridge(m[edge], 0.9, 0, 1, 2, 5, 3, 3, 9, 7);
        ridge(a[2], 1.6, 1, 3, 4, -1);
        stud(5, 1.7, 1.08);
        break;
      }
      case "imperial": {
        face(
          brass[0],
          -1,
          -1,
          -1,
          4,
          1.5,
          3,
          3.4,
          9,
          5,
          4,
          9,
          6,
          7,
          0,
          4,
          -1.8,
        );
        face(brass[2], -0.6, -0.3, -1, 4, 1.8, 2, 3.4, 9, 5, 3, 9, 6, 6.3, 0);
        face(a[1], 0.5, 0, 3.6, 4.7, 5.3, 1, 3.8, 0);
        ridge(brass[edge], 0.78, 0, 0, 3.5, 1, 6, 0.5, 8.5, 5.4);
        ridge(brass[4], 0.78, 1.6, 2.1, 3.4, 8.7);
        stud(3.4, 2.1, 1.24, a);
        break;
      }
      case "barbarian": {
        // Hide straps cinch a pair of curved animal tusks.
        for (let i = 0; i < 2; i++) {
          const u = 3 * i,
            h = 9 - 3 * i;
          face(
            bone[0],
            u - 1,
            -1,
            u,
            5,
            u + 4,
            h,
            u + 3,
            h - 3,
            u + 3,
            1,
            u + 2,
            -1,
          );
          face(
            bone[2],
            u - 0.6,
            -0.2,
            u,
            5,
            u + 4,
            h,
            u + 2.6,
            h - 3,
            u + 2.5,
            1,
          );
          ridge(bone[edge], 0.95, u + 1, 1, u + 1, 4, u + 3.8, h - 0.3);
        }
        ridge(dark[0], 2.7, 0, 0, 5.5, 1);
        ridge(dark[3], 1, 0, 0.6, 5.5, 1.6);
        break;
      }
      case "demon": {
        face(
          dark[0],
          -1,
          -1,
          0,
          3,
          5,
          5,
          6,
          8,
          4,
          12,
          8.5,
          9,
          9,
          5,
          7,
          1,
          3,
          -1.5,
        );
        face(
          bone[1],
          0,
          1,
          5,
          4.3,
          6,
          8,
          4,
          12,
          8,
          8.8,
          8.3,
          5.1,
          6,
          1.6,
          2,
          -0.3,
        );
        face(bone[3], 0, 1, 5, 4.3, 6, 8, 4, 12, 7, 8.5, 7.3, 5, 5, 2.6);
        ridge(bone[edge], 0.86, 1, 1.7, 5.2, 4.7, 6, 8);
        ridge(dark[2], 0.75, 4.5, 4, 6.8, 2.8);
        ridge(dark[2], 0.75, 5.6, 6, 8.1, 5.6);
        face(dark[2], -1, -1, 0, 5, 2.8, 2, 5.4, 0, 1, -1.8);
        ridge(a[2], 0.95, 0, 4, 2, 1, 4.8, 0);
        break;
      }
      case "necro": {
        for (const [u, v] of [
          [1, 10],
          [6, 9],
          [10, 5],
        ]) {
          face(a[0], 0, -0.6, u, v, 5, 0);
          ridge(a[3], 0.83, 2, 0.5, u, v);
        }
        disc(ink, 2.9, 2, 3.9, 3.6);
        disc(bone[2], 2.9, 2, 3.42, 3.1);
        disc(bone[3], 2.35, 2.6, 2.82, 2.36);
        face(bone[3], 0.9, 1.8, 5, 1.8, 4.9, -1.9, 1.1, -1.9);
        for (const u of [1.35, 4.35]) {
          disc(ink, u, 1.9, 1.16, 1.23);
          disc(a[2], u, 1.7, 0.52);
        }
        face(ink, 2.8, 1, 3.5, -0.25, 2.2, -0.25);
        ridge(bone[1], 0.75, 2.8, -0.8, 2.8, -1.9);
        break;
      }
      case "celestial": {
        for (let j = 2; j >= 0; j--) {
          const u = 5 + j * 2.8,
            v = 12 - j * 4.8;
          face(
            pearl[0],
            -1,
            -1,
            0,
            3,
            u - 2,
            v - 1,
            u,
            v,
            u - 0.6,
            v - 3,
            3,
            -1,
          );
          face(
            pearl[2],
            0,
            0,
            0.4,
            3,
            u - 1.8,
            v - 1,
            u,
            v,
            u - 1.2,
            v - 2.8,
            3,
            -0.4,
          );
          ridge(pearl[edge], 1.05, 0, 1, u - 2.3, v - 1.9, u, v);
        }
        ridge(brass[3], 1.3, -0.5, -0.4, 2, 1.4, 3, 4);
        break;
      }
      case "pirate": {
        // Rolled hook with a barb and a three-turn rope binding.
        ridge(ink, 3.8, 0, 0, 5, 0.5, 7.5, 3.4, 7, 6, 5, 7.5, 3, 6);
        ridge(m[2], 2.5, 0, 0, 5, 0.5, 7.5, 3.4, 7, 6, 5, 7.5, 3, 6);
        ridge(m[edge], 0.9, 0, 0.6, 5, 1, 7, 3.4, 6.6, 5.7, 5, 7.1, 3, 6);
        face(m[3], 1.2, 7, 5, 6.6, 2.1, 3.7);
        for (let i = 0; i < 3; i++) {
          ridge(brass[0], 1.8, i - 0.8, 1.8, i + 0.7, -1.5);
          ridge(brass[3], 0.83, i - 0.8, 1.8, i + 0.7, -1.5);
        }
        break;
      }
      case "dragon": {
        for (let j = 2; j >= 0; j--) {
          const u = j * 2.8,
            v = 10 - j * 3.1;
          face(dark[0], u - 1, 0, u + 3, v, u + 4, 0);
          face(a[2], u, 1, u + 3, v, u + 3, 1);
          ridge(a[edge], 0.73, u, 1, u + 3, v);
          face(
            ink,
            u - 1,
            -0.7,
            u - 1,
            2.6,
            u + 1,
            4,
            u + 3,
            2.5,
            u + 2.4,
            -0.4,
            u + 1,
            -2,
          );
          face(
            a[1],
            u - 0.6,
            0,
            u - 0.6,
            2.2,
            u + 1,
            3.6,
            u + 2.5,
            2.3,
            u + 1,
            -1.2,
          );
          face(a[3], u - 0.6, 0, u - 0.6, 2.2, u + 1, 3.6, u + 1, 0.6);
        }
        break;
      }
      default:
        if (grade === 3) {
          face(t[0], -1, 0, 4, 6, 5, 0, 2, -1);
          face(t[2], 0, 0, 4, 6, 3.3, 1);
          ridge(t[edge], 0.8, 0, 0, 4, 6);
        } else if (royal && grade >= 4) {
          face(t[0], 0, -1, 0, 5, 6, 11, 5, 4, 3, -1);
          face(t[2], 0, 0, 0.3, 4.5, 6, 11, 4.4, 4);
          ridge(t[edge], 0.97, 0.4, 0.4, 0.4, 4.5, 6, 11);
        } else if (grade < 2 || !royal) return;
    }
    if (theme !== "pirate" && theme !== "necro")
      stud(0, 0, grade >= 3 ? 1.55 : 1.28, grade >= 3 ? jewel : t);
  }

  // Position the fittings on structural joints, never on a cutting edge.
  const scale = [0.72, 0.77, 0.82, 0.89, 1, 1.04][grade];
  function pair(x: number, y: number, d: number, royal = true) {
    for (const s of sides) fitting(s * x, y, s * d * scale, -d * scale, royal);
  }
  const small = id === "buckler";
  const w = (small ? 7 : id === "kite" ? 10 : 11) + width * 0.87;
  const h = (small ? 7 : id === "roundshield" ? 11 : 14) + length * 0.87;
  const y = 0;
  const square = id === "tower" || id === "heater";

  if (grade >= 3) {
    for (const s of sides) {
      const x = s * w;
      const flat = id === "tower";
      const outer = x * (flat ? 0.97 : id === "kite" ? 0.71 : 0.84);
      const bottom = x * (flat ? 0.82 : id === "kite" ? 0.28 : 0.45);
      const middle = x * (flat ? 0.78 : 0.59);
      const tip = grade === 5 ? y + h * 1.12 : y + h * 0.84;
      p(
        t[0],
        outer,
        y + h * 0.23,
        middle,
        y + h * 0.42,
        bottom * 0.67,
        y + h * 0.69,
        bottom,
        tip,
      );
      p(t[2], outer, y + h * 0.23, middle, y + h * 0.48, bottom, tip);
      line(
        grade === 5 ? jewel[2] : t[4],
        0.7,
        outer,
        y + h * 0.23,
        bottom,
        tip,
      );
      if (grade === 4) gem(middle, y + h * 0.51, 0.83, 1.22, jewel, 4);
    }
  }
  pair(
    w * (square ? 0.79 : 0.66),
    y - h * (square ? 0.89 : 0.71),
    small ? 0.59 : 0.84,
  );
}
