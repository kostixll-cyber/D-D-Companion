import { embellish } from "./forgeStyles";
import { fittings, type Smith } from "./emberSmith";
import { emberBlades } from "./emberBlades";
import { emberBows } from "./emberBows";
import { emberRelics } from "./emberRelics";
import { emberHeavy } from "./emberHeavy";
import { embellishArmor } from "./armorStyles";
import type { Forge } from "./forge";
import type { Item } from "./equipment";
import { forgeFor, family, viewAngle } from "./forge";
import { rarity, rarities, rarityGem, type Rarity } from "./rarity";

const ink = "#150f23";
const ramp = (s: string) => s.split(" ").map((c) => "#" + c);
export const alloys = {
  iron: ramp("292337 47425a 767890 a9b2c2 e8edf6"),
  steel: ramp("182032 334051 60778b a6c1cb f3fffa"),
  wood: ramp("30162a 6b3030 a45331 e59649 ffda8a"),
  bone: ramp("432733 8c5e4d cd996c f2d599 fffde1"),
  bronze: ramp("421d2c 883e34 c96c39 fba954 ffe294"),
  silver: ramp("262440 55598a 969cce d5e6ff ffffff"),
  gold: ramp("491f30 9d4c23 ea922c ffd564 fff7b5"),
  mithril: ramp("162446 245b84 33acbe 81fbe7 ecffff"),
  obsidian: ramp("100e22 292043 513674 9861bf f3b1ff"),
  leather: ramp("28132a 542336 934133 c46e3e f5b263"),
};
function tint(a: string, b: string, f: number) {
  const n = parseInt(a.slice(1), 16),
    m = parseInt(b.slice(1), 16);
  let result = 0;
  for (const s of [16, 8, 0])
    result =
      result * 256 +
      Math.round(((n >> s) & 255) * (1 - f) + ((m >> s) & 255) * f);
  return "#" + result.toString(16).padStart(6, "0");
}

type Path = { c: string; points: number[]; stroke: number };
type Run = [c: string, x: number, y: number, width: number];
// Grip is the origin. Distances are in figure pixels, independent of inventory icons.
export type Hold = {
  angle: number;
  reach?: number;
  tail?: number;
  thickness?: number;
  maxLeft?: number;
  maxRight?: number;
  maxDown?: number;
  maxUp?: number;
};
const cache = new Map<string, Run[]>();

