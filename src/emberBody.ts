import { pixelTools } from "./pixelTools";
import { type Rig, ink, leather, gilt, mix } from "./emberRig";

// Wind bends the free edge while the folds remain fastened at the shoulder.
export function cloak(ctx: CanvasRenderingContext2D, s: Rig) {
  const { r, poly: p, line: l, shape: q } = pixelTools(ctx);
  const {
    top: y,
    wind,
    fabric: [a, b, c, d, e],
    near,
    far,
  } = s;
  const long = s.mage || s.priest || s.theme === "necro",
    short = s.scout || s.theme === "pirate" || s.theme === "barbarian";
  const x = (s.pole ? 6 : long ? 22 : short ? 10 : 15) + wind,
    h =
      Math.max(
        y + 37,
        s.pole ? 70 : long ? 96 : short ? 69 : s.theme === "dwarf" ? 73 : s.theme === "imperial" ? 91 : 84,
      ) + wind;
  const u = near - 3;
  ctx.save();
  if (s.pole || s.drawBow || (s.planted && !s.side) || s.low) {
    ctx.translate(2 * s.bodyX, 0);
    ctx.scale(-1, 1);
  }
  q(
    a,
    49,
    y - 3,
    far,
    y + 2,
    far + 1,
    60,
    far - 5,
    h - 3,
    52,
    h - 8,
    u - 5,
    h + 2,
    u - 7,
    h - 3,
    x + 8,
    h + 1,
    x + 10,
    h - 4,
    x,
    h - 1,
    x + 5,
    h - 8,
    x + 4,
    h - 16,
    u - 8,
    y + 12,
    u,
    y + 4,
  );
  p(
    b,
    50,
    y - 2,
    u + 1,
    y + 5,
    u - 7,
    y + 16,
    x + 6,
    h - 13,
    x + 2,
    h - 3,
    x + 12,
    h - 7,
    x + 10,
    h - 1,
    u - 4,
    h - 9,
    u - 6,
    h - 2,
    46,
    h - 12,
  );
  p(c, u, y + 6, u - 6, y + 14, x + 7, h - 17, x + 5, h - 8, u - 8, h - 16, u - 4, y + 24, u + 3, y + 10);
  p(a, u + 1, y + 11, u - 3, y + 23, x + 11, h - 6, u - 4, h - 16, u + 1, h - 6, 43, h - 12);
  p(c, 43, y + 1, near - 2, y + 7, near - 11, y + 20, near - 9, y + 13, near - 5, y + 7);
  l(d, 44, y + 1, u, y + 6, u - 8, y + 15, u - 11, y + 22);
  l(e, u - 1, y + 7, u - 4, y + 11);
  l(c, x + 3, h - 4, x + 12, h - 8, x + 11, h - 2);
  // Long folds travelling at different angles break up the backlit silhouette.
  p(mix(b, c, 0.38), u - 2, y + 13, x + 8, h - 12, x + 11, h - 11, u - 3, y + 22);
  l(d, u - 4, y + 12, x + 7, h - 17, x + 5, h - 10);
  l(b, x + 10, h - 13, x + 14, h - 16, x + 12, h - 10);
  l(c, x + 16, h - 9, u - 1, h - 16, u - 3, h - 8);
  if (s.hot) {
    l("793435", u - 2, y + 7, u - 4, y + 12, u - 7, y + 16);
    l("cf7236", u - 2, y + 7, u - 4, y + 11);
    p(a, u + 1, h - 18, u + 4, h - 16, x + 7, h - 2, x + 18, h - 4);
  }
  if (s.theme === "imperial" || s.grade > 2 || s.priest) {
    l(gilt[2], x + 1, h - 2, x + 10, h - 5, x + 9, h, x + 20, h - 6);
    l(gilt[3], x + 2, h - 3, x + 6, h - 5);
  }
  if (long) {
    p(a, u - 1, y + 9, u - 12, y + 26, u - 11, y + 35, u - 7, y + 29, u - 5, y + 41);
    l(b, u - 10, y + 28, u - 12, y + 35, u - 10, y + 43);
    r(c, u - 11, y + 38, 1, 3);
  } else if (!["dwarf", "orc", "barbarian"].includes(s.theme)) {
    const z = wind * 2;
    q(
      b,
      49,
      y - 4,
      u,
      y - 3,
      u - 8,
      y + 1,
      19,
      y + 1 + z,
      9,
      y + 7 + z,
      20,
      y + 4 + z,
      u - 7,
      y + 6,
      u + 1,
      y + 1,
      48,
      y,
    );
    p(
      d,
      47,
      y - 3,
      u,
      y - 2,
      u - 7,
      y + 3,
      19,
      y + 2 + z,
      13,
      y + 5 + z,
      21,
      y + 3 + z,
      u - 6,
      y + 5,
      u + 2,
      y,
      48,
      y - 1,
    );
    l(e, u + 4, y - 3, u, y - 2, u - 4, y + 1);
  }
  ctx.restore();
  if (s.planted && !s.side && !s.shield) {
    // Empty scabbard, suspended from the opposite hip.
    const u = s.bodyX + s.hip,
      v = s.belt + 3;
    q(leather[0], u - 3, v, u + 2, v - 3, u + 21, v + 25, u + 20, v + 29, u + 17, v + 28);
    l(leather[2], u, v, u + 19, v + 26);
    l(s.metal[2], u + 17, v + 26, u + 20, v + 24);
    l(s.metal[3], u + 19, v + 27, u + 20, v + 27);
  }
  // Quiver and feathered arrows belong to the starting outfit only, or an equipped bow.
  if (s.kind === "bow" || (s.look?.weapon !== 0 && s.carried.some((id) => id.endsWith("bow")) && !s.bow)) {
    for (let i = 0; i < 3; i++) {
      const tx = near - 13 + i * 3,
        ty = y - 10 - i * 2;
      l(ink, near + i * 2, y + 7, tx, ty);
      l(gilt[2], near + 1 + i * 2, y + 7, tx + 1, ty);
      p(i === 1 ? e : "eadab3", tx - 2, ty - 3, tx + 1, ty - 2, tx + 3, ty + 3, tx, ty + 1);
      l(ink, tx - 1, ty - 3, tx + 2, ty + 2);
    }
    q(leather[1], near - 7, y - 3, near, y - 6, near + 6, y + 11, near + 1, y + 13);
    l(gilt[3], near - 6, y - 2, near, y - 5);
  }
}

