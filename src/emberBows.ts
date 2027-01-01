import type { Smith } from "./emberSmith";
import { forgedForm } from "./emberForm";

// Along the limb, offset towards the string, thickness. Returning tips,
// knees and hooked nocks use the same path for the laminations and the cord.
type Knot = [number, number, number];
const limbs: Record<string, Knot[]> = {
  classic: [
    [0, 0, 1],
    [0.3, 0.04, 0.98],
    [0.62, 0.29, 0.8],
    [0.87, 0.69, 0.58],
    [1, 1, 0.34],
  ],
  elf: [
    [0, 0, 1],
    [0.25, 0, 0.7],
    [0.46, -0.24, 1.22],
    [0.62, -0.09, 0.72],
    [0.87, 0.78, 0.44],
    [0.96, 0.79, 0.69],
    [1.08, 0.54, 0.12],
  ],
  dwarf: [
    [0, 0, 1.13],
    [0.24, 0, 1.28],
    [0.28, 0.32, 1.8],
    [0.57, 0.32, 1.64],
    [0.61, 0.64, 1.36],
    [0.81, 0.64, 1.16],
    [0.88, 1.13, 0.97],
    [1, 1.13, 0.69],
  ],
  orc: [
    [0, 0, 1.12],
    [0.3, -0.03, 1.26],
    [0.43, 0.57, 0.84],
    [0.53, 0.39, 1.73],
    [0.72, 0.43, 0.98],
    [0.89, 1.12, 0.77],
    [1.02, 1.38, 0.26],
  ],
  imperial: [
    [0, 0, 1],
    [0.24, 0, 1],
    [0.36, 0.33, 1.24],
    [0.61, 0.52, 1.45],
    [0.8, 1.09, 0.72],
    [0.97, 0.83, 0.54],
    [1.05, 0.65, 0.22],
  ],
  barbarian: [
    [0, 0, 1.08],
    [0.26, 0.04, 1],
    [0.34, 0.16, 1.8],
    [0.53, 0.07, 1.03],
    [0.77, -0.06, 0.87],
    [0.88, 0.18, 0.81],
    [1, 0.93, 0.28],
  ],
  demon: [
    [0, 0, 1],
    [0.24, -0.18, 0.88],
    [0.48, -0.53, 1.44],
    [0.64, -0.42, 0.98],
    [0.82, 0.3, 0.89],
    [0.9, 1.04, 0.68],
    [1.07, 1.31, 0.16],
  ],
  necro: [
    [0, 0, 0.97],
    [0.3, 0.02, 0.69],
    [0.45, 0.42, 1.39],
    [0.57, 0.72, 0.57],
    [0.71, 1.28, 0.8],
    [0.86, 1.52, 1.18],
    [1, 1.32, 0.22],
  ],
  celestial: [
    [0, 0, 1],
    [0.26, 0, 0.87],
    [0.37, 0.24, 1.12],
    [0.58, 0.22, 0.59],
    [0.74, 0.01, 0.9],
    [0.93, 0.36, 0.63],
    [1, 0.62, 0.22],
  ],
  pirate: [
    [0, 0, 1],
    [0.24, 0.1, 1.08],
    [0.38, 0.76, 1.41],
    [0.57, 1.1, 0.71],
    [0.88, 1.25, 0.84],
    [1, 1.02, 0.37],
  ],
  dragon: [
    [0, 0, 1],
    [0.23, 0, 0.88],
    [0.38, -0.31, 1.39],
    [0.49, 0.18, 0.97],
    [0.62, 0.02, 1.23],
    [0.81, 0.69, 0.81],
    [0.91, 0.54, 0.95],
    [1, 0.87, 0.27],
  ],
};

// Horizontal carry. Both hands follow the actual limb profile, even on recurves.
export function bowHold(f: Smith["f"]) {
  const path = limbs[f.theme ?? "classic"] ?? limbs.classic;
  const long = f.model === "longbow";
  const reach = (long ? 25 : 17) + f.length * 1.55;
  const depth = (long ? 10.7 : 8.7) + f.curve * 1.28;
  const u = long ? 0.61 : 0.73;
  const i = path.findIndex(([k]) => k >= u);
  const [a, b] = path[i - 1],
    [c, d] = path[i];
  return {
    span: Math.round(reach * u),
    rise: Math.round(depth * (b + ((d - b) * (u - a)) / (c - a)) * 0.74),
  };
}