// Project before scan conversion, keeping every diagonal hard-edged even on tiny icons.
function raster(
  paths: Path[],
  f: Forge,
  scale: number,
  size: number,
  angle: number,
  stone: string,
  socket?: { x: number; y: number },
  hold?: Hold,
) {
  if (hold) angle = hold.angle;
  let x0 = 0,
    x1 = 0,
    y0 = 0,
    y1 = 0;
  let forward = 1,
    back = 1;
  if (hold?.reach || hold?.tail) {
    let up = 1,
      down = 1,
      tip = 0;
    for (const { points } of paths)
      for (let j = 1; j < points.length; j += 2) {
        if (-points[j] > up) {
          up = -points[j];
          tip = points[j - 1];
        }
        down = Math.max(down, points[j]);
      }
    if (hold.reach) {
      // Pivot a curved blade around the wrist so its point lands beside the boot.
      const offset =
        Math.abs(angle) === Math.PI ? tip * (hold.thickness ?? 1) : 0;
      const axis = Math.sqrt(Math.max(1, hold.reach ** 2 - offset ** 2));
      angle -= Math.atan2(offset, axis);
      forward = axis / up;
    }
    if (hold.tail) back = hold.tail / down;
  }
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  for (const { points: p, stroke: w } of paths) {
    for (let i = 0; i < p.length; i += 2) {
      const u = p[i] * (hold?.thickness ?? 1);
      const v = p[i + 1] * (p[i + 1] < 0 ? forward : back);
      const x = u * cos - v * sin,
        y = u * sin + v * cos;
      p[i] = x;
      p[i + 1] = y;
      x0 = Math.min(x0, x - w / 2);
      x1 = Math.max(x1, x + w / 2);
      y0 = Math.min(y0, y - w / 2);
      y1 = Math.max(y1, y + w / 2);
    }
  }
  const pad = f.glow ? 0.09 : 0.055;
  const stroke = Math.max(1, Math.round(size ? size / 65 : 0.8 * scale));
  const halo = f.glow ? stroke * 3 : stroke;
  const margin = halo / scale,
    shield = family(f.model) === "shield",
    blade = family(f.model) === "blade" && angle > Math.PI / 2;
  const dx = size
    ? (size * (1 - 2 * pad)) / Math.max(x1 - x0, y1 - y0)
    : hold
      ? scale *
        Math.min(
          1,
          (margin - (hold.maxLeft ?? 44)) / x0,
          ((hold.maxRight ?? 45) - margin) / x1,
        )
      : scale *
        Math.min(
          1,
          (margin - (shield ? 16 : 18)) / x0,
          ((shield ? 16 : blade ? 58 : 17) - margin) / x1,
        );
  const dy = size
    ? dx
    : hold
      ? scale *
        Math.min(
          1,
          ((hold.maxDown ?? 60) - margin) / y1,
          (margin - (hold.maxUp ?? 46)) / y0,
        )
      : scale *
        Math.min(
          1,
          (margin - (shield ? 19 : 62)) / y0,
          ((shield ? 19 : f.model === "shortbow" ? 24 : 32) - margin) / y1,
        );
  const left = size ? 0 : Math.floor(x0 * dx) - halo,
    top = size ? 0 : Math.floor(y0 * dy) - halo;
  const w = size || Math.ceil(x1 * dx) - left + halo,
    h = size || Math.ceil(y1 * dy) - top + halo;
  const ox = size ? (size - (x1 + x0) * dx) / 2 : -left,
    oy = size ? (size - (y1 + y0) * dy) / 2 : -top;
  const cells = new Array<string>(w * h);
  for (const { c, points: p, stroke: weight } of paths) {
    let lo = h,
      hi = 0;
    for (let i = 0; i < p.length; i += 2) {
      p[i] = p[i] * dx + ox;
      p[i + 1] = p[i + 1] * dy + oy;
      lo = Math.min(lo, p[i + 1]);
      hi = Math.max(hi, p[i + 1]);
    }
    if (weight) {
      const d = Math.max(1, Math.round(weight * Math.min(dx, dy)));
      for (let i = 2; i < p.length; i += 2) {
        const x = p[i - 2],
          y = p[i - 1],
          a = p[i] - x,
          b = p[i + 1] - y;
        const steps = Math.max(
          1,
          Math.ceil(Math.max(Math.abs(a), Math.abs(b))),
        );
        for (let j = 0; j <= steps; j++) {
          const l = Math.round(x + (j * a) / steps - d / 2),
            t = Math.round(y + (j * b) / steps - d / 2);
          for (let k = t; k < t + d; k++)
            cells.fill(c, k * w + l, k * w + l + d);
        }
      }
      continue;
    }
    const cuts: number[] = [];
    for (let y = Math.floor(lo); y < hi; y++) {
      cuts.length = 0;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        if (p[i + 1] > y + 0.5 === p[j + 1] > y + 0.5) continue;
        cuts.push(
          Math.round(
            p[i] +
              ((p[j] - p[i]) * (y + 0.5 - p[i + 1])) / (p[j + 1] - p[i + 1]),
          ),
        );
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i < cuts.length; i += 2)
        cells.fill(c, y * w + cuts[i], y * w + cuts[i + 1]);
    }
  }
  // Apply wear inside the silhouette and propagate the outline from its edge.
  const dist = new Uint16Array(w * h);
  let state = f.seed;
  const rand = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const scratch = Math.max(1, Math.round(Math.min(dx, dy) * 0.44));
  // Pixel-wide bevel. Group colour changes at the rim instead of scattering
  // noise over every surface. The outline is grown after the relief pass.
  const penumbra = new Map<string, string>(),
    rim = new Map<string, string>();
  const step = Math.max(1, Math.round(stroke * 0.68));
  const toned = new Map<string, string>();
  const wear = [0.41, 0.2, 0, 0.06, 0.12][f.condition];
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (!c) {
      dist[i] = 1 + Math.min(dist[i - 1] ?? 255, dist[i - w] ?? 255);
      continue;
    }
    if (wear && c !== ink && c !== stone) {
      if (!toned.has(c))
        toned.set(c, tint(c, f.condition < 2 ? "#75382b" : "#fff7dd", wear));
      cells[i] = toned.get(c)!;
    }
    // Short, broken specular streaks on polished materials, never outside the silhouette.
    if (f.condition > 2 && c !== ink && c !== stone) {
      const stripe =
        ((i % w) * 2 + Math.floor(i / w) * 3) % Math.max(14, stroke * 22);
      if (
        stripe < stroke * (f.condition === 4 ? 4 : 2) &&
        (cells[i - step] !== c || f.condition === 4)
      ) {
        cells[i] = tint(c, "#fff9e8", f.condition === 4 ? 0.38 : 0.22);
      }
    }
    if (c !== ink && (size === 0 || size > 64)) {
      const down = i + step * w;
      const pixel = cells[i];
      if (!cells[down] || !cells[i + step]) {
        if (!penumbra.has(pixel)) penumbra.set(pixel, tint(pixel, ink, 0.42));
        cells[i] = penumbra.get(pixel)!;
      } else if (!cells[i - step * w] && cells[i + w]) {
        if (!rim.has(pixel)) rim.set(pixel, tint(pixel, "#fff3cf", 0.28));
        cells[i] = rim.get(pixel)!;
      }
    }
    if (
      f.condition < 2 &&
      c !== stone &&
      rand() < (0.024 * (2 - f.condition)) / (scratch * scratch)
    ) {
      for (let j = 0; j < scratch * 3; j++) {
        const t = i - j + Math.floor(j / 2) * w;
        if (cells[t] && cells[t] !== stone)
          cells[t] = j < scratch ? "#e59d5a" : "#492433";
      }
    }
  }
  const glow = tint(stone, "#ffffff", 0.15);
  for (let i = cells.length - 1; i >= 0; i--) {
    if (dist[i] === 0) continue;
    const d = (dist[i] = Math.min(
      dist[i],
      1 + (dist[i + 1] ?? 255),
      1 + (dist[i + w] ?? 255),
    ));
    if (d <= stroke) cells[i] = ink;
    else if (d <= halo) cells[i] = glow + (d <= stroke * 2 ? "60" : "22");
  }
  // A specular highlight can cover the entire stone when reduced to inventory size.
  if (size && socket) {
    const x = Math.floor((socket.x * cos - socket.y * sin) * dx + ox);
    const y = Math.floor((socket.x * sin + socket.y * cos) * dy + oy);
    cells[y * w + x] = stone;
  }
  const runs: Run[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w;) {
      const c = cells[y * w + x],
        start = x++;
      while (x < w && cells[y * w + x] === c) x++;
      if (c) runs.push([c, left + start, top + y, x - start]);
    }
  return runs;
}