export function legs(ctx: CanvasRenderingContext2D, s: Rig) {
  const { line: l, r, shape: q, poly: p } = pixelTools(ctx);
  const { bodyX: x, stance, belt: b, hip, build, solid } = s;
  for (const n of [false, true]) {
    const k = n ? -1 : 1,
      floor = n ? 100 : 101,
      ankle = x + stance * k + (n ? -2 : 1) + (s.high ? 2 : s.planted && !s.side ? -2 : 0);
    const knee = ankle + (n ? (s.high ? -2 : s.pole ? 1 : 0) : s.side || s.high ? 0 : 2),
      y = (n ? 79 : 77) + (s.dwarf ? 6 : s.short ? 2 : 0);
    const thigh = x + k * Math.round(hip * 0.58),
      w = 4 + build * 0.6 + Number(s.female) * 0.5 + Number(s.dwarf);
    const boot = solid && s.id !== "chain" && s.id !== "ring" ? s.material : leather;
    const [a, c, d, e, g] = boot.map((v) => (n ? v : mix(v, ink, 0.27)));
    const pants = s.fabric;
    q(
      "181422",
      thigh - w - 2,
      b + 4,
      thigh + w + 2,
      b + 3,
      knee + w,
      y - 4,
      knee + 3,
      y + 4,
      knee - 3,
      y + 4,
      knee - w - 1,
      y - 5,
    );
    p("352738", thigh - w, b + 6, thigh + w, b + 6, knee + 2, y - 2, knee - 3, y - 1, knee - w, y - 5);
    p(pants[1], thigh - w, b + 6, thigh + w - 1, b + 6, knee + 2, y - 6, knee - w + 1, y - 3);
    l(pants[2], knee - w, y - 7, knee + 1, y - 5, knee - w + 1, y - 4);
    l(ink, knee - w, y - 3, knee + 1, y - 5);
    if (s.id === "plate" || s.id === "splint") {
      p(c, thigh - w, b + 8, thigh + w - 1, b + 8, knee + 3, y - 4, knee - 3, y - 2);
      l(e, thigh - 2, b + 9, knee - 2, y - 5, knee + 1, y - 5);
    }
    // Heel planted, the farther foot points almost in profile.
    // The feet turn out from the planted heel. Keep greaves and knees unmirrored.
    const toe = ankle + (n ? 8 : 7);
    ctx.save();
    if (n) {
      ctx.translate(2 * ankle, 0);
      ctx.scale(-1, 1);
    }
    q(
      a,
      knee - 3,
      y - 1,
      knee + 4,
      y - 1,
      ankle + 2,
      floor - 7,
      ankle + 4,
      floor - 5,
      toe,
      floor - 3,
      toe + 1,
      floor,
      ankle - 4,
      floor,
      ankle - 4,
      floor - 5,
      ankle - 3,
      floor - 8,
      knee - 5,
      y + 6,
    );
    p(c, knee - 2, y + 1, knee + 3, y, ankle + 1, floor - 6, ankle - 3, floor - 6, knee - 4, y + 6);
    p(d, knee - 2, y + 2, knee + 1, y + 1, ankle, floor - 7, ankle - 2, floor - 6, knee - 3, y + 6);
    l(e, knee - 2, y + 3, knee - 3, y + 6, ankle - 2, floor - 8);
    l(a, knee - 4, y + 5, knee + 2, y + 4);
    l(d, knee - 4, y + 4, knee + 2, y + 3);
    p(c, ankle - 3, floor - 5, ankle + 2, floor - 6, toe - 1, floor - 3, toe, floor - 1, ankle - 3, floor - 1);
    p(d, ankle - 1, floor - 5, ankle + 2, floor - 5, toe - 1, floor - 2, ankle + 1, floor - 2);
    l(e, ankle + 2, floor - 4, toe - 2, floor - 3);
    l(a, ankle - 3, floor - 8, ankle + 2, floor - 7, ankle + 2, floor - 6);
    r(e, ankle - 2, floor - 7, 2);
    if (s.dwarf) {
      q(a, ankle - 5, floor - 10, ankle + 3, floor - 11, ankle + 4, floor - 8, ankle - 4, floor - 7);
      l(d, ankle - 4, floor - 9, ankle + 2, floor - 10);
      r(s.metal[3], ankle - 3, floor - 9, 2);
      l(c, ankle - 4, floor - 1, toe, floor - 1);
    }
    ctx.restore();
    if (solid) {
      q(a, knee - 5, y - 2, knee + 1, y - 5, knee + 4, y - 3, knee + 4, y + 1, knee - 1, y + 4, knee - 5, y + 1);
      p(c, knee - 4, y - 1, knee, y - 4, knee + 3, y - 2, knee + 3, y, knee - 1, y + 3, knee - 4, y);
      p(d, knee - 4, y - 1, knee, y - 3, knee + 2, y - 2, knee - 1, y + 1);
      l(e, knee - 3, y - 1, knee, y - 3, knee + 1, y - 3);
      r(g, knee - 1, y - 2, 2);
      r(s.metal[2], knee + 2, y);
    } else {
      q(c, knee - 5, y, knee + 4, y - 2, knee + 4, y + 1, knee - 4, y + 3);
      l(e, knee - 4, y + 1, knee + 3, y - 1);
      r(gilt[3], knee + 1, y, 2, 2);
    }
  }
}

