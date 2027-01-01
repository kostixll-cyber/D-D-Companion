import type { Smith } from "./emberSmith";
import { forgedForm } from "./emberForm";

// Profiles also control the mass distribution of the flexible weapons.
// Values do not depend on the material of the selected preset.
type Profile = {
  reach: number;
  span: number;
  hook: number[];
  point: number[];
  lash: number[];
};

// Half of each dart head, from the tip back to the socket. Hooks are
// centre-lines from heel to point. Lashes are control polygons for smoothing.
const profiles: Record<string, Profile> = {
  classic: {
    reach: 1,
    span: 1,
    hook: [0, 0, -3, -4, -3, -8, 0, -12, 6, -14, 12, -12, 16, -7, 16, 0],
    point: [0, -15, 5, -3, 3, 0, 0, 0],
    lash: [
      0, 0, -12, -10, -11, -22, 0, -26, 12, -22, 14, -11, 6, -4, -10, 1, -8, 12,
      7, 14, 15, 2,
    ],
  },
  elf: {
    reach: 1.18,
    span: 0.81,
    hook: [
      0, 0, -6, -6, -7, -13, -3, -19, 3, -21, 10, -19, 14, -14, 15, -7, 12, -3,
    ],
    point: [0, -18, 2, -9, 4, -6, 4, -3, 1, 1, 0, 2],
    lash: [
      0, 0, -9, -7, -10, -19, 0, -31, 9, -21, 7, -12, -9, -1, -10, 9, -3, 15, 4,
      9, 5, -2, 13, -10,
    ],
  },
  dwarf: {
    reach: 0.79,
    span: 1.13,
    hook: [0, 0, -3, -3, -3, -10, 0, -13, 14, -13, 18, -9, 18, 1],
    point: [0, -10, 6, -6, 6, -2, 4, -2, 4, 1, 0, 1],
    lash: [
      0, 0, -13, -5, -13, -19, 12, -19, 12, -6, -10, -4, -10, 9, 10, 9, 10, -3,
    ],
  },
  orc: {
    reach: 0.89,
    span: 1.06,
    hook: [0, 0, -6, -5, -5, -11, 8, -17, 15, -21, 15, -14, 12, -6],
    point: [0, -15, 5, -7, 3, -7, 6, -3, 8, 3, 2, -1, 0, 1],
    lash: [
      0, 0, -14, -16, 5, -23, 12, -13, -11, -6, -16, 5, -7, 14, 9, 11, 17, -6,
    ],
  },
  imperial: {
    reach: 1.04,
    span: 0.98,
    hook: [
      0, 0, -3, -7, -2, -13, 3, -16, 9, -16, 15, -13, 19, -7, 21, 3, 17, -1,
    ],
    point: [0, -15, 3, -8, 3, -4, 6, -9, 6, -4, 4, 0, 0, 2],
    lash: [
      0, 0, -13, -9, -10, -23, 0, -26, 8, -23, 10, -12, 3, -5, -8, -7, -7, -17,
      2, -19, 14, -11, 14, 6, 7, 12,
    ],
  },
  barbarian: {
    reach: 0.91,
    span: 1.1,
    hook: [0, 0, -10, -8, -8, -14, 0, -18, 10, -17, 18, -13, 24, -6],
    point: [0, -12, 3, -9, 6, -3, 5, 0, 1, 3, 0, 3],
    lash: [
      0, 0, -12, -11, -7, -26, 12, -16, 10, -7, -8, 6, 0, 14, 10, 10, 22, -2,
    ],
  },
  demon: {
    reach: 1.12,
    span: 1.12,
    hook: [
      0, 0, -5, -5, 0, -11, -3, -17, 5, -15, 9, -22, 12, -15, 18, -16, 16, -11,
      21, -6, 16, -7, 12, 1,
    ],
    point: [0, -19, 4, -7, 7, -12, 6, -6, 4, -4, 7, 1, 2, -1, 0, 2],
    lash: [
      0, 0, -14, -8, -14, -25, 0, -18, 11, -28, 12, -9, -14, 3, -6, 14, 12, 9,
      8, 0, 18, -8,
    ],
  },
  necro: {
    reach: 1.08,
    span: 0.92,
    hook: [0, 0, -5, -8, -4, -12, 0, -15, 11, -17, 19, -14, 25, -10, 29, -4],
    point: [0, -17, 2, -10, 4, -12, 3, -7, 5, -9, 4, -4, 6, -6, 2, 1, 0, 2],
    lash: [
      0, 0, -11, -10, -9, -21, 0, -27, 9, -23, 11, -15, 2, -11, -3, -18, 4, -17,
      6, -5, -7, 5, -6, 13, 7, 17, 14, 8,
    ],
  },
  celestial: {
    reach: 1.14,
    span: 0.93,
    hook: [
      0, 0, -6, -4, -7, -10, -4, -16, 2, -19, 10, -19, 16, -15, 18, -9, 16, -3,
      10, 1,
    ],
    point: [0, -18, 2, -8, 7, -6, 3, -5, 2, -1, 0, 2],
    lash: [
      0, 0, -12, -7, -14, -19, -5, -27, 8, -26, 14, -16, 11, -5, 0, -1, -7, -10,
      1, -19, 14, -12, 13, 7, 3, 11, -2, 6, 3, 3,
    ],
  },
  pirate: {
    reach: 0.84,
    span: 0.95,
    hook: [
      0, 0, -5, -8, -4, -13, 1, -17, 10, -17, 14, -12, 14, -6, 10, -2, 5, -2, 7,
      -7,
    ],
    point: [0, -16, 2, -9, 7, -1, 7, 4, 2, -2, 0, 0],
    lash: [
      0, 0, -14, -7, -16, -18, -6, -21, 3, -10, -11, 5, -5, 14, 6, 12, 7, -5,
      14, -18, 19, -8, 13, -2,
    ],
  },
  dragon: {
    reach: 1.03,
    span: 1.16,
    hook: [
      0, 0, -6, -10, -4, -16, 6, -20, 13, -17, 21, -16, 16, -11, 22, -9, 15, -5,
      14, 1,
    ],
    point: [0, -18, 3, -10, 8, -7, 4, -7, 8, -2, 5, -3, 6, 3, 1, -1, 0, 1],
    lash: [
      0, 0, -14, -8, -11, -22, -1, -25, 9, -22, 10, -11, 0, -6, -11, -8, -13, 6,
      -2, 14, 11, 10, 10, -6, 16, -14,
    ],
  },
};

