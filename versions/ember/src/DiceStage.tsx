import { useEffect, useRef } from "react";
import { dice } from "./dice";
import type { Battle } from "./battle";
import "./diceStage.css";

export type Throw = NonNullable<Battle["fx"]> & {
  attempts?: number[][];
  groups?: number[][];
  chosen?: number;
};
type V = [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = ([x, y, z]: V, [u, v, w]: V): V => [
  y * w - z * v,
  z * u - x * w,
  x * v - y * u,
];
const norm = (a: V) => a.map((n) => n / Math.hypot(...a)) as V;
const center = (p: V[]) =>
  p.reduce((a, b) => a.map((x, i) => x + b[i] / p.length) as V, [0, 0, 0] as V);
const cache = new Map<number, V[][]>();
function mesh(sides: number) {
  const saved = cache.get(sides);
  if (saved) return saved;
  const v: V[] = [],
    g = (1 + Math.sqrt(5)) / 2;
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      if (sides === 4) v.push([x, y, x * y]);
      if (sides === 6 || sides === 12) v.push([x, y, -1], [x, y, 1]);
      if (sides === 20 || sides === 12) {
        const t = sides === 20 ? x : x / g;
        v.push([0, t, y * g], [t, y * g, 0], [y * g, 0, t]);
      }
    }
  if (!v.length) {
    const n =
      sides === 8 ? 4 : sides === 10 || sides === 100 ? 5 : Math.max(3, sides);
    for (let i = 0; i < n; i++)
      v.push([
        Math.cos((i * 2 * Math.PI) / n),
        Math.sin((i * 2 * Math.PI) / n),
        0,
      ]);
    v.push([0, 0, 1], [0, 0, -1]);
  }
  // Derive outward faces from supporting planes, merging coplanar triangles.
  const faces: V[][] = [];
  for (let i = 0; i < v.length; i++)
    for (let j = i + 1; j < v.length; j++)
      for (let k = j + 1; k < v.length; k++) {
        let normal = norm(cross(sub(v[j], v[i]), sub(v[k], v[i])));
        if (!Number.isFinite(normal[0])) continue;
        if (dot(normal, v[i]) < 0) normal = normal.map((x) => -x) as V;
        const d = v.map((p) => dot(normal, sub(p, v[i])));
        if (d.some((x) => x > 1e-6)) continue;
        const f = v.filter((_, idx) => Math.abs(d[idx]) < 1e-6);
        if (f[0] !== v[i] || f[1] !== v[j] || f[2] !== v[k]) continue;
        const c = center(f),
          x = norm(sub(f[0], c)),
          y = cross(normal, x);
        const angle = (a: V) =>
          Math.atan2(dot(y, sub(a, c)), dot(x, sub(a, c)));
        faces.push(f.sort((a, b) => angle(a) - angle(b)));
      }
  const z = norm(center(faces[0])),
    x = norm(sub(faces[0][1], faces[0][0])),
    y = cross(z, x);
  const result = faces.map((f) =>
    f.map((p) => [dot(x, norm(p)), dot(y, norm(p)), dot(z, norm(p))] as V),
  );
  cache.set(sides, result);
  return result;
}
function rotate([x, y, z]: V, a: number, b: number): V {
  const u = x * Math.cos(a) - z * Math.sin(a),
    w = x * Math.sin(a) + z * Math.cos(a);
  return [
    u,
    y * Math.cos(b) - w * Math.sin(b),
    w * Math.cos(b) + y * Math.sin(b),
  ];
}
function pieces(t: Throw) {
  const parsed = dice(t.formula ?? "1к20");
  const rows =
    t.attempts ??
    (t.formula ? [t.values ?? []] : (t.values ?? []).map((x) => [x]));
  const list = rows.flatMap((row, r) => {
    let index = 0;
    return row.flatMap((value, i) => {
      const g = parsed?.groups[i] ?? { count: 1, sides: 20 };
      return Array.from({ length: g.count }, () => ({
        sides: g.sides,
        value:
          (t.groups?.[r] ?? t.faces)?.[index++] ??
          (g.count === 1 ? value : undefined),
        row: r,
      }));
    });
  });
  for (const value of t.extra ?? [])
    list.push({ value, sides: 20, row: rows.length });
  return list;
}
export function DiceStage({ data: t }: { data: Throw }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const list = pieces(t);
  const winner =
    t.chosen ??
    (t.mode === "adv" || t.mode === "dis"
      ? t.values?.indexOf((t.mode === "adv" ? Math.max : Math.min)(...t.values))
      : undefined);
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas?.getContext("2d");
    if (!ctx || !canvas) return;
    const visible = list.slice(0, 12);
    const width = 360,
      height = visible.length > 6 ? 186 : 120;
    const ratio = Math.min(3, devicePixelRatio || 1);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.scale(ratio, ratio);
    const start = performance.now(),
      reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    function draw(now: number) {
      const c = ctx!;
      c.clearRect(0, 0, width, height);
      visible.forEach(({ value, sides, row }, i) => {
        const time = reduced
            ? 1
            : Math.min(1, (now - start) / (1250 + 55 * (i % 4))),
          rest = (1 - time) ** 2;
        const cols = Math.min(6, visible.length),
          r = Math.min(43, 155 / cols);
        const bounce = Math.abs(Math.sin(time * 3 * Math.PI)) * (1 - time) ** 2;
        const x =
          180 +
          ((i % cols) -
            (Math.min(cols, visible.length - Math.floor(i / cols) * cols) - 1) /
              2) *
            (2 * r + 7) +
          (i % 2 ? 1 : -1) * rest * (235 + 8 * i);
        const y =
          (visible.length > 6 ? 52 + Math.floor(i / 6) * 82 : 60) +
          rest * 36 * Math.cos(i * 2);
        c.save();
        c.translate(x, y);
        c.fillStyle = "#06040dbb";
        c.beginPath();
        c.ellipse(1, r * 0.48, r * 0.9, r * 0.56, 0, 0, Math.PI * 2);
        c.fill();
        c.translate(0, -bounce * 46);
        c.scale(r * (1 + bounce * 0.25), r * (1 + bounce * 0.25));
        c.rotate((i % 2 ? 1 : -1) * (0.09 + rest * 4));
        const gold = winner === row && time > 0.87;
        if (winner !== undefined && row !== winner && !t.extra && time > 0.91)
          c.globalAlpha = 0.64;
        const faces = mesh(sides);
        faces.forEach((face, j) => {
          const points = face.map((p) =>
            rotate(p, rest * 13 * (i % 2 ? 1 : -1), rest * 10),
          );
          const normal = norm(
            cross(sub(points[1], points[0]), sub(points[2], points[0])),
          );
          if (normal[2] < 0.001) return;
          const l = dot(normal, [-0.42, -0.55, 0.69]);
          c.beginPath();
          points.forEach(([x, y]) => c.lineTo(x, y));
          c.closePath();
          const hue = gold
            ? 36
            : t.kind === "damage"
              ? 349
              : t.kind === "heal"
                ? 164
                : 261;
          c.fillStyle =
            "hsl(" + hue + " 58% " + (24 + 21 * l + (j === 0 ? 7 : 0)) + "%)";
          c.fill();
          c.lineWidth = 0.024;
          c.lineJoin = "round";
          c.strokeStyle = gold ? "#ffe3a3" : "#efeaffb0";
          c.stroke();
          if (time > 0.64 && j === 0) {
            const [x, y] = center(points);
            c.fillStyle = "white";
            c.textAlign = "center";
            c.textBaseline = "middle";
            c.font = "bold " + r * (sides === 6 ? 0.64 : 0.43) + "px Georgia";
            c.save();
            c.translate(x, y);
            c.scale(1 / r, 1 / r);
            c.fillText(String(value ?? "·"), 0, 0);
            c.restore();
          }
        });
        c.restore();
      });
      if (!reduced && now - start < 1450) frame = requestAnimationFrame(draw);
    }
    draw(start);
    return () => cancelAnimationFrame(frame);
  }, [t]);
  const summary =
    t.attempts?.map((a) => a.join(" + ")).join(" / ") ??
    t.values?.join(t.mode === "adv" || t.mode === "dis" ? " / " : " + ");
  return (
    <div className={"throwStage " + t.kind} role="status">
      <div className="throwCard">
        <strong>{t.title}</strong>
        {list.length > 0 && <canvas ref={ref} aria-hidden />}
        <div>
          {t.mode === "adv"
            ? "Преимущество"
            : t.mode === "dis"
              ? "Помеха"
              : (t.formula ?? "Бросок")}
          {summary ? " · " + summary : ""}
          {t.total !== undefined ? " → " + t.total : ""}
          {t.extra?.length ? " · Спасбросок " + t.extra.join(" / ") : ""}
        </div>
      </div>
    </div>
  );
}