export function arm(ctx: CanvasRenderingContext2D, s: Rig, n: boolean) {
  const { r, poly: p, shape: q, line: l } = pixelTools(ctx);
  const { top: y, solid, material: m, fabric: c, build, fire, open, hot } = s;
  const x = n ? s.near : s.far;
  const gx = n ? s.gx : s.ox,
    gy = n ? s.gy : s.oy;
  const elbow = n ? s.ex : s.fx,
    h = n ? s.ey : s.fy;
  const w = 3 + build * 0.55 + (s.dwarf ? 0.6 : 0),
    coat = s.mage && !s.f ? 2 : 0;
  const [a, b, d, e, g] = solid ? m : leather;
  q(c[0], x - w, y + 1, x + w, y + 1, elbow + w, h + 2, elbow - w - coat, h + 3);
  p(c[1], x - w + 1, y + 4, x + w - 1, y + 4, elbow + w - 1, h, elbow - w + 1, h + 1);
  p(c[2], x - w + 1, y + 6, x, y + 7, elbow, h, elbow - w + 1, h + 1);
  l(c[3], elbow - w + 1, h - 4, elbow + 1, h - 6, elbow - 2, h - 3);
  if (s.hot && n) {
    p("6d3330", x - 3, y + 3, x + 3, y + 2, elbow + 3, h, elbow - 1, h - 2);
    l("df7938", x + 1, y + 4, elbow + 2, h - 3);
  }
  const vx = gx - elbow,
    vy = gy - h,
    len = Math.max(1, Math.hypot(vx, vy));
  const px = vy / len,
    py = -vx / len;
  const shape = (draw: typeof p, col: string, ...coords: number[]) =>
    draw(col, ...coords.map((v, i) => (i % 2 ? h + coords[i - 1] * vy + v * py : elbow + v * vx + coords[i + 1] * px)));
  const v = w + 1 + coat;
  shape(q, a, -0.2, -v + 1, -0.2, v - 1, 0.17, v, 0.75, 2.4, 1, 2, 1, -2, 0.7, -2.5, 0.18, -v);
  shape(p, b, -0.12, -v + 2, -0.12, v - 2, 0.2, v - 1, 0.8, 1.8, 0.85, -1.7, 0.2, -v + 1);
  shape(p, d, 0, -v + 2, 0.06, 0, 0.68, 0.5, 0.75, -1, 0.16, -v + 1);
  shape(l, e, 0.12, -v + 1, 0.25, -v + 2, 0.6, -1);
  shape(l, a, 0.18, -v, 0.21, v);
  shape(l, s.metal[2], 0.1, -v + 1, 0.13, v - 1);
  shape(l, a, 0.62, -2.5, 0.68, 2.5);
  shape(l, d, 0.69, -2, 0.74, 2);
  shape(l, g, 0.23, -v + 2, 0.34, -v + 2);
  if (fire && (!n || open)) {
    shape(l, hot ? "ffab49" : "82f9ec", 0.28, 2, 0.61, 1.7, 0.85, 1.6);
    r(hot ? "ffd16d" : "c2ffff", gx - 2, gy - 2, 2);
  }
}