export function emberBows(d: Smith) {
  const {
    f,
    grade,
    m,
    t,
    a,
    p,
    line,
    gem,
    oval,
    handle,
    ink,
    mark,
    hide,
    wood,
    sides,
    band,
  } = d;
  const {
    model: id,
    theme = "classic",
    width,
    length,
    curve,
    guard: g,
    pommel: b,
  } = f;
  const cross = id.includes("cross"),
    long = id === "longbow",
    hand = id === "handcrossbow",
    heavy = id === "heavycrossbow";
  const reach =
    (long ? 25 : cross ? (heavy ? 14 : hand ? 7 : 10) : 17) +
    length * (cross ? 0.85 : 1.55);
  const depth =
    (cross ? 4.5 : long ? 10.7 : 8.7) + curve * (cross ? 0.92 : 1.28);
  const w = (0.98 + width * 0.216) * (hand ? 0.83 : 1);
  const path = limbs[theme] ?? limbs.classic;
  const y = cross ? -reach - 3 : 0;
  const points = (s: number, u: number, v: number): [number, number] =>
    cross ? [u * s * reach, y + v] : [v, u * s * reach];
  function mid(s: number, u: number): [number, number] {
    const j = path.findIndex((k) => k[0] >= u);
    const [u0, v0] = path[j - 1],
      [u1, v1] = path[j];
    return points(s, u, depth * (v0 + ((v1 - v0) * (u - u0)) / (u1 - u0)));
  }
  for (const s of sides) {
    const [u, v] = path[path.length - 1],
      tip = points(s, u, v * depth);
    // On recurves the cord leaves the limb at the outer knee.
    const knot = path.reduce((a, b) => (a[1] > b[1] ? a : b));
    const contact = points(s, knot[0], knot[1] * depth);
    const anchor = points(
      s,
      0,
      cross ? Math.min(-y - 1, knot[1] * depth + 7) : knot[1] * depth,
    );
    line("#d9c5ae", 0.94, ...tip, ...contact, ...anchor);
    function rib(
      c: string,
      left: number,
      right: number,
      start = 0,
      end = path.length,
    ) {
      const A: number[] = [],
        B: number[] = [];
      for (const [u, v, r] of path.slice(start, end)) {
        A.push(...points(s, u, v * depth + w * r * left));
        B.unshift(...points(s, u, v * depth + w * r * right));
      }
      p(c, ...A, ...B);
    }
    rib(m[0], -1, 1);
    rib(m[2], -0.96, 0.42);
    rib(m[3], -0.96, -0.55);
    rib(t[2], -1.11, 1.11, 1, 3);
    rib(t[4], -1.1, -0.69, 1, 3);
    rib(a[1], -0.32, 0.38, 1, 3);
    if (grade >= 3) rib(t[3], -0.48, -0.17, 3);
    const spur = (i: number, back: number, advance: number) => {
      const [u, v, r] = path[i],
        base = points(s, u, v * depth);
      const spike = points(s, u + advance, v * depth - w * r - back);
      p(t[1], ...base, ...spike, ...points(s, u - 0.16, v * depth - 0.7 * w));
      line(t[3], 0.93, ...points(s, u - 0.16, v * depth - 0.7 * w), ...spike);
    };
    if (theme === "dragon") {
      spur(2, 3, 0.13);
      spur(4, 4, 0.18);
      spur(6, 2, 0.1);
    }
    if (theme === "dwarf" && cross) {
      const joint = mid(s, 0.62);
      oval(t[0], ...joint, w * 2.35, w * 2.41, 8);
      oval(m[2], ...joint, w * 1.93, w * 1.95, 8);
      oval(t[0], ...joint, w * 1.27, w * 1.24, 8);
      oval(t[4], ...joint, w * 0.53);
    }
    if (theme === "orc" || theme === "barbarian") spur(3, 4, -0.17);
    if (theme === "demon") spur(2, 3, 0.32);
    if (theme === "celestial" || theme === "elf") {
      const a = mid(s, 0.3),
        b = mid(s, 0.79);
      line(
        t[2],
        1.46,
        ...a,
        ...points(s, 0.46, -depth * 0.47),
        ...points(s, 0.68, -depth * 0.51),
        ...b,
      );
      line(
        t[4],
        0.63,
        ...a,
        ...points(s, 0.46, -depth * 0.47),
        ...points(s, 0.68, -depth * 0.51),
      );
    }
    const cap = mid(s, 0.9);
    line(t[2], 1.16 + b * 0.29, ...cap, ...tip);
    oval(t[3], ...tip, 0.63 + b * 0.19, 0.68 + b * 0.26, 4 + b);
    if (b === 4) line(a[2], 1, ...tip, ...points(s, u + 0.06, v * depth - 3));
    const socket = mid(s, 0.24 + g * 0.022);
    oval(t[0], ...socket, w + 0.43 + g * 0.19, w + 0.73, 5 + g);
    gem(...socket, 1.06 + g * 0.145, 1.39 + g * 0.12, a, 4 + g);
    if (s === 1) mark(...mid(s, 0.55), Math.min(w * 0.8, 1.22));
  }
  if (cross) {
    const end = hand ? 5 : heavy ? 12 : 8;
    handle(y - 1, 3, 1.68 + width * 0.23, end, wood);
    p(hide[0], -2, 1, 2, 1, heavy ? 7 : 4, end, 0, end, -2, end - 2);
    line(wood[2], 1.46, 0, 2, heavy ? 4 : 2, end - 1);
    line(ink, 3.2, 0, y - 6, 0, -4);
    line(t[3], 1.23, 0, y - 6, 0, -4);
    if (heavy)
      for (const s of sides)
        line(t[1], 1.52, 2 * s, -4, 4 * s, y + 4, 3 * s, y - 1);
    p(m[2], 0, y - 9, 3, y - 3, 0, y - 4, -3, y - 3);
    p(m[4], 0, y - 9, 0, y - 4, -3, y - 3);
    band(y, 3 + g * 0.24, 1.63);
    gem(0, y, 1.91, 2.22, a, 4 + g);
  } else handle(-4.3, 4.3, w + 0.19);
  if (f.shape) {
    if (cross) forgedForm(d, 0, y, hand ? 13 : 17, w * 1.75);
    else forgedForm(d, -1, 0, long ? 16 : 13, w * 1.8, 0, -Math.PI / 2);
  }
  d.runeSite = (i) => {
    const u =
      0.4 + (0.42 * (Math.floor(i / 2) + 0.5)) / Math.ceil((f.runes ?? 1) / 2);
    return [...mid(i % 2 ? -1 : 1, u), Math.min(1.12, w * 0.61)];
  };
}
