import type { Smith } from "./emberSmith";
import { forgedForm } from "./emberForm";

// Fraction along the blade, back and cutting edge in half-widths. These are
// sections of the blank, before the smith bends it or grinds the bevel.
type Section = [number, number, number];
const blanks: Record<string, Section[]> = {
  classic: [
    [0, -1, 1],
    [0.14, -1, 1],
    [0.77, -0.72, 0.72],
    [0.91, -0.44, 0.44],
    [1, 0, 0],
  ],
  elf: [
    [0, -0.58, 0.65],
    [0.23, -0.52, 0.5],
    [0.49, -0.93, 0.62],
    [0.67, -1.1, 0.97],
    [0.8, -0.81, 1.08],
    [0.93, 0.05, 1.12],
    [1, 1.38, 1.38],
  ],
  dwarf: [
    [0, -0.86, 0.86],
    [0.17, -0.86, 0.86],
    [0.18, -1.22, 1.22],
    [0.26, -1.22, 1.22],
    [0.29, -1, 1],
    [0.8, -1, 1],
    [0.84, -1.25, 1.25],
    [0.935, -1.25, 1.25],
    [1, -0.38, 0.38],
  ],
  orc: [
    [0, -0.55, 0.65],
    [0.22, -0.59, 0.78],
    [0.26, -0.95, 0.8],
    [0.31, -0.67, 0.88],
    [0.58, -0.91, 1.35],
    [0.62, -1.6, 1.41],
    [0.7, -1.3, 1.45],
    [0.8, -1.32, 1.42],
    [0.94, -1.4, -0.23],
    [1, -1.8, -1.8],
  ],
  imperial: [
    [0, -1.46, 1.46],
    [0.09, -1.46, 1.46],
    [0.15, -0.98, 0.98],
    [0.43, -0.69, 0.69],
    [0.66, -1.46, 1.46],
    [0.74, -1.46, 1.46],
    [1, 0, 0],
  ],
  barbarian: [
    [0, -0.96, 1.14],
    [0.19, -0.8, 1.17],
    [0.4, -0.81, 1],
    [0.54, -1.43, 0.93],
    [0.55, -0.84, 0.93],
    [0.75, -1.46, 1.06],
    [0.77, -0.83, 1.07],
    [0.88, -1.04, 1.25],
    [1, 1.28, 1.28],
  ],
  demon: [
    [0, -1.34, 0.66],
    [0.12, -0.7, 1.09],
    [0.29, 0.34, 1.7],
    [0.4, 0.11, 1.16],
    [0.58, -1.61, -0.3],
    [0.73, -1.94, -0.11],
    [0.82, -1.61, 0.56],
    [0.91, -0.56, 0.9],
    [1, 1.67, 1.67],
  ],
  necro: [
    [0, -0.94, 0.96],
    [0.25, -0.44, 0.52],
    [0.53, -0.42, 0.77],
    [0.65, -0.84, 1.15],
    [0.73, -1.49, 1.16],
    [0.82, -1.71, 0.86],
    [0.93, -1.34, 0.18],
    [1, -0.64, -0.64],
  ],
  celestial: [
    [0, -0.81, 0.81],
    [0.22, -0.56, 0.56],
    [0.33, -1.25, 1.25],
    [0.38, -0.69, 0.69],
    [0.64, -0.75, 0.75],
    [0.69, -1.16, 1.16],
    [0.72, -0.71, 0.71],
    [1, -0.11, 0.11],
  ],
  pirate: [
    [0, -0.55, 0.67],
    [0.42, -0.57, 0.82],
    [0.64, -0.81, 1.09],
    [0.79, -1.25, 1.27],
    [0.84, -0.73, 1.33],
    [0.92, -0.32, 1.34],
    [1, 1.07, 1.07],
  ],
  dragon: [
    [0, -0.73, 0.79],
    [0.23, -0.75, 0.85],
    [0.34, -1.78, 1],
    [0.35, -0.64, 1],
    [0.53, -1.75, 1.1],
    [0.54, -0.54, 1.1],
    [0.71, -1.48, 1.08],
    [0.72, -0.25, 1.06],
    [0.88, -0.44, 0.68],
    [1, -0.36, -0.36],
  ],
};
const sizes: Record<string, [number, number, number, number]> = {
  longsword: [42, 3.55, 0, 1],
  shortsword: [26, 3.5, 0, 0.81],
  greatsword: [48, 4.85, 0, 1.18],
  dagger: [16, 3, 0, 0.65],
  rapier: [40, 1.3, 0, 0.94],
  katana: [41, 2.18, 3, 0.65],
  saber: [34, 2.65, 5, 0.82],
  scimitar: [31, 3.35, 7, 0.81],
};