export function glove(ctx: CanvasRenderingContext2D, s: Rig, n: boolean) {
  const { r, shape: q, line: l, poly: p } = pixelTools(ctx);
  const [x, y] = n ? [s.gx, s.gy] : [s.ox, s.oy];
  const [a, b, c, d, e] = s.solid ? s.material : leather;
  if (!n && s.fire) {
    q(a, x - 6, y + 1, x - 4, y - 3, x - 2, y - 1, x + 1, y - 1, x + 5, y - 3, x + 5, y, x + 1, y + 3, x - 3, y + 3);
    p(b, x - 5, y + 1, x - 3, y - 1, x, y, x + 4, y - 2, x + 3, y, x, y + 2);
    const glint = s.hot ? "ffb448" : "51e5ec";
    l(glint, x - 4, y - 2, x - 2, y, x + 1, y, x + 4, y - 2);
    l(a, x + 1, y - 1, x + 1, y - 3);
    r(e, x + 2, y - 3);
    r(glint, x + 5, y - 3);
    r(d, x - 3, y + 1, 3);
  } else {
    q(a, x - 3, y - 2, x, y - 4, x + 3, y - 2, x + 3, y + 2, x + 1, y + 4, x - 2, y + 3, x - 3, y + 1);
    p(b, x - 2, y - 2, x + 1, y - 3, x + 2, y + 1, x, y + 3, x - 2, y + 2);
    r(c, x - 2, y - 2, 4, 3);
    l(d, x - 2, y - 1, x - 1, y - 2, x + 1, y - 2);
    r(e, x - 1, y - 2);
    r(a, x, y, 1, 3);
    r(c, x + 2, y - 1, 2, 2);
    r(d, x + 2, y - 1);
    r(a, x - 2, y + 1);
  }
}