function design(f: Forge, grade: number, icon: boolean, lowered: boolean) {
  const {
    model: id,
    curve: q,
    width,
    length,
    guard: g,
    grip,
    pommel: b,
    color,
  } = f;
  const paths: Path[] = [];
  let socket: { x: number; y: number; area: number } | undefined;
  const p = (c: string, ...points: number[]) =>
    paths.push({ c, points, stroke: 0 });
  const line = (c: string, stroke: number, ...points: number[]) =>
    paths.push({ c, points, stroke });
  const rect = (c: string, x: number, y: number, w: number, h: number) =>
    p(c, x, y, x + w, y, x + w, y + h, x, y + h);
  function oval(c: string, x: number, y: number, w: number, h = w, n = 16) {
    const points: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n;
      points.push(x + Math.sin(a) * w, y - Math.cos(a) * h);
    }
    p(c, ...points);
  }
  const group = family(id);
  const armorGroup = ["light", "medium", "heavy"].includes(group);
  const weapon = !armorGroup && group !== "shield";
  const m =
      weapon && f.material === "bronze"
        ? ramp("291923 633337 9e5441 d39472 f5dac5")
        : weapon && f.material === "bone"
          ? ramp("29202d 685053 ab9183 ded0b8 fcf9ed")
          : alloys[f.material],
    a = [
      tint(color, ink, 0.78),
      tint(color, ink, 0.4),
      color,
      tint(color, "#fffde4", 0.45),
      tint(color, "#ffffff", 0.86),
    ];
  const stone = rarityGem[(Object.keys(rarities) as Rarity[])[grade]];
  const jewel = [
    tint(stone, ink, 0.76),
    tint(stone, ink, 0.42),
    stone,
    tint(stone, "#ffffff", 0.38),
    tint(stone, "#ffffff", 0.89),
  ];
  const t = weapon
    ? fittings[grade]
    : [
        ramp("211c28 3b3440 615d60 918981 bbb3a6"),
        ramp("242334 494a52 89878c c0c0ba e7e7e1"),
        alloys.silver,
        ramp("42252d 865028 c99749 ebc37a fff2be"),
        alloys.gold,
        ramp("130f1f 342234 633446 c36565 ffa688"),
      ][grade];
  const wood = alloys.wood,
    hide = alloys.leather;
  const sides = [-1, 1];
  function gem(x: number, y: number, w: number, h = w, c = a, n = 6) {
    if (grade === 0 && c === a) {
      // Low tier hardware uses domed metal rivets, without gemstone facets.
      oval(ink, x, y, w + 0.4, h + 0.4, n);
      oval(t[1], x, y, w, h, n);
      oval(t[2], x - w * 0.1, y - h * 0.16, w * 0.82, h * 0.72, n);
      oval(t[3], x - w * 0.24, y - h * 0.37, w * 0.48, h * 0.24, n);
      return;
    }
    if (c === a) c = jewel;
    if (c === jewel && grade && w * h > (socket?.area ?? 0))
      socket = { x, y, area: w * h };
    oval(ink, x, y, w + 0.5, h + 0.5, n);
    oval(c[0], x, y, w, h, n);
    oval(c[2], x - w * 0.1, y - h * 0.13, w * 0.85, h * 0.81, n);
    p(
      c[3],
      x - w * 0.76,
      y,
      x,
      y - h * 0.94,
      x + w * 0.35,
      y - h * 0.2,
      x,
      y + h * 0.34,
    );
    p(
      c[1],
      x,
      y + h * 0.34,
      x + w * 0.35,
      y - h * 0.2,
      x + w * 0.6,
      y + h * 0.35,
      x,
      y + h * 0.81,
    );
    oval(c[4], x - w * 0.3, y - h * 0.31, w * 0.24, h * 0.27, 4);
  }
  // Lay each inscription on the actual surface. Engraving and cultural
  // ornaments are separate, so changing the motif never adds extra runes.
  const count = f.runes ?? 0;
  let runeSite: (i: number, u: number) => [number, number, number] = (_, u) => [
    0,
    -8 - u * 8,
    0.88,
  ];
  function engrave() {
    const signs = [
      [-0.62, 0.45, 0, -1, 0.62, 0.45, 0, 0.98, -0.62, 0.45],
      [0, 1, 0, -1, 0.74, -0.32, -0.6, 0.46],
      [-0.65, -0.95, 0, -0.25, 0.65, -0.95, 0, -0.25, 0, 1],
      [-0.65, 0.95, -0.65, -0.85, 0.65, 0.85, 0.65, -0.95],
      [0, 1, 0, -1, -0.72, -0.3, 0, -1, 0.72, -0.3],
      [0.56, -1, -0.66, 0, 0.55, 0, -0.55, 1],
    ];
    for (let i = 0; i < count; i++) {
      const [x, y, r] = runeSite(i, (i + 0.5) / count);
      oval(ink, x, y, 1.12 * r, 1.4 * r, 6);
      const points = signs[(f.seed + i) % signs.length].map(
        (v, n) => v * r + (n % 2 ? y : x),
      );
      line(f.glow ? jewel[3] : t[4], Math.max(0.4, r * 0.32), ...points);
    }
  }
  function mark(x: number, y: number, r: number) {
    if (f.motif === "runes" && f.runes !== undefined) return;
    const c = f.glow ? jewel[4] : t[4];
    function glyph(color: string, ...points: number[]) {
      line(
        color,
        Math.max(0.4, r * 0.2),
        ...points.map((v, i) => v * r + (i % 2 ? y : x)),
      );
    }
    switch (f.motif) {
      case "none":
        return;
      case "runes":
        glyph(c, 0, 1, 0, -1, 0.7, -0.4, -0.7, 0.55, -0.7, -0.35);
        break;
      case "stars":
        for (const s of sides)
          p(
            c,
            x,
            y - r * s,
            x + r * 0.23,
            y - r * 0.22 * s,
            x + r,
            y,
            x - r,
            y,
            x - r * 0.23,
            y - r * 0.22 * s,
          );
        break;
      case "skull":
        oval(c, x, y - r * 0.2, r * 0.88, r * 0.76);
        rect(c, x - r * 0.5, y, r, r * 0.86);
        for (const s of sides) oval(ink, x + s * r * 0.38, y, r * 0.2);
        break;
      case "flame":
        glyph(
          c,
          -0.1,
          0.9,
          -0.85,
          0.25,
          -0.4,
          -0.54,
          -0.22,
          0.13,
          0.43,
          -1,
          0.83,
          0.3,
          -0.1,
          0.9,
          0.16,
          0.22,
        );
        break;
      case "dragon":
        glyph(
          c,
          -0.9,
          0.2,
          -0.33,
          -0.43,
          -0.64,
          -0.97,
          0.41,
          -0.38,
          0.9,
          0.64,
          0.1,
          0.36,
          -0.39,
          0.93,
          0.1,
          0.06,
          -0.9,
          0.2,
        );
        break;
      case "leaves":
        glyph(
          c,
          -0.7,
          1,
          0.7,
          -1,
          0.75,
          -0.16,
          0.22,
          0.46,
          -0.47,
          0.66,
          -0.56,
          -0.1,
          0.7,
          -1,
        );
        break;
      case "studs":
        for (const s of sides) gem(x + s * r * 0.57, y, r * 0.33, r * 0.33, t);
    }
  }
  function band(y: number, w: number, h = 1.6, c = t) {
    rect(ink, -w - 0.22, y - h / 2 - 0.28, 2 * w + 0.44, h + 0.56);
    rect(c[1], -w, y - h / 2, w * 2, h);
    rect(c[2], -w, y - h / 2, w * 1.65, h * 0.78);
    rect(c[4], -w * 0.7, y - h / 2, w * 0.5, h * 0.78);
    rect(c[3], w * 0.68, y - h / 2, w * 0.32, h * 0.44);
  }
  function handle(top = -6, end = 7, w = 1.8, bottom = end, shaft = wood) {
    rect(shaft[0], -w, top, w * 2, bottom - top);
    rect(shaft[2], -w, top, w * 1.55, bottom - top);
    rect(shaft[3], -w * 0.7, top, w * 0.42, bottom - top);
    const wrap =
      grade < 3 || grip === 0
        ? [
            hide[0],
            tint(hide[1], a[1], 0.38),
            hide[2],
            tint(hide[3], a[2], 0.55),
            hide[4],
          ]
        : a;
    rect(wrap[1], -w - 0.15, -5, w * 2 + 0.3, end + 5);
    for (let i = -5; i < end - 0.5; i += 2.6 - 0.23 * grip) {
      line(wrap[0], 0.72, -w, i, w, i + 1);
      line(wrap[grip === 5 ? 4 : 3], 0.53, -w, i + 0.6, 0, i + 1.1);
      if (grip === 3 || grip === 4) line(t[2], 0.54, -w, i + 1.6, w, i + 0.5);
    }
    for (const y of [-5, end]) band(y, w + 0.47);
    if (bottom > end) band(bottom - 1, w + 0.34, 2);
    if (b === 0 || id === "longbow" || id === "shortbow") return;
    if (grade < 3 && b < 3) {
      band(bottom + 1.25, b === 1 ? 2.45 : 2.9, b === 1 ? 1.9 : 2.6);
      return;
    }
    if (b === 4) {
      oval(t[3], 0, bottom + 2, 3.2);
      oval(ink, 0, bottom + 2, 1.9);
      line(a[2], 1.6, 1, bottom + 4, 3, bottom + 6, 3, bottom + 9);
    } else
      gem(
        0,
        bottom + 1.5,
        1.9 + 0.3 * b,
        b === 3 ? 4.6 : 2.55,
        b === 1 ? t : a,
        [4, 8, 6, 4, 8, 5][b],
      );
  }

  function shield() {
    const small = id === "buckler";
    const w = (small ? 7 : id === "kite" ? 10 : 11) + width * 0.87;
    const h = (small ? 7 : id === "roundshield" ? 11 : 14) + length * 0.87;
    const y = 0;
    runeSite = (_, u) => {
      const theta = (u - 0.5) * Math.PI * 1.04;
      return [
        Math.sin(theta) * w * 0.67,
        y - Math.cos(theta) * h * 0.65,
        Math.min(1.37, w * 0.11),
      ];
    };
    function face(c: string, inset: number, offset = 0) {
      const u = w - inset,
        v = h - inset;
      const shape = (...coords: number[]) =>
        p(c, ...coords.map((z, i) => (i % 2 ? z * v + y : z * u + offset)));
      switch (id) {
        case "buckler":
        case "roundshield":
          oval(c, offset, y, u, v, 24 - q * 4);
          break;
        case "tower":
          shape(
            -1,
            -0.84,
            -0.8,
            -1,
            0.8,
            -1,
            1,
            -0.84,
            1,
            0.82,
            0.8,
            0.99 - q * 0.046,
            0,
            1,
            -0.8,
            0.99 - q * 0.046,
            -1,
            0.82,
          );
          break;
        case "kite":
          shape(
            0,
            -1,
            0.69,
            -0.83,
            1,
            -0.44,
            0.86,
            0.06,
            0,
            1 + q * 0.05,
            -0.86,
            0.06,
            -1,
            -0.44,
            -0.69,
            -0.83,
          );
          break;
        case "heater":
          shape(
            -1,
            -1,
            0,
            -0.96 + q * 0.08,
            1,
            -1,
            0.94,
            0,
            0.65,
            0.52,
            0,
            1,
            -0.65,
            0.52,
            -0.94,
            0,
          );
          break;
        default:
          shape(
            -1,
            -0.7,
            0,
            -1,
            1,
            -0.7,
            0.89,
            0.24,
            0.53,
            0.62,
            0,
            1 + q * 0.06,
            -0.53,
            0.62,
            -0.89,
            0.24,
          );
      }
    }
    face(m[0], 0, 1.12);
    face(m[4], 0);
    face(m[2], 0.85);
    face(t[2], 1.53);
    face(ink, 2 + g * 0.18);
    face(m[1], 2.65 + g * 0.24);
    {
      const k = w * 0.51,
        l = h * 0.46;
      p(m[2], -k, y - l, 0, y - l * 1.35, 0, y + l * 1.35, -k, y + l * 0.4);
      p(
        a[2],
        -k,
        y - l,
        0,
        y - l * 0.28,
        k,
        y - l,
        k,
        y - l * 0.38,
        0,
        y + l * 0.58,
        -k,
        y - l * 0.38,
      );
      for (const s of sides) {
        if (id === "tower" || id === "heater" || id === "shield") {
          line(
            m[3],
            0.72,
            s * k,
            y - l,
            s * k * 0.89,
            y + l * 0.32,
            0,
            y + l * 1.39,
          );
          line(t[2], 0.85, s * k * 0.78, y - l * 0.18, 0, y + l * 0.54);
        }
        for (const z of sides)
          gem(
            s * k,
            y + z * l * 0.77,
            0.66 + grip * 0.095,
            0.76 + grip * 0.1,
            t,
            6,
          );
      }
    }
    const r = Math.min(w * (0.32 + b * 0.039), 3.8 + b * 0.49);
    if (grade === 4)
      for (const s of sides) {
        p(t[1], 0, y, s * r * 2.35, y - r * 1.7, s * r * 1.6, y, 0, y + r);
        line(t[4], 0.8, 0, y, s * r * 2.35, y - r * 1.7);
      }
    gem(0, y, r, r, t, b % 2 ? 4 : 10);
    gem(0, y, r * 0.76, r * 0.76, a, grip + 4);
    mark(0, y + h * 0.53, Math.min(r * 0.5, h * 0.18));
  }

  function armor() {
    const mail = ["chainshirt", "chain", "ring", "scale"].includes(id);
    const plate = ["breastplate", "plate", "halfplate"].includes(id);
    const heavy = ["plate", "chain", "splint", "ring"].includes(id);
    const w = 10 + width,
      h = 8 + length;
    runeSite = (_, u) => [
      (u - 0.5) * w * 1.21,
      2.4 - Math.abs(u - 0.5) * 2,
      Math.min(1.14, (w * 0.4) / count),
    ];
    const shoulder = heavy ? 6 : plate ? 4 : 2;
    const hem = heavy ? 6 : 3;
    for (const s of sides) {
      const e = s * w;
      p(
        m[0],
        0,
        -h,
        e * 0.54,
        -h - 3,
        e,
        -h,
        e + s * shoulder,
        -h + 6,
        e * 0.7,
        6,
        e * 0.96,
        h + hem,
        0,
        h + hem + q,
      );
      p(
        m[s === 1 ? 1 : 2],
        0,
        -h,
        e * 0.54,
        -h - 3,
        e,
        -h,
        e * 0.68,
        5,
        e * 0.88,
        h + hem - 1,
        0,
        h + hem + q - 1,
      );
      line(t[2], 1.1, e * 0.87, h + hem - 1, 0, h + hem + q - 1);
    }
    if (mail || id === "studded" || id === "padded") {
      const step =
        id === "scale" || id === "ring" ? 3.8 : id === "studded" ? 4.4 : 2.6;
      for (let j = 0; j < Math.floor((2 * h + hem - 2) / step); j++) {
        const y = -h + 1 + step * j;
        for (
          let x = -w * 0.62 + ((j % 2) * step) / 2;
          x <= w * 0.62;
          x += step
        ) {
          if (id === "studded") gem(x, y, 0.75, 0.75, t);
          else if (id === "padded")
            line(m[1], 0.76, x - step / 2, y, x, y + step / 2, x + step / 2, y);
          else if (id === "scale") {
            p(
              m[0],
              x - 2,
              y,
              x + 2,
              y,
              x + 1.6,
              y + 3,
              x,
              y + 4.5,
              x - 1.6,
              y + 3,
            );
            p(
              m[x < 0 ? 3 : 2],
              x - 1.7,
              y,
              x + 1.7,
              y,
              x + 1.2,
              y + 2.6,
              x,
              y + 3.46,
              x - 1.2,
              y + 2.6,
            );
          } else {
            oval(m[0], x, y, step * 0.57);
            oval(m[x < 0 ? 3 : 2], x, y - 0.35, step * 0.4);
            oval(m[0], x + 0.2, y, step * 0.22);
          }
        }
      }
    }
    for (const s of sides) {
      const e = s * w;
      if (plate) {
        p(
          m[s === 1 ? 2 : 3],
          0,
          -h,
          e * 0.76,
          -h,
          e * 0.82,
          -3,
          e * 0.64,
          0,
          0,
          3,
        );
        p(
          m[s === 1 ? 1 : 2],
          0,
          -h * 0.32,
          e * 0.74,
          -h * 0.57,
          e * 0.64,
          0,
          0,
          3,
        );
        line(m[4], 0.82, 0, -h, 0, 2, e * 0.56, -0.44);
        line(t[2], 1.45, e * 0.76, -h + 1, e * 0.49, -3, 0, 0.5);
      } else if (id === "splint")
        for (let i = 1; i <= 3; i++) {
          const u = s * i * w * 0.21;
          rect(m[0], u - 1.4, -h, 2.8, h * 2 + hem - 2);
          rect(m[2], u - 1.2, -h, 2, h * 2 + hem - 3);
          line(m[4], 0.64, u - 1, -h, u - 1, h + hem - 3);
        }
      const x = e + s * shoulder;
      if (grade >= 4 && (!f.theme || f.theme === "classic")) {
        const tip = x + s * 2,
          top = -h - (grade === 4 ? 8 : 5);
        p(
          m[0],
          e * 0.46,
          -h + 1,
          tip,
          top,
          x - s * 3,
          -h + 1,
          tip,
          -h - 1,
          x,
          -h + 6,
        );
        p(t[2], e * 0.5, -h + 1, tip, top, e, -h + 1);
        line(t[4], 0.86, e * 0.5, -h + 1, tip, top);
        if (grade === 5) gem(e * 0.82, -h - 6, 1.1, 2, jewel, 4);
      }
      if (id !== "leather" && id !== "breastplate") {
        const fur = id === "hide";
        const c = fur ? alloys.bone : m;
        const n = id === "plate" ? 3 : id === "halfplate" ? 2 : 1;
        for (let i = n - 1; i >= 0; i--) {
          const y = -h + i * 3;
          p(
            c[0],
            e * 0.5,
            y - 2,
            e,
            y - 3,
            x,
            y + 2,
            x,
            y + 7,
            e * 0.56,
            y + 4,
          );
          p(
            c[s === 1 ? 2 : 3],
            e * 0.5,
            y - 2,
            e,
            y - 3,
            x,
            y + 2,
            x,
            y + 5,
            e * 0.56,
            y + 3,
          );
          line(c[4], 0.95, e * 0.5, y - 2, e, y - 3, x, y + 2);
          p(c[1], x, y + 2, x, y + 5, e * 0.88, y + 4, e, y - 1);
          line(t[2], 0.78, x, y + 5, e * 0.63, y + 3);
          gem(e * 0.8, y + 0.41, 0.77, 0.77, t);
          if (fur)
            for (let k = 0; k < 4; k++) {
              const l = e * 0.5 + k * s * 2.35;
              p(
                c[3],
                l,
                y + 1,
                l + s * 3,
                y + 1,
                l + s * 2,
                y + 7 + (k % 2) * 2,
              );
            }
        }
      }
      line(
        t[3],
        1 + g * 0.19,
        e * 0.47,
        -h - 3,
        e * 0.35,
        -h + 1,
        0,
        -h + 4 + q * 0.42,
      );
      p(
        ink,
        0,
        -h - 3,
        e * 0.39,
        -h - 3,
        e * 0.3,
        -h + 1,
        0,
        -h + 3 + q * 0.42,
      );
    }
    for (const s of sides) {
      if (!mail && id !== "splint") {
        const x = s * w * 0.7;
        line(m[1], 1.12, x, -2, x * 0.81, 4);
        if (id === "leather" || id === "hide") {
          for (const y of [-2, 1.3]) {
            line(m[3], 0.91, 0, y + 1, x * 0.71, y - 1);
            oval(t[3], x * 0.71, y - 1, 0.54);
          }
        }
        p(m[1], 0, 7, x, 8, x * 1.22, h + hem - 1, x * 0.16, h + hem - 2);
        p(
          m[s === -1 ? 3 : 2],
          x * 0.22,
          8,
          x * 0.58,
          8,
          x * 0.73,
          h + hem - 1,
          x * 0.37,
          h + hem - 1,
        );
        line(t[2], 0.78, x * 0.2, h + hem - 2, x * 1.16, h + hem - 2);
      }
    }
    if (!plate) {
      line(hide[1], 2.1, w * 0.54, -h + 1, -w * 0.58, 5);
      line(hide[3], 0.68, w * 0.51, -h + 1, -w * 0.61, 5);
      gem(-w * 0.26, 1, 1.28, 1.5, t, 4);
    }
    band(6, w * 0.79, 3.5 + grip * 0.39, hide);
    gem(0, 6, 2.56 + b * 0.23, 2.1, t, 4 + b);
    gem(0, -h + 5 + q * 0.42, 2.45, 2.68, a, 4 + grip);
    if (grade >= 2) {
      for (const s of sides) mark(s * w * 0.36, -h + 6.6, 1.56);
    } else mark(0, -h + 5, 1.5);
    embellishArmor(f, grade, { p, line, oval, gem, m, t, a, jewel, ink });
  }

  const angle = viewAngle(id, icon, lowered);
  if (group === "shield") {
    shield();
    embellish(f, grade, { p, line, oval, gem, m, t, a, jewel, ink });
  } else if (armorGroup) armor();
  else {
    const d: Smith = {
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
      wood,
      hide,
      sides,
      runeSite,
    };
    if (group === "blade") emberBlades(d);
    else if (group === "bow" || group === "crossbow") emberBows(d);
    else if (group === "magic" || group === "special") emberRelics(d);
    else emberHeavy(d);
    runeSite = d.runeSite;
  }
  if (count) engrave();
  if (icon && (group === "pole" || id === "staff" || id === "longbow")) {
    for (const { points } of paths)
      for (let i = 0; i < points.length; i += 2) points[i] *= 1.34;
    if (socket) socket.x *= 1.34;
  }
  return { paths, angle, socket };
}

