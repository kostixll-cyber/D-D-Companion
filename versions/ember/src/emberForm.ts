import type { Smith } from "./emberSmith";

// Local coordinates start at the paired bosses. Keep the end cap normal to
// the curved spine so the lip stays attached, even on a short sabre.
export function forgedForm(
  d: Smith,
  x: number,
  y: number,
  length: number,
  radius: number,
  bend = 0,
  angle = 0,
  blade = false,
) {
  const { m, t, a, ink, p, line, oval, gem, f, grade } = d;
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const W = Math.min(radius, length * 0.213);
  const cap = Math.min(W * 1.94, length * 0.32),
    neck = length - cap;
  const point = (u: number, z: number): [number, number] => {
    const v = z / length,
      slope = (2 * bend * v) / length,
      k = u / Math.hypot(slope, 1);
    const dx = bend * v * v + k,
      dy = -z + k * slope;
    return [x + cos * dx - sin * dy, y + sin * dx + cos * dy];
  };
  const arc = (c: string, w: number, ...pts: number[]) => {
    const path: number[] = [];
    for (let i = 0; i < pts.length; i += 2)
      path.push(...point(pts[i] * W, pts[i + 1]));
    line(c, w, ...path);
  };
  const metal = f.theme === "dwarf" ? 8 : 14;
  const work = (z: number, r: number, side: number) => {
    const [cx, cy] = point(side * r * 0.89, z);
    oval(ink, cx, cy, r + 0.43, r + 0.43, metal);
    oval(m[0], cx, cy, r, r, metal);
    oval(m[2], cx - r * 0.08, cy - r * 0.14, r * 0.89, r * 0.8, metal);
    oval(m[3], cx - r * 0.23, cy - r * 0.27, r * 0.58, r * 0.49, metal);
    oval(m[4], cx - r * 0.34, cy - r * 0.42, r * 0.25, r * 0.16, metal);
    if (grade > 2)
      oval(a[1], cx + r * 0.37, cy + r * 0.47, r * 0.22, r * 0.11, 6);
  };
  const r = W * (1.01 + f.guard * 0.043);
  work(0.22 * W, r, 1);
  work(0.31 * W, r, -1);
  // Facets are continuous bands across the blade or wooden head.
  const shank: number[][] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const edge =
      !blade || u < 0.12 || u > 0.92
        ? 0
        : f.edge === "wave"
          ? 0.155 * Math.sin((i * Math.PI) / 3)
          : f.edge === "serrated" && i % 3 === 0
            ? -0.26
            : 0;
    const w = 1 - 0.12 * u + 0.057 * Math.sin(2 * Math.PI * u);
    shank.push([neck * u, -w, w + edge]);
  }
  function face(rows: number[][], color: string, l: number, h: number) {
    const L: number[] = [],
      R: number[] = [];
    for (const [z, left, right] of rows) {
      L.push(...point(W * (left + (right - left) * l), z));
      R.unshift(...point(W * (left + (right - left) * h), z));
    }
    p(color, ...L, ...R);
  }
  face(shank, m[0], 0, 1);
  face(shank, m[2], 0.04, 0.83);
  face(shank, m[3], 0.1, 0.42);
  face(shank, m[4], 0.13, 0.207);
  face(shank, m[1], 0.7, 0.91);
  if (blade) {
    face(shank, m[3], 0.9, 1);
    face(shank, m[1], 0.42, 0.58);
    face(shank, m[0], 0.46, 0.53);
  } else {
    arc(m[1], 0.58, 0.22, neck * 0.22, 0.43, neck * 0.47, 0.27, neck * 0.68);
    arc(m[3], 0.57, -0.39, neck * 0.42, -0.22, neck * 0.59, -0.3, neck * 0.88);
  }
  const tip = [
    [-0.09, 0.73],
    [0.02, 1.15],
    [0.17, 1.23],
    [0.48, 1.09],
    [0.76, 0.78],
    [0.95, 0.38],
    [1, 0.09],
  ].map(([v, w]) => [neck + v * cap, -w, w]);
  face(tip, m[0], 0, 1);
  face(tip, m[2], 0.04, 0.85);
  face(tip, m[3], 0.11, 0.57);
  face(tip, m[4], 0.14, 0.28);
  arc(
    m[0],
    Math.max(0.7, W * 0.21),
    -1.11,
    neck + 0.05 * cap,
    0,
    neck - 0.09 * cap,
    1.11,
    neck + 0.05 * cap,
  );
  arc(
    m[4],
    0.68,
    -1.05,
    neck + 0.13 * cap,
    -0.48,
    neck + 0.055 * cap,
    -0.08,
    neck + 0.04 * cap,
  );
  arc(m[1], 0.67, 0.04, length, 0.11, length - 0.31 * cap);
  // A small socket leaves the material and grade visible at inventory scale.
  const [gx, gy] = point(0, W * 0.26);
  oval(t[0], gx, gy, 0.63 * W, 0.72 * W, 6);
  gem(gx, gy, W * 0.48, W * 0.57, a, 4 + f.guard);
  return (u: number) => point(0, u * neck);
}