export function emberBlades(d: Smith) {
  const { f, grade, m, t, a, p, line, gem, oval, sides, handle, mark } = d;
  const { model: id, theme = "classic", curve, guard: g, edge } = f;
  const [length, half, sweep, scale] = sizes[id];
  const L = length * (0.79 + 0.07 * f.length),
    W = half * (0.68 + 0.107 * f.width);
  const great = id === "greatsword",
    thin = id === "rapier",
    short = id === "dagger";
  const end = great ? 12 : id === "katana" ? 10 : short ? 4.8 : 6;
  const root = -6.5;
  const bend =
    (
      {
        elf: 5,
        orc: -3,
        demon: -6,
        necro: 7,
        pirate: 6,
        dragon: -4,
        barbarian: 1.8,
      } as Record<string, number>
    )[theme] ?? 0;
  const arc =
    (sweep + (sweep ? 1.38 : 0.96) * curve + bend) *
    Math.min(1, L / 31) *
    (thin ? 0.58 : 1);
  const blank = blanks[theme] ?? blanks.classic;
  const at = (u: number): Section => {
    let i = 1;
    while (i < blank.length - 1 && u > blank[i][0]) i++;
    const [u0, l0, r0] = blank[i - 1],
      [u1, l1, r1] = blank[i],
      z = (u - u0) / (u1 - u0);
    const mid = arc * u * u;
    const k =
      W *
      (short
        ? 1 - 0.38 * u
        : id === "scimitar"
          ? 0.78 + 0.7 * u
          : id === "katana"
            ? 0.88 + 0.22 * u
            : 1);
    let l = mid + k * (l0 + (l1 - l0) * z),
      r = mid + k * (r0 + (r1 - r0) * z);
    if (u > 0.14 && u < 0.88) {
      const phase = ((u - 0.14) * (short ? 5 : 9)) / 0.74;
      const amp = Math.min(1.05, (r - l) * 0.16);
      if (edge === "wave")
        r += amp * (theme === "demon" ? 1 : 0.51) * Math.sin(phase * Math.PI);
      if (edge === "serrated") r -= amp * 1.52 * (phase % 1);
    }
    return [root - u * L, l, r];
  };
  const nodes = blank.map((s) => s[0]);
  for (let i = 1; i < 20; i++) nodes.push(i / 20);
  if (edge && edge !== "smooth")
    for (let i = 0; i < 36; i++) nodes.push(0.14 + (0.74 * i) / 36);
  const sections = [...new Set(nodes)].sort((x, y) => x - y).map(at);
  const strip = (c: string, left: number, right: number, from = 0, to = 1) => {
    const A: number[] = [],
      B: number[] = [];
    for (const [y, l, r] of sections) {
      const u = (root - y) / L;
      if (u < from - 0.00001 || u > to + 0.00001) continue;
      A.push(l + (r - l) * left, y);
      B.unshift(l + (r - l) * right, y);
    }
    p(c, ...A, ...B);
  };
  handle(root, end, great ? 2.18 : short ? 1.53 : 1.84);
  if (!f.shape) {
    // Broad faces, a dark fuller and broken, grazing reflections along the edge.
    strip(m[0], 0, 1);
    strip(m[3], 0, 0.47);
    strip(m[4], 0, 0.135);
    strip(m[2], 0.54, 0.88);
    strip(m[3], 0.86, 1);
    strip(m[1], 0.13, 0.46, 0.15, 0.25);
    strip(m[4], 0.13, 0.46, 0.5, 0.61);
    strip(m[4], 0.69, 1, 0.76, 0.9);
    if (!thin) {
      strip(m[1], 0.36, 0.63, 0, 0.7);
      strip(m[0], 0.44, 0.56, 0, 0.6);
      strip(grade >= 4 ? a[2] : m[2], 0.43, 0.5, 0.12, 0.43);
    }
    if (theme === "necro") {
      const [y, l] = at(0.78);
      p(
        m[1],
        l + W,
        y - 2,
        l - W * 1.7,
        y + L * 0.23,
        l - W * 0.29,
        y + L * 0.12,
        l + W * 0.82,
        y + L * 0.13,
      );
      p(m[3], l + W, y - 2, l - W * 1.7, y + L * 0.23, l + 0.3, y + 1);
    }
    if (theme === "celestial" || great) {
      for (const s of sides) {
        const u = great ? 0.22 : 0.69,
          [y, l, r] = at(u),
          x = s < 0 ? l : r;
        p(
          m[1],
          x - s * 1.5,
          y - 3,
          x + s * W * 1.26,
          y + (great ? 3 : -L * 0.195),
          x - s * 1.1,
          y + 3,
        );
        p(
          m[4],
          x - s * 1.5,
          y - 3,
          x + s * W * 1.26,
          y + (great ? 3 : -L * 0.195),
          x,
          y,
        );
      }
    }
  }
  if (id === "katana") oval(t[2], 0, root, 6.6, 2.7);
  if (thin || id === "saber") {
    for (const s of sides)
      line(
        t[3],
        1.2,
        0,
        root + 4,
        s * 5,
        root + 3,
        s * 7,
        root,
        s * 5,
        root - 4,
        0,
        root - 6,
      );
  }
  // Each quillon is cut in local coordinates; a swept basket also meets the pommel.
  const span = scale * (0.82 + 0.068 * g);
  for (const s of sides) {
    const map = (v: number[]) =>
      v.map((z, i) => (i % 2 ? root + z * scale : s * z * span));
    function arm(...v: number[]) {
      p(t[0], ...map(v));
      p(t[2], ...map(v.map((z, i) => (i % 2 ? z * 0.85 - 0.4 : z * 0.96))));
      line(t[4], 0.78, ...map(v.slice(0, 6)));
      line(
        t[3],
        0.65,
        ...map(v.slice(2, 8).map((z, i) => (i % 2 ? z * 0.6 : z * 0.84))),
      );
    }
    switch (theme) {
      case "elf":
        arm(0, -1, 7, -4, 12, -10, 11, -4, 8, -0.6, 2, 2, 0, 1);
        break;
      case "dwarf":
        arm(0, -2, 7, -2, 7, -5, 12, -5, 12, 3, 8, 3, 8, 1, 0, 2);
        break;
      case "orc":
        if (s === 1) arm(0, -2, 9, -2, 14, 5, 7, 2, 0, 2);
        else arm(0, -1, 5, -3, 6, -9, 10, -4, 9, 2, 0, 2);
        break;
      case "imperial":
        arm(0, -1, 6, -3, 8, -7, 11, -4, 10, 1, 6, 5, 0, 2);
        oval(t[3], s * 8 * span, root, 1.6);
        oval(a[1], s * 8 * span, root, 0.92);
        break;
      case "barbarian":
        arm(0, -2, 6, -1, 10, -4, 9, 1, 5, 3, 0, 2);
        line("#a78369", 1.3, ...map([5, 0, 10, 5, 11, 8]));
        break;
      case "demon":
        arm(0, -1, 8, -6, 9, -14, 12, -6, 10, -2, 16, -4, 11, 1, 0, 2);
        break;
      case "necro":
        arm(0, -1, 9, -2, 13, 3, 10, 9, 9, 4, 7, 2, 0, 2);
        break;
      case "celestial":
        arm(0, -2, 8, -4, 16, -10, 13, -4, 9, -1, 14, -2, 10, 2, 0, 2);
        break;
      case "pirate":
        if (s < 0) arm(0, -2, 7, -2, 12, -6, 10, 0, 6, 2, 0, 2);
        else {
          arm(0, -2, 9, -3, 12, 2, 7, 4, 0, 2);
          line(
            t[2],
            2.65,
            10 * span,
            root + 1,
            9 * span,
            3,
            5 * span,
            end + 1,
            0,
            end + 1,
          );
          line(t[4], 0.7, 11 * span, root + 1, 10 * span, 3, 5 * span, end + 1);
        }
        break;
      case "dragon":
        arm(0, -2, 6, -6, 10, -10, 8, -4, 15, -5, 10, 1, 12, 5, 5, 1, 0, 2);
        break;
      default:
        arm(0, -1.5, 11, -1.5, 13, -2.5, 13, 2, 10, 1, 0, 1.7);
    }
    if (g >= 2) line(t[1], 1.35, ...map([2, -1, 5 + g * 0.6, -0.6, 4, 1]));
    if (grade === 5) gem(s * 7 * span, root - 0.7, 1, 1.45, a, 4);
  }
  if (f.shape) {
    const r = Math.max(2.42, W * 1.22);
    const spine = forgedForm(d, 0, root, L, r, arc, 0, true);
    mark(...spine(0.23), Math.min(r * 0.31, 1.37));
    d.runeSite = (_, u) => [
      ...spine(0.3 + u * 0.58),
      Math.min(r * 0.28, L * 0.034, 1.22),
    ];
    return;
  }
  const boss = 1.87 + g * 0.24 + scale * 0.49;
  oval(t[1], 0, root, boss + 1, boss + 0.66, 4 + g);
  gem(0, root, boss * 0.81, boss * 0.94, a, 4 + g);
  const [y, l, r] = at(0.16);
  mark((l + r) * 0.5, y, Math.min((r - l) * 0.32, 1.53));
  d.runeSite = (_, u) => {
    const [y, l, r] = at(0.21 + 0.55 * u);
    return [(l + r) * 0.5, y, Math.min((r - l) * 0.24, L * 0.038, 1.25)];
  };
}