const bigCache = new Map<string, Run[]>();
function draw(
  ctx: CanvasRenderingContext2D,
  item: Item,
  x: number,
  y: number,
  scale: number,
  size = 0,
  lowered: boolean | Hold = false,
) {
  const f = forgeFor(item),
    grade = Object.keys(rarities).indexOf(rarity(item));
  const key = JSON.stringify([f, grade, scale, size, lowered]);
  const small = size > 0 && size <= 64;
  const store = small ? cache : bigCache;
  let runs = store.get(key);
  if (!runs) {
    const { paths, angle, socket } = design(
      f,
      grade,
      size > 0,
      lowered === true,
    );
    runs = raster(
      paths,
      f,
      scale,
      size,
      angle,
      rarityGem[rarity(item)],
      socket,
      typeof lowered === "object" ? lowered : undefined,
    );
    if (store.size >= (small ? 48 : 4))
      store.delete(store.keys().next().value!);
    store.set(key, runs);
  }
  ctx.save();
  x = Math.round(x);
  y = Math.round(y);
  for (const [color, l, t, w] of runs) {
    ctx.fillStyle = color;
    ctx.fillRect(x + l, y + t, w, 1);
  }
  ctx.restore();
  return runs;
}
export function drawWeapon(
  ctx: CanvasRenderingContext2D,
  item: Item,
  x: number,
  y: number,
  scale: number,
  lowered: boolean | Hold = false,
) {
  const id = forgeFor(item).model;
  // Rest the orb or book on the palm, keeping the inset clear of the fingers.
  if (id === "orb" || id === "grimoire") y -= 5 * scale;
  const runs = draw(ctx, item, x, y, scale, 0, lowered);
  if (typeof lowered === "object") {
    const { angle, reach } = lowered;
    const dx = Math.sin(angle),
      dy = -Math.cos(angle);
    const target =
      scale * (reach ? reach * 0.76 : family(id) === "bow" ? 22 : 16);
    let best = Infinity,
      px = 0,
      py = 0;
    for (const [col, l, t, w] of runs) {
      if (col.length !== 7) continue;
      const u = Math.max(l + 0.5, Math.min(l + w - 0.5, dx * target));
      const score = (u - dx * target) ** 2 + (t - dy * target) ** 2;
      if (score < best) {
        best = score;
        px = u;
        py = t;
      }
    }
    const tail =
      family(id) === "pole"
        ? runs.find(([col]) => col.length === 7)
        : undefined;
    return {
      x: (x + px) / scale,
      y: (y + py) / scale,
      pennon: tail && {
        x: (tail[1] + tail[3] / 2) / scale,
        y: tail[2] / scale,
      },
    };
  }
  if (lowered && family(id) === "blade") {
    // Locate the ridge of the lowered blade, not the top of its guard.
    const reach = runs.reduce((max, [, l, , w]) => Math.max(max, l + w), 0);
    const along = Math.round(reach * 0.68);
    const cross = runs.filter(
      ([color, l, , w]) => color.length === 7 && l <= along && l + w > along,
    );
    if (cross.length) {
      const ridge = cross[Math.floor(cross.length / 2)];
      return { x: (x + along) / scale, y: (y + ridge[2]) / scale };
    }
  }
  // Pick a painted run in the upper third, even for curved blades and bows.
  const row = runs[0][2] * 0.7;
  const [, left, top, width] = runs.find(([, , t]) => t >= row) ?? runs[0];
  return { x: (x + left + width / 2) / scale, y: (y + top) / scale };
}
export const drawShield = drawWeapon;
export function drawIcon(
  ctx: CanvasRenderingContext2D,
  item: Item,
  size: number,
) {
  draw(ctx, item, 0, 0, 1, Math.round(size));
}