export function emberRelics(d: Smith) {
  const {
    f,
    grade,
    p,
    line,
    rect,
    oval,
    gem,
    band,
    handle,
    mark,
    tint,
    m,
    t,
    a,
    jewel,
    ink,
    sides,
  } = d;
  const {
    model,
    theme = "classic",
    curve: q,
    length,
    width,
    guard: g,
    grip,
    pommel,
  } = f;
  const { reach, span, hook, point, lash } =
    profiles[theme] ?? profiles.classic;
  const n = Math.max(1, f.runes ?? 0);
  const gleam = grade === 5 ? jewel[3] : m[4];
  const enamel = tint(m[1], a[2], 0.47);
  const shaftWidth = 1.22 + width * 0.19;
  // A shaped edge with a lit ridge. Use the same planes for a broad
  // shoulder of the head, a proud tooth or a small clasp.
  function fin(x: number, y: number, dx: number, dy: number, w: number, c = m) {
    const len = Math.hypot(dx, dy) || 1;
    const px = (dy * w) / len,
      py = (-dx * w) / len;
    p(
      c[0],
      x + px,
      y + py,
      x + dx,
      y + dy,
      x - px,
      y - py,
      x - 0.25 * dx,
      y - 0.25 * dy,
    );
    p(c[2], x + px, y + py, x + dx, y + dy, x - px * 0.54, y - py * 0.54, x, y);
    p(c[3], x + px, y + py, x + dx, y + dy, x, y);
    line(
      c[4],
      0.52,
      x + px,
      y + py,
      x + dx * 0.75 + px * 0.25,
      y + dy * 0.75 + py * 0.25,
    );
  }
  // Silhouettes of different schools are built around an open socket.
  // Local origin is the centre of the stone, the pedestal sits at +8.
  function crest(x: number, y: number, rx: number, ry: number) {
    for (const s of sides) {
      const kx = (s * rx) / 10,
        ky = ry / 10;
      function map(z: number, i: number) {
        return i % 2 ? y + z * ky : x + z * kx;
      }
      const face = (c: string, ...v: number[]) => p(c, ...v.map(map));
      const edge = (c: string, w: number, ...v: number[]) =>
        line(c, w, ...v.map(map));
      const lit = s < 0 ? m[3] : m[2];
      switch (theme) {
        case "elf":
          face(m[1], 0, 9, 4, 4, 7, 0, 10, -10, 11, -3, 9, 3, 6, 7);
          face(lit, 0, 9, 7, 0, 10, -10, 9, 1, 5, 6);
          face(enamel, 2, 7, 3, 0, 6, -6, 6, 0);
          edge(m[4], 0.62, 0, 9, 6, 3, 10, -9);
          break;
        case "dwarf":
          face(m[1], 0, 9, 0, 4, 6, 4, 6, -6, 12, -6, 12, 3, 7, 8);
          face(lit, 6, 4, 6, -6, 10, -6, 10, 2, 6, 6);
          face(m[3], 0, 9, 0, 6, 6, 6, 10, 2, 7, 8);
          edge(m[4], 0.84, 6, -6, 11, -6);
          edge(m[0], 0.85, 7, -3, 11, -3);
          if (s < 0) {
            face(m[2], -4, 2, -4, -10, 4, -10, 4, 2);
            edge(m[4], 0.8, -4, 2, -4, -10, 4, -10);
          }
          break;
        case "orc": {
          const h = s < 0 ? -13 : -5;
          face(m[1], 0, 10, 6, -3, 11, h, 10, 0, 14, -2, 11, 5, 6, 4, 7, 8);
          face(lit, 0, 10, 5, 1, 11, h, 8, 2);
          edge(m[4], 0.67, 1, 9, 8, 2, 11, h);
          edge(a[2], 1.7, 4, -1, 10, 3);
          break;
        }
        case "imperial":
          face(m[0], 0, 8, 2, -3, 15, -7, 12, 0, 6, 7);
          for (let j = 0; j < 3; j++) {
            const l = 15 - j * 2.7;
            face(
              j % 2 ? m[2] : lit,
              2,
              j * 2.9 - 2,
              l,
              -7 + j * 4,
              l - 1.6,
              -3.6 + j * 4,
              2,
              j * 2.9 + 0.3,
            );
            edge(m[4], 0.48, 3, j * 2.9 - 2, l, -7 + j * 4);
          }
          face(a[1], 0, 5, 4, 5, 7, 11, 2, 9);
          break;
        case "barbarian":
          face(m[1], 0, 9, 7, 1, 12, -3, 13, -10, 16, -5, 15, 1, 10, 7, 5, 9);
          face(lit, 1, 8, 12, -3, 13, -10, 14, -2, 10, 4);
          edge(m[4], 0.72, 2, 8, 12, -3, 13, -9);
          edge(a[1], 2, 5, 2, 9, 8);
          edge(a[3], 0.53, 6, 1, 10, 7);
          break;
        case "demon":
          face(
            m[1],
            0,
            9,
            7,
            1,
            5,
            -4,
            10,
            -14,
            10,
            -5,
            13,
            -1,
            8,
            3,
            14,
            4,
            7,
            9,
            5,
            13,
          );
          face(lit, 0, 9, 7, 1, 5, -4, 10, -14, 8, -4, 11, -1, 7, 4);
          edge(a[3], 0.84, 1, 9, 11, -1, 8, -4, 10, -13);
          face(enamel, 0, 7, 0, -11, 4, -3);
          break;
        case "necro":
          for (let i = 0; i < 3; i++) {
            const v = 2 + i * 3;
            edge(m[0], 2.65, 0, v, 5, v - 1, 10 - i, v - 5);
            edge(lit, 1.3, 0, v, 5, v - 1, 10 - i, v - 5);
          }
          face(m[2], 0, -3, 6, -2, 8, -9, 5, -13, 0, -14);
          edge(m[4], 0.78, 0, -14, 5, -13, 8, -9);
          face(ink, 1, -7, 6, -10, 5, -6, 2, -5);
          face(a[2], 1, -7, 4, -8, 2, -6);
          break;
        case "celestial":
          edge(m[1], 2.4, 0, 10, 6, 7, 9, 0, 6, -7, 0, -10);
          edge(lit, 1.23, 0, 10, 6, 7, 9, 0, 6, -7, 0, -10);
          face(lit, 0, -16, 2, -3, 14, 0, 3, 2, 0, 9);
          face(m[1], 0, 0, 14, 0, 3, 2, 0, 9);
          edge(m[4], 0.65, 0, -15, 0, 0, 14, 0);
          break;
        case "pirate":
          face(m[1], 0, 10, 0, 5, 8, 2, 6, 0, 12, -4, 13, 4, 10, 3, 6, 8);
          face(lit, 0, 9, 0, 6, 10, 2, 12, -4, 10, 3, 6, 7);
          edge(m[4], 0.65, 0, 6, 10, 2, 12, -4);
          edge(m[2], 1.8, 0, -4, 8, -4);
          if (s < 0) {
            oval(m[2], x, y - 8 * ky, rx * 0.47, ry * 0.51);
            oval(ink, x, y - 8 * ky, rx * 0.25, ry * 0.27);
          }
          break;
        case "dragon":
          face(
            enamel,
            0,
            9,
            3,
            -5,
            14,
            -12,
            11,
            -5,
            16,
            0,
            10,
            0,
            12,
            5,
            6,
            5,
            7,
            10,
          );
          face(lit, 1, 7, 3, -5, 14, -12, 6, -3);
          edge(m[4], 0.58, 1, 7, 3, -5, 14, -12);
          edge(m[2], 1.1, 1, 7, 7, -2, 15, 0);
          edge(m[3], 0.68, 1, 7, 7, 3, 11, 5);
          break;
        default:
          face(m[1], 0, 9, 0, 5, 5, 2, 5, -3, 0, -9, 0, -12, 8, -4, 8, 3);
          edge(lit, 1.6, 0, 8, 7, 3, 7, -3, 0, -11);
          edge(m[4], 0.57, 0, 7, 6, 2, 6, -3);
      }
    }
  }

  function crown(x: number, y: number, r: number) {
    if (grade === 4) {
      for (const s of sides)
        fin(
          x + s * 0.36 * r,
          y - r * 0.61,
          s * r * 0.47,
          -r * 0.88,
          r * 0.18,
          t,
        );
    } else if (grade === 5) {
      for (const s of sides) {
        const u = x + s * (r * 0.94 + 2),
          v = y - r - 3;
        fin(u, v, s * 1.6, -3.5, 1.21, jewel);
        oval(jewel[3], u - s * 1.3, v + 2.6, 0.69, 0.8, 4);
      }
    }
  }

  // A collar spreads wider than the haft. The lugs and socket grow
  // together as the master increases the fitting size.
  function collar(y: number, w = shaftWidth) {
    const r = w + 0.78 + 0.47 * g;
    if (g > 1)
      for (const s of sides)
        fin(
          s * r * 0.71,
          y,
          s * (0.42 + 0.75 * g),
          g % 2 ? 2 + g * 0.6 : -g,
          1.39,
          t,
        );
    band(y, r, 1.45 + g * 0.44);
    if (grade > 0) band(y + 2.25 + g * 0.19, w + 0.4, 1, a);
  }
  function haft(y: number, bottom = 6, w = shaftWidth) {
    handle(y, 6, w, bottom, m);
    const h = -y - 6;
    if (h > 4) {
      p(
        m[1],
        -w,
        y + 1,
        w * 0.32,
        y + h * 0.43,
        w * 0.2,
        y + h * 0.68,
        -w,
        y + h * 0.41,
      );
      line(m[3], 0.53, -w * 0.82, y + 1, -w * 0.82, -6);
      if (grade >= 2) line(a[2], 0.54, w * 0.47, y + 1, w * 0.47, -6);
    }
    const l = Math.max(2, h - 3);
    d.runeSite = (_, u) => [0, y + 2 + l * u, Math.min(1.13, (l * 0.41) / n)];
  }
  if (model === "staff" || model === "wand") {
    const wand = model === "wand";
    const r = (4.8 + 0.71 * width) * span * (wand ? 0.83 : 1.16);
    const h = (wand ? 5.8 : 8.1) + q * 0.88;
    const y =
      -(wand ? 20 : 33) -
      length * (wand ? 2.36 : 3.1) -
      (reach - 1) * (wand ? 16 : 21);
    const v = y + h * 0.81;
    const weight = theme === "dwarf" ? 1.42 : theme === "elf" ? 0.75 : 1;
    haft(v - 2, wand ? 6 : 25, shaftWidth * (wand ? 0.83 : 1) * weight);
    if (!wand) {
      // A ferrule and tapered shoe, with room for the master's pommel.
      band(20, shaftWidth + 0.35, 1.28, m);
      p(m[1], -shaftWidth, 21, shaftWidth, 21, 1, 25, -1, 25);
      line(m[3], 0.66, -shaftWidth, 21, -1, 24);
      if (grade > 1) band(13, shaftWidth + 0.23, 0.92, a);
    } else if (!["pirate", "dwarf", "orc", "necro"].includes(theme)) {
      // The short focus ends in a long, exposed conducting needle.
      fin(0, y, -q * 0.4, -h * 1.92, 1.98, m);
    }
    // The longer section below the ferrule remains visible even in a
    // small icon. Give the shaft itself the construction of its school.
    const scale = wand ? 0.78 : 1;
    if (theme === "pirate") {
      const u = -r * 1.36;
      line(m[1], 2.42, 0, v, u, v + 5, u, v + 13, u + 3, v + 16, u + 7, v + 13);
      line(m[3], 0.95, 0, v, u, v + 5, u, v + 13, u + 3, v + 16, u + 7, v + 13);
      fin(u + 7, v + 13, -0.55, -4, 1.66);
    } else if (theme === "orc") {
      for (let i = 0; i < 3; i++)
        fin(-1, v + 4 + 4 * i, (-10 + i * 2) * scale, 2, 2);
      band(v + 5, 3.8, 2, a);
    } else if (theme === "demon") {
      for (const s of sides) fin(s * 2, v, s * 11 * scale, 11 * scale, 2.1);
    } else if (theme === "necro") {
      for (const s of sides)
        for (let i = 0; i < 3; i++) {
          const k = s * (9 - i * 1.7) * scale,
            z = v + 4 + 4 * i;
          line(m[1], 2.56, 0, z, k * 0.72, z + 1, k, z + 4);
          line(m[3], 1.22, 0, z, k * 0.72, z + 1, k, z + 4);
        }
    } else if (theme === "celestial") {
      for (const s of sides) fin(s * r * 0.76, y, s * 8, -1, 1.94);
      fin(0, y, -0.6, -h * 2.84, 1.61);
    } else if (theme === "imperial") {
      const x = r * 1.31,
        z = y + (wand ? 17 : 24);
      p(a[1], x - 2, y, x + 2, y - 2, x + 2, z, x, z - 3, x - 2, z + 2);
      line(a[3], 0.8, x - 1, y, x - 1, z - 2);
      line(t[3], 1, x - 2, z - 6, x + 2, z - 6);
    } else if (theme === "elf") {
      fin(-1, v + 8, -10 * scale, -14 * scale, 2.17);
      fin(1, v + 12, 7 * scale, -10 * scale, 1.62);
    }
    crown(0, y, Math.max(h, r));
    crest(0, y, r, h);
    collar(v, shaftWidth * 0.96);
    if (f.shape) {
      const spine = forgedForm(d, 0, y + 1, h * 2.35 + 6, r * 0.67, q * 0.64);
      mark(...spine(0.48), 1.1);
      return;
    }
    const optic = wand
      ? 4
      : theme === "dwarf"
        ? 8
        : theme === "celestial"
          ? 14
          : 6;
    gem(0, y, r * 0.54, h * (wand ? 0.82 : 0.61), a, optic);
    mark(0, y, Math.min(r * 0.32, 1.79));
    return;
  }

  if (model === "orb") {
    const w = 7.1 + width * 0.93,
      h = 7.1 + length * 0.86;
    const y = 1 - h,
      b = 2.2 + pommel * 0.52;
    const glass = grade ? a : a.map((v, i) => tint(v, m[i], 0.27));
    const facets = 24 - 4 * q;
    const halo = w * (1.15 + 0.04 * g),
      high =
        h *
        (theme === "pirate"
          ? 1.82
          : theme === "necro"
            ? 1.61
            : 1.1 + (reach - 1) * 0.84);
    crown(0, y, Math.max(halo, high));
    crest(0, y, halo, high);
    oval(ink, 0, y, w + 0.54, h + 0.54, facets);
    oval(m[2], 0, y, w, h, facets);
    oval(glass[0], 0, y, w * 0.92, h * 0.92, facets);
    oval(glass[1], -0.07 * w, y - 0.08 * h, w * 0.81, h * 0.79, facets);
    oval(glass[2], -0.11 * w, y - 0.2 * h, w * 0.72, h * 0.63, facets);
    // Reflection broken by a dark horizon and a bright floating core.
    p(
      glass[1],
      -0.85 * w,
      y,
      -w * 0.37,
      y - h * 0.28,
      0,
      y - 0.12 * h,
      w * 0.36,
      y - h * 0.47,
      w * 0.68,
      y,
      w * 0.29,
      y + h * 0.38,
      -w * 0.43,
      y + h * 0.38,
    );
    oval(glass[3], -w * 0.31, y - 0.46 * h, w * 0.37, h * 0.19, 10);
    oval(glass[4], -w * 0.39, y - 0.5 * h, w * 0.18, h * 0.1, 8);
    oval(glass[4], -0.63 * w, y - 0.29 * h, 0.66, 0.68, 4);
    oval(glass[2], w * 0.26, y + 0.41 * h, w * 0.27, h * 0.09);
    oval(glass[4], 0.37 * w, y - 0.33 * h, 0.84, 1.26, 4);
    mark(0, y + 0.09 * h, Math.min(w, h) * 0.3);
    for (const s of sides) {
      const x = s * w;
      p(
        m[1],
        0,
        1,
        x * 0.71,
        y + h * 0.54,
        x * (1.02 + 0.055 * g),
        y + h * (0.38 - 0.12 * g),
        x * 0.88,
        y + h * 0.69,
        s * b,
        3,
      );
      line(
        m[3],
        1.28,
        0,
        1,
        x * 0.76,
        y + h * 0.57,
        x * (1.02 + 0.055 * g),
        y + h * (0.38 - 0.12 * g),
      );
      line(m[4], 0.56, x * 0.45, y + h * 0.79, x * 0.76, y + h * 0.57);
    }
    band(2, b, 2.4, m);
    band(4, b + 1.6, 1.24 + grip * 0.3, t);
    gem(0, 0.37, 2.1 + pommel * 0.23, 2.16, a, 4 + grip);
    if (f.shape) forgedForm(d, 0, y + 0.42 * h, h * 1.23, w * 0.23);
    d.runeSite = (_, u) => {
      const theta = (u - 0.5) * Math.PI * 1.07;
      return [
        0.72 * w * Math.sin(theta),
        y - 0.71 * h * Math.cos(theta),
        Math.min(w, h) * 0.112,
      ];
    };
    return;
  }

  if (model === "grimoire") {
    const w = (6.8 + width * 1.03) * span,
      h = (8.9 + length * 1.1) * reach;
    const y = 3 - h,
      top = y - h,
      r = Math.min(w * 0.49, h * 0.46);
    const fold = 1.5 + grip * 0.31;
    const clasp = w * (0.94 - g * 0.071);
    // Board, block of leaves, visible endpapers and a split silk bookmark.
    rect(m[0], -w, top + 1, w * 2 + 2.1, h * 2 + 1.6);
    rect("#93624a", -w, top + 1, w * 2 + 1.42, h * 2 + 0.72);
    rect("#efd6aa", -w, top + 1, w * 2 + 1.12, h * 2 + 0.18);
    for (const i of [0, 0.82]) {
      line("#b58963", 0.36, -w * 0.86, 3.54 + i, w + 1, 3.54 + i);
      line("#be9a73", 0.4, w + 0.26 + i, top + 1, w + 0.26 + i, 2);
    }
    for (let i = 0; i < 1 + Math.floor(pommel / 3); i++) {
      const x = 1 + i * 3.1,
        end = 9 + pommel * 0.72 - i * 3;
      p(
        a[1 + i],
        x - 1.39,
        3,
        x + 1.39,
        3,
        x + 1.39,
        end,
        x,
        end - 2,
        x - 1.39,
        end + 0.34,
      );
      line(a[3], 0.57, x - 1, 4, x - 1, end - 1);
    }
    crown(0, top + r * 0.6, w * 0.79);
    if (theme !== "classic") crest(0, top + 1, w * 0.96, h * 0.49);
    const cut = q * 0.73;
    const cover = (c: string, k: number) => {
      const l = -w + k,
        b = 3 - k,
        u = top + k,
        v = w - k;
      p(c, l, u, v - cut, u, v, u + cut, v, b - cut, v - cut, b, l, b);
    };
    cover(m[3], 0);
    cover(m[0], 0.72);
    cover(a[1], 1.41);
    cover(enamel, 2.27);
    rect(a[0], -w - fold * 0.5, top, fold + 1, h * 2);
    rect(m[2], -w - fold * 0.42, top + 0.51, fold, h * 2 - 1.1);
    line(m[3], 0.62, -w, top + 1, -w, 2);
    for (const s of sides) {
      const v = y + s * h;
      for (const h1 of [0.31 + grip * 0.066, 0.81]) {
        const v1 = y + s * h * h1;
        rect(m[0], -w - fold * 0.54, v1, fold + 1.34, 1.95);
        rect(t[3], -w - fold * 0.54, v1, fold + 1.34, 0.88);
      }
      p(
        m[2],
        w * 0.35,
        v - s * 0.7,
        w - cut,
        v - s * 0.7,
        w - 0.74,
        v - s * cut,
        w - 0.74,
        y + s * h * 0.52,
      );
      line(
        m[4],
        0.72,
        w * 0.35,
        v - s * 0.7,
        w - cut,
        v - s * 0.7,
        w - 0.74,
        v - s * cut,
      );
      if (grade >= 2) oval(m[4], w * 0.73, v - s * h * 0.22, 0.59);
    }
    const tall = 1.34 + g * 0.43;
    rect(ink, clasp - 1.37, y - tall, w - clasp + 4, 2 * tall);
    rect(m[2], clasp - 1.18, y - tall + 0.4, w - clasp + 3.46, 1.43 * tall);
    line(m[4], 0.64, clasp - 1, y - tall + 0.42, w + 2, y - tall + 0.42);
    gem(clasp, y, 1.35 + 0.1 * g, tall * 0.93, t, 4 + g);
    // The hinges, cords and clasps follow the binding rather than the
    // ribbon. Leave a strip of uninterrupted leather for the inscription.
    const spine = -w - fold * 0.55;
    if (theme === "pirate" || theme === "necro" || theme === "barbarian") {
      const drop = theme === "pirate" ? h * 1.65 : h * 1.05;
      const x = spine - 2.7;
      line(a[0], 1.62, spine + 1, top + 3, x, y - 1, x, y - 1 + drop);
      line(a[3], 0.53, spine + 1, top + 3, x, y - 1, x, y - 1 + drop);
      for (let j = 1; j <= 3; j++)
        oval(m[3], x, y - 1 + drop * j * 0.24, 1.08, 1.23, 6);
      if (theme === "pirate") {
        oval(t[3], x, y + drop, 2.4, 2.7);
        oval(ink, x, y + drop, 1.29, 1.44);
      } else fin(x, y + drop, -1, 4, 1.82);
    }
    for (const s of sides) {
      const v = y + s * h * 0.52;
      switch (theme) {
        case "elf":
          fin(spine, v, -2.21, -h * 0.67, 1.48);
          line(m[3], 0.67, -w * 0.44, v, 0, y + s * h * 0.24, w * 0.47, v);
          break;
        case "dwarf":
          rect(m[1], spine - 1.42, v - 1.62, w * 0.61, 3.24);
          rect(m[3], spine - 1.42, v - 1.62, w * 0.61, 1.25);
          gem(spine, v, 1.15, 1.21, t, 4);
          break;
        case "orc":
          fin(spine, v, -4.5, -3, 1.89);
          line(
            m[1],
            2.65,
            -w * 0.79,
            v * 0.8 + y * 0.2,
            w * 0.68,
            y - s * h * 0.29,
          );
          line(
            m[3],
            0.67,
            -w * 0.79,
            v * 0.8 + y * 0.2,
            w * 0.68,
            y - s * h * 0.29,
          );
          break;
        case "imperial":
          p(
            a[2],
            s * w * 0.49,
            3,
            s * w * 0.86,
            3,
            s * w * 0.86,
            8,
            s * w * 0.67,
            6,
            s * w * 0.49,
            10,
          );
          fin(0, y, s * w * 0.75, -h * 0.38, 1.9);
          break;
        case "barbarian":
          fin(w - 1, v, 3, 4 * s, 1.73);
          break;
        case "demon":
          fin(spine, v, -3, 5 * s, 1.87);
          fin(spine, y, -6, 4 * s, 1.61);
          break;
        case "celestial":
          fin(0, y, s * w * 0.81, 0, 1.26);
          fin(0, y, 0, s * h * 0.59, 1.21);
          break;
        case "dragon":
          fin(spine, v, -4, -3, 1.61);
          fin(spine, y + s * h * 0.23, -4, -3, 1.61);
          fin(-w * 0.26, y, -w * 0.45, s * h * 0.42, 1.5);
      }
    }
    const teeth = pommel % 2 ? 4 : 8;
    oval(ink, 0, y, r + 0.6, r * 1.31, teeth);
    oval(m[3], 0, y, r, r * 1.24, teeth);
    oval(m[0], 0, y, r * 0.81, r, teeth);
    gem(0, y, r * 0.55, r * 0.78, a, 4 + pommel);
    if (f.shape) forgedForm(d, 0, y + 0.36 * h, h * 1.14, w * 0.23);
    mark(0, y + h * 0.67, Math.min(1.98, h * 0.17));
    d.runeSite = (_, u) => [
      (u - 0.5) * w * 1.12,
      y - h * 0.68,
      Math.min(1.13, (w * 0.45) / n),
    ];
    return;
  }

  if (model === "sickle") {
    const y = -13.6 - length * 1.52;
    const edge: number[] = [],
      ridge: number[] = [],
      belly: number[] = [];
    const xy = hook.map((v, i) =>
      i % 2
        ? y + v * (0.8 + length * 0.065)
        : v * (0.8 + length * 0.073) + q * (i / (hook.length - 2)) ** 2,
    );
    haft(y + 1);
    // Construct three surfaces along the arc. Sharpen the inside edge and
    // leave the steel heavy at the heel, where the blade takes a load.
    let apex = 0;
    for (let i = 0; i < xy.length; i += 2) {
      const x = xy[i],
        v = xy[i + 1],
        l = Math.max(0, i - 2),
        r = Math.min(xy.length - 2, i + 2);
      const dx = xy[r] - xy[l],
        dy = xy[r + 1] - xy[l + 1];
      const u = i / (xy.length - 2);
      const thickness =
        ((1.74 + 0.48 * width) *
          (1 + 0.23 * Math.sin(u * Math.PI)) *
          Math.min(1, (1 - u) * 2.76)) /
        Math.hypot(dx, dy);
      edge.push(x + dy * thickness, v - dx * thickness);
      ridge.push(x + dy * thickness * 0.19, v - dx * thickness * 0.19);
      belly.push(x - dy * thickness, v + dx * thickness);
      if (edge[i + 1] < edge[apex + 1]) apex = i;
    }
    function backwards(points: number[]) {
      const result: number[] = [];
      for (let i = points.length - 2; i >= 0; i -= 2)
        result.push(points[i], points[i + 1]);
      return result;
    }
    crown(edge[apex], edge[apex + 1] + 4, 4.6);
    if (theme === "orc" || theme === "dragon" || theme === "necro") {
      for (let i = 2; i < edge.length - 4; i += 2)
        fin(edge[i], edge[i + 1], -1, -3.6, 1.31);
    }
    p(m[1], ...edge, ...backwards(belly));
    p(m[2], ...ridge, ...backwards(belly));
    line(m[3], 1.45, ...belly);
    line(gleam, 0.58, ...belly.slice(2));
    line(m[3], 0.65, ...edge.slice(0, -2));
    line(enamel, 0.78, ...ridge.slice(0, -4));
    const i = Math.max(2, apex);
    line(m[4], 0.9, edge[i], edge[i + 1], ridge[i], ridge[i + 1]);
    collar(y + 2.3);
    gem(0, y, 2.4, 2.56, a, 6);
    mark(ridge[2], ridge[3], 1.54);
    if (f.shape) forgedForm(d, 0, y, 14 + length, 3.35, -q * 0.4);
    return;
  }
  if (model === "dart") {
    const y = -12.3 - length * 1.8 - (reach - 1) * 18;
    const w = 0.54 + width * 0.116;
    const h = 0.71 + length * 0.08;
    haft(y + 1, 6, shaftWidth * 0.83);
    // Offset the socket of the head, keeping both planes on the same axis.
    const tip = q * 0.96;
    crown(tip, y + point[1] * h + 3, 4);
    for (const s of sides) {
      const half = point.map((v, i) =>
        i % 2 ? y + v * h : s * v * w + tip * (point[i + 1] / point[1]) ** 2,
      );
      p(s < 0 ? m[3] : m[1], ...half);
      line(s < 0 ? gleam : m[3], 0.72, ...half);
      line(m[2], 0.54, tip, y + point[1] * h, 0, y);
      const l =
          (2.6 + width * 0.79) *
          span *
          (theme === "imperial" ? 1.53 : theme === "elf" ? 0.72 : 1),
        end =
          9 +
          reach * 6 +
          (theme === "imperial" ? 3 : theme === "necro" ? 5 : 0);
      if (theme === "imperial") fin(s * l * 0.69, 10, s * 4, 2, 1.72, a);
      p(a[1], 0, 1, s * l, 7, s * (l + 0.6), end, s * 0.8, end - 3);
      p(a[2], 0, 2, s * l, 7, s * l, 10, 0, 6);
      for (const v of [4, 7, 10]) line(a[3], 0.61, s, v, s * l, v + 3.4);
    }
    collar(y + 1.5, shaftWidth * 0.81);
    gem(0, y, 1.5 + 0.11 * width, 1.86, a, 4);
    if (f.shape) forgedForm(d, 0, y, 17 + length, 3.81 * w, tip);
    mark(tip * 0.26, y + point[1] * h * 0.38, 1.09);
    return;
  }

  if (model === "flail") {
    const y = -12 - length * 1.77;
    const r = (5.4 + 0.69 * width) * span;
    const x = 16.5 + q * 2.72 + (theme === "necro" ? 4 : 0),
      cy =
        y - (10 + length * 2) * reach + q * 3.23 + (theme === "necro" ? 6 : 0);
    haft(y);
    collar(y + 1.9);
    // Space links by distance along the arc, even where it bends sharply.
    const chain: number[] = [];
    let px = 0,
      py = y;
    for (let i = 0; i <= 64; i++) {
      const u = i / 64,
        cx = x * u * u,
        v = y + (cy - y) * u - (9 + q * 2.21) * Math.sin(u * Math.PI);
      if (!i || i === 64 || Math.hypot(cx - px, v - py) > 3.15) {
        chain.push(cx, v);
        px = cx;
        py = v;
      }
    }
    line(t[1], 1.53, ...chain);
    line(t[3], 0.53, ...chain);
    for (let i = 0; i < chain.length / 2; i++) {
      const cx = chain[i * 2],
        v = chain[i * 2 + 1];
      const broad = i % 2 === 0;
      const rw = broad ? 1.95 : 1.04,
        rh = broad ? 2.36 : 2.55;
      oval(ink, cx, v, rw + 0.36, rh + 0.36, 8);
      oval(t[2], cx, v, rw, rh, 8);
      if (broad) oval(ink, cx, v, rw * 0.46, rh * 0.52, 8);
      line(t[4], 0.64, cx - rw * 0.62, v - rh * 0.65, cx, v - rh * 0.86);
    }
    const facets =
      theme === "dwarf" ? 4 : theme === "elf" ? 6 : theme === "orc" ? 5 : 12;
    const spikes =
      theme === "classic"
        ? 8
        : theme === "barbarian"
          ? 5
          : theme === "demon"
            ? 7
            : theme === "dragon"
              ? 6
              : 0;
    crown(x, cy, r * 1.17);
    if (spikes) {
      for (let i = 0; i < spikes; i++) {
        const angle = (i * Math.PI * 2) / spikes,
          nx = Math.cos(angle),
          ny = Math.sin(angle);
        const l = r * (i % 2 ? 0.61 : 0.91);
        fin(x + nx * r * 0.85, cy + ny * r * 0.85, nx * l, ny * l, r * 0.27);
      }
    }
    if (theme !== "classic") crest(x, cy, r * 1.18, r * 1.2);
    if (theme === "elf" || theme === "imperial" || theme === "necro")
      fin(x, cy + r * 0.75, 0, r * (theme === "elf" ? 1.43 : 0.96), r * 0.44);
    const h = r * (theme === "elf" ? 1.34 : theme === "imperial" ? 0.81 : 1);
    oval(m[0], x, cy, r, h, facets);
    oval(m[2], x - r * 0.08, cy - h * 0.12, r * 0.88, h * 0.84, facets);
    oval(m[3], x - r * 0.25, cy - h * 0.29, r * 0.58, h * 0.52, facets);
    oval(m[4], x - r * 0.4, cy - h * 0.47, r * 0.21, h * 0.14, facets);
    p(
      m[1],
      x - r,
      cy,
      x,
      cy + h * 0.21,
      x + r,
      cy,
      x + r * 0.62,
      cy + h * 0.61,
      x,
      cy + h * 0.89,
      x - r * 0.72,
      cy + h * 0.55,
    );
    line(enamel, 1.11, x - r * 0.88, cy, x, cy + h * 0.26, x + r * 0.86, cy);
    gem(x, cy, r * 0.42, h * 0.46, a, facets);
    mark(x, cy, r * 0.24);
    if (f.shape) forgedForm(d, x, cy, 17 + length, r * 0.56, q * 0.57);
    return;
  }

  const sling = model === "sling";
  const y = -13.4 - length * 1.07;
  haft(y, 6, shaftWidth * 0.92);
  if (f.shape) forgedForm(d, 0, 6, 12 + length, 2.85, 0, Math.PI);
  collar(y + 0.8);
  const w = (7.1 + width * 1.11) * span;
  // A cord has a shadow core and a spun, uneven catchlight, with a
  // separate winding near each end. The whip tapers towards its fall.
  function cord(knots: number[], weight: number, taper = false) {
    for (let plane = 0; plane < 3; plane++) {
      for (let i = 2; i < knots.length; i += 2) {
        const scale = taper ? 1.13 - (0.8 * i) / knots.length : 1;
        const u = (plane === 2 ? -0.23 : 0) * weight * scale;
        const col =
          plane === 0 ? m[0] : plane === 1 ? m[2] : i % 6 ? m[3] : a[2];
        line(
          col,
          weight * scale * [1, 0.68, 0.26][plane],
          knots[i - 2] + u,
          knots[i - 1] + u,
          knots[i] + u,
          knots[i + 1] + u,
        );
      }
    }
  }
  if (sling) {
    const cy = y - (12 + length * 3.4) * reach;
    const r = w * (theme === "dwarf" ? 0.92 : theme === "orc" ? 0.57 : 0.68),
      h = 3.73 + 0.33 * width;
    crown(0, cy, r);
    for (const s of sides) {
      const dx = w * s + q * 0.85;
      const bend =
        theme === "dwarf"
          ? 0.16
          : theme === "elf"
            ? 0.75
            : theme === "barbarian"
              ? 0.27
              : 0.49;
      const cx = dx * (theme === "orc" && s < 0 ? 0.36 : 1);
      const v = y + (cy - y) * bend;
      cord(
        [0, y, cx * 0.63, y + (v - y) * 0.51, cx, v, s * r, cy],
        1.91 + width * 0.14,
      );
      if (theme === "pirate" || theme === "elf" || theme === "necro") {
        const d = theme === "necro" ? 2 : 1;
        for (let i = 0; i < d; i++) {
          const u = cx + s * i * 2;
          line(a[1], 0.75, cx, v, u, v + 5);
          fin(u, v + 5, s * 2, 4, 1.53, a);
        }
      }
    }
    if (theme !== "classic") crest(0, cy, r * 1.09, h * 1.59);
    oval(t[1], 0, cy - 1.6, r * 0.77, h * 0.95, 10);
    oval(t[3], -r * 0.16, cy - h * 0.57, r * 0.49, h * 0.51, 8);
    oval(t[4], -r * 0.27, cy - h * 0.82, r * 0.21, h * 0.16, 8);
    p(
      m[0],
      -r - 0.9,
      cy - 1,
      0,
      cy,
      r + 0.9,
      cy - 1,
      r * 0.72,
      cy + h * 0.79,
      0,
      cy + h,
      -r * 0.72,
      cy + h * 0.79,
    );
    line(m[3], 1.38, -r, cy, 0, cy + 1, r, cy);
    line(
      a[2],
      0.73,
      -r * 0.64,
      cy + h * 0.61,
      0,
      cy + h * 0.86,
      r * 0.64,
      cy + h * 0.61,
    );
    gem(0, cy + 1, r * 0.36, h * 0.51, a, 6);
    mark(0, y, 1.42);
  } else {
    let knots = lash.map((v, i) =>
      i % 2
        ? y + v * (0.67 + length * 0.11)
        : (v * w) / 11 + q * Math.sin(i * 0.55),
    );
    const angular = theme === "dwarf" || theme === "orc" || theme === "demon";
    const bend = angular ? 0.12 : 0.26;
    for (let j = 0; j < (angular ? 1 : 2); j++) {
      const smooth = knots.slice(0, 2);
      for (let i = 2; i < knots.length; i += 2) {
        for (const z of [bend, 1 - bend]) {
          smooth.push(
            knots[i - 2] * (1 - z) + knots[i] * z,
            knots[i - 1] * (1 - z) + knots[i + 1] * z,
          );
        }
      }
      knots = [...smooth, ...knots.slice(-2)];
    }
    cord(knots, 2.73 + width * 0.21, true);
    const end = knots.length - 2;
    const tx = knots[end],
      ty = knots[end + 1];
    crown(tx, ty, 3.8);
    if (
      theme === "demon" ||
      theme === "dragon" ||
      theme === "orc" ||
      theme === "necro"
    ) {
      for (let i = 4; i < knots.length - 2; i += angular ? 6 : 14) {
        const s = Math.sign(knots[i]) || 1;
        fin(knots[i], knots[i + 1], s * 3, -3, 1.11);
      }
    }
    const x = lash.at(-2)! - lash.at(-4)!,
      v = lash.at(-1)! - lash.at(-3)!;
    const k = 6 / Math.hypot(x, v);
    fin(tx, ty, x * k, v * k, theme === "barbarian" ? 2.49 : 1.46, t);
    gem(0, y, 2.55, 2.62, a, 4 + grip);
    mark(0, y, 1.41);
  }
}
