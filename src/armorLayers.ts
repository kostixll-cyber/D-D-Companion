import { pauldron, shoulderGuard } from "./armorStyles";
import { pixelTools } from "./pixelTools";
import { type Rig, leather, gilt, ink as dark, mix } from "./emberRig";

// Shoulder silhouette, sliding lames and crest share their cut with the inventory icon.
export function cap(ctx: CanvasRenderingContext2D, s: Rig, near: boolean) {
  const { r, line: l, shape: q, poly: p } = pixelTools(ctx);
  const { f, grade, material: m, metal: t, trim, top } = s;
  const x = near ? s.near : s.far,
    y = top + (near ? 3 : 2);
  const side = near ? -1 : 1;
  const radius = (s.heavy ? 6 : s.solid ? 5 : 4) + (near ? 1 : 0) + Math.round(((f?.width ?? 3) - 3) / 2) + s.build * 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(side, 1);
  const w = radius;
  if (!f) {
    const [a, b, c, d, e] = s.fabric;
    q(a, -5, -4, 0, -6, 5, -3, 8, 2, 7, 9, 5, 6, 3, 11, 0, 6, -3, 8, -5, 2);
    p(b, -5, -3, 0, -5, 4, -3, 7, 2, 6, 5, 3, 1, 3, 7, 0, 4, -3, 6);
    p(c, -5, -3, 1, -4, 6, 1, 2, -1, 0, 2, -1, 0, -3, 4);
    l(s.hot ? "cc743b" : d, -4, -3, 1, -4, 4, -2);
    l(s.hot ? "e79246" : e, -4, 1, -2, 4, 0, 1);
    l(c, 4, 0, 6, 4);
    r(d, 2, 3, 1, 2);
  } else {
    const rise = s.id === "hide" ? 3 : s.heavy ? 2 : 0;
    // The lower articulated rim falls across the upper sleeve.
    q(m[0], -w + 1, 0, w - 1, -1, w, 5, w - 2, 8, 0, 9, -w + 1, 6);
    p(m[1], -w + 2, 3, w - 1, 2, w - 1, 6, 1, 8, -w + 2, 6);
    l(m[2], -w + 2, 5, 0, 7, w - 2, 6);
    q(m[0], -w, -1, -w + 3, -4 - rise, 1, -5 - rise, w - 2, -3 - rise, w, 0, w + 1, 4, w - 2, 5, 0, 6, -w, 4);
    p(m[1], -w + 1, 0, -w + 3, -3 - rise, 1, -4 - rise, w - 2, -2 - rise, w, 3, w - 2, 4, 0, 5, -w + 2, 3);
    p(m[2], -w + 1, 0, -w + 3, -3 - rise, 1, -4 - rise, w - 3, -2, 2, 2, -w + 2, 3);
    p(m[3], -w + 2, -1, -2, -3 - rise, 1, -3 - rise, -1, 0, -w + 2, 1);
    l(m[4], -3, -2 - rise, -2, -3 - rise, -1, -3 - rise);
    p(mix(m[1], m[2], 0.42), 1, 3, w - 3, -1, w - 1, 2, w - 1, 3);
    l(m[2], w - 1, 0, w, 2, w, 3);
    r(m[4], -3, -1 - rise, 1, 2);
    if (near) l(m[3], w - 2, -2 - rise, w, 0);
    if (!near && s.fire) l(s.hot ? "ffbd65" : "7de1de", w - 2, -2, w, 1, w, 3);
    l(t[grade > 2 ? 3 : 2], -w + 1, 3, 0, 5, w, 3);
    r(m[4], -w + 2, 3, 2);
    r(t[3], w - 2, 3);
    if (s.id === "hide")
      for (let i = -3; i <= 4; i += 2) p(i < 1 ? "efd8a7" : "a67558", i, -4, i + 2, -4, i + 1, (i % 3) + 2);
    if (s.id === "studded" || s.id === "splint")
      for (let i = -2; i <= 3; i += 2) l(t[3], i, 2, i + 1, s.id === "splint" ? -2 : 2);
    if (f.condition < 2) {
      l("4c2832", -4, 2, 0, -2);
      r("dc894b", 0, -1);
      if (!f.condition) r("813c28", 2, 1, 2, 2);
    }
    if (f.condition > 2) l(m[4], 1, -3 - rise, 3, -2 - rise);
  }
  ctx.restore();
  if (!f) return;
  const fine = pixelTools(ctx, 3),
    bold = pixelTools(ctx, 3, 2);
  const draw = {
    p: (c: string, ...v: number[]) => fine.poly(c.slice(1), ...v),
    line: (c: string, w: number, ...v: number[]) => (w < 0.46 ? fine : bold).line(c.slice(1), ...v),
    oval: (c: string, u: number, v: number, w: number, h = w) =>
      fine.disc(c.slice(1), u, v, Math.max(0.34, w), Math.max(0.34, h)),
    m: m.map((c) => "#" + c),
    t: t.map((c) => "#" + c),
    a: [mix(trim, dark, 0.78), mix(trim, dark, 0.4), trim, mix(trim, "fff1ca", 0.43), mix(trim, "ffffff", 0.86)].map(
      (c) => "#" + c,
    ),
    ink: "#" + dark,
  };
  const scale = radius / 9;
  shoulderGuard(f.guard, draw, x + side * 2, y + 4, side, scale);
  pauldron(f, grade, draw, x + side * 3, y - 2, side, scale * 1.22);
  if (grade === 5) {
    const u = x + side * (radius + 3),
      v = y - 10;
    if (f.glow) fine.disc(s.gem + "47", u, v, 3);
    bold.shape(s.gem, u - 1.6, v, u, v - 2.8, u + 1.6, v, u, v + 2.8);
    fine.line("fff7cf", u - 0.7, v, u, v - 1.6);
  }
}

function weave(ctx: CanvasRenderingContext2D, s: Rig, x0: number, x1: number, y0: number, y1: number) {
  const { id, material: m, metal: t, front } = s;
  const { r, line: l, disc: d, poly: p } = pixelTools(ctx, 3);
  if (id === "splint") {
    for (let x = x0; x < x1 - 1; x += 2.6) {
      r(m[0], x, y0, 0.66, y1 - y0);
      r(x < front ? m[3] : m[2], x + 0.66, y0, 1, y1 - y0 - 1);
      r(t[4], x + 0.66, y0 + 1, 0.66, 0.66);
    }
  } else if (id === "padded") {
    for (let x = x0 + 2; x <= x1 - 2; x += 4)
      for (let y = y0 + 2; y < y1 - 1; y += 4) {
        l(m[0], x - 2, y, x, y - 2, x + 2, y, x, y + 2, x - 2, y);
        l(m[3], x - 1.6, y, x, y - 1.6);
        r(t[3], x, y, 0.67, 0.67);
      }
  } else if (id === "studded" || id === "hide") {
    for (let y = y0; y < y1; y += 3)
      for (let x = x0 + (Math.round(y) % 2) * 2; x <= x1 - 2; x += 4) {
        if (id === "hide") {
          l(m[1], x, y + 1, x + 1, y + 2, x + 2, y);
          l(m[3], x + 0.66, y, x + 1.3, y + 1);
        } else {
          d(dark, x + 1, y, 0.94);
          d(t[3], x + 0.8, y - 0.2, 0.55);
          r(t[4], x + 0.5, y - 0.5, 0.34);
        }
      }
  } else if (["ring", "chain", "scale", "chainshirt"].includes(id ?? "")) {
    const k = id === "scale" ? 3.33 : id === "ring" ? 3 : id === "chain" ? 1.65 : 2.33;
    for (let row = 0; row * k * 0.77 <= y1 - y0 - 1; row++) {
      const y = y0 + row * k * 0.77;
      for (let x = x0 + (((row % 2) + 1) * k) / 2; x <= x1 - k * 0.36; x += k) {
        const u = k * 0.46,
          bright = x <= front + 1;
        if (id === "scale") {
          p(m[0], x - u, y, x + u, y, x + u - 0.33, y + 1, x, y + 2.5, x - u + 0.33, y + 1);
          p(m[bright ? 2 : 1], x - u + 0.33, y, x + u - 0.33, y, x, y + 1.8);
          l(m[bright ? 4 : 3], x - u + 0.33, y, x - 0.33, y + 1.33);
        } else {
          d(m[0], x, y, u, u * 0.86);
          d(m[bright ? 3 : 2], x, y - 0.3, u * 0.76, u * 0.55);
          d(m[0], x + 0.15, y, u * 0.44, Math.max(0.34, u * 0.35));
          r(m[bright ? 4 : 3], x - 0.55, y - u * 0.7, 0.67, 0.34);
        }
      }
    }
  }
}

export function cuirass(ctx: CanvasRenderingContext2D, s: Rig) {
  const { r, line: l, poly: p, shape: q } = pixelTools(ctx);
  const {
    top: y,
    belt: b,
    bodyX: x,
    front: a,
    near,
    far,
    waist,
    material: m,
    metal: t,
    f,
    trim,
    female,
    accent,
    plate,
    grade,
  } = s;
  const w = waist,
    lx = x - w,
    rx = x + w,
    cut = f?.curve ?? 1;
  const h = y + 11,
    projection = female ? 1 + 2 * Number(accent) : 0;
  const left = near + 1,
    right = far + 1 + projection;
  q(
    m[0],
    left,
    y + 2,
    x - 3,
    y - 2,
    far - 4,
    y,
    right,
    y + 6,
    right + 1,
    h - 1,
    right - 1,
    h + 3,
    rx,
    b - 4,
    rx,
    b + 2,
    lx,
    b + 2,
    lx - 1,
    b - 5,
    left,
    h + 1,
  );
  p(m[1], left + 1, y + 3, x, y - 1, far - 3, y + 1, right - 1, y + 5, right, h, rx - 1, b, lx + 1, b, left + 2, h);
  p(m[2], left + 3, y + 4, a, y + 1, right - 1, y + 5, right, h - 1, a + 1, h + 3, lx + 3, h + 1);
  p(m[3], left + 4, y + 5, a, y + 3, a - 2, h - 1, left + 4, h);
  p(m[1], a + 1, y + 3, right - 2, y + 5, right - 1, h - 1, a, h + 2);
  l(m[3], right - 1, y + 6, right, h - 1, right - 1, h);
  if (plate || s.id === "splint") {
    for (let j = b - 1; j >= h + 2; j -= 4) {
      q(m[1], lx, j - 3, rx, j - 4, rx, j - 1, a, j + 1, lx, j);
      p(m[2], lx + 1, j - 3, a, j - 3, a - 1, j, lx + 2, j - 1);
      l(m[3], lx + 1, j - 3, a - 2, j - 2);
      r(m[4], lx + 3, j - 3, 2);
    }
    q(m[1], left + 1, y + 4, a, y + 1, right - 1, y + 4, right + 1, h - 1, right, h + 1, a, h + 4, left + 2, h + 2);
    p(m[2], left + 2, y + 5, a, y + 2, a - 1, h + 3, left + 3, h + 1);
    p(m[3], left + 3, y + 6, a - 2, y + 4, a - 3, h - 2, left + 6, h, left + 3, h - 1);
    p(mix(m[2], m[3], 0.55), a - 6, h - 1, a - 3, h - 4, a - 2, h - 1, a - 4, h + 1);
    l(m[4], left + 5, y + 6, a - 6, y + 5, a - 4, y + 5);
    r(m[4], a - 7, h - 4, 2, 2);
    l(m[1], left + 2, h, left + 6, h + 1, a - 2, h + 1);
    l(m[3], a - 4, h + 2, a - 1, h + 2);
    l(m[0], a, y + 4, a, h + 3);
    l(m[3], a + 1, y + 6, a + 1, h);
    p(m[2], a + 2, y + 5, right - 2, y + 5, right, h - 1, a + 2, h + 1);
    l(s.fire ? "67ced0" : m[3], right - 1, y + 5, right, h - 1, right - 1, h);
    l(t[grade > 2 ? 3 : 2], left + 3, h + 1, a, h + 3, right - 1, h + 1);
    if (s.id === "halfplate") weave(ctx, { ...s, id: "chain" }, lx + 1, rx - 1, h + 5, b - 2);
  } else if (!f) {
    const [i, j, k, n, o] = s.fabric;
    p(i, left + 4, y + 3, a, y + 6, right - 1, y + 3, a, b, lx + 3, b);
    p(k, left + 4, y + 3, a, y + 7, a - 3, b - 5, lx + 3, b - 2);
    l(s.hot ? "c86637" : n, left + 3, y + 5, a - 2, y + 9, a - 3, b - 4);
    l(s.hot ? "f5a141" : o, right - 1, y + 5, a + 1, h + 1, a, b - 5);
    p(j, a - 3, b - 3, a, h + 2, a + 1, b - 3);
    l(k, lx + 2, b - 7, a - 4, b - 4, lx, b - 3);
    if (s.hot) {
      p("653137", left + 3, y + 4, a - 2, y + 7, a - 4, h + 5, left + 4, h);
      p("ad5731", left + 4, y + 5, a - 3, y + 7, a - 5, h + 2, left + 4, h - 1);
      l("ed9a45", left + 4, y + 5, a - 4, y + 7, a - 5, h);
      p("512838", left + 5, y + 5, a - 6, y + 6, a - 7, h - 1, left + 5, h - 2);
      l("d98038", left + 5, y + 5, left + 6, y + 8, left + 7, y + 9);
      l("692f2d", a - 4, h - 4, a - 3, h + 3, a - 6, h + 5);
      r("ffb64f", a - 4, y + 6, 1, 2);
      r("df7d39", a - 7, h - 1, 1, 2);
      l("d58037", a + 3, y + 6, right - 1, h, rx - 1, b - 5);
    }
  }
  if (f) {
    weave(ctx, s, lx + 1, rx - 1, y + 6, b - 3);
    if (["chain", "chainshirt", "ring", "scale"].includes(f.model)) {
      // Binding follows the narrowed waist, with links disappearing into shade.
      p("100b2288", lx - 1, y + 6, lx + 3, y + 7, lx + 2, b - 2, lx, b - 3);
      p("0b0b2088", a, y + 6, rx + 1, y + 6, rx, b - 4, a + 1, b - 2);
      l(m[1], lx + 1, y + 6, lx + 1, b - 4, a, b - 3, rx - 1, b - 5);
      if (s.heavy) {
        q(m[0], left + 2, y + 3, a, y + 6, right - 1, y + 3, right - 1, y + 6, a, y + 10, left + 2, y + 7);
        l(m[2], left + 3, y + 5, a, y + 8, right - 2, y + 5);
        l(t[3], left + 3, y + 6, a, y + 9, right - 2, y + 6);
      }
    }
    if (!plate && !s.heavy) {
      q(leather[1], left + 1, y + 1, left + 4, y, a + 4, b - 4, a + 1, b - 2);
      l(leather[3], left + 3, y + 2, a + 3, b - 4);
      r(t[3], a - 2, b - 8, 3, 2);
    }
    if (s.dwarf) {
      // Narrow side gussets join a standard centre panel to the broader ribs.
      // Their rows are cut individually to keep the pitch of rivets and links.
      for (const dir of [-1, 1]) {
        const edge = x + dir * (waist - 1);
        const seam = edge - dir * (3 + Math.max(0, s.build));
        if (plate || s.id === "splint") {
          q(m[0], edge + dir, h - 4, seam, h - 1, seam + dir, b - 3, edge, b - 4);
          for (let j = b - 5; j >= h - 1; j -= 4) {
            p(m[1], edge, j - 3, seam, j - 1, seam + dir, j + 1, edge, j);
            l(m[dir < 0 ? 3 : 2], edge, j - 2, seam + dir, j - 1);
            r(t[3], edge - dir, j - 1);
          }
          l(m[3], seam - dir, h, seam, b - 4);
        } else {
          q(leather[0], edge + dir, h - 4, seam, h, edge - dir, b - 3, edge + dir, b - 4);
          l(leather[2], edge, h - 2, seam + dir, h + 1, edge, b - 4);
          for (let j = h; j < b - 3; j += 3) {
            l(t[2], edge, j, edge - 2 * dir, j + 1);
            r(t[3], edge, j);
          }
        }
      }
    }
    if (cut > 0) l(trim, lx + 1, b - 7, a - 1, b - 7 + cut, rx - 1, b - 7);
    if (f.condition < 2) {
      l("281a24", a - 5, h + 1, a - 2, h - 3);
      l("cf8951", a - 4, h + 1, a - 2, h - 2);
      if (!f.condition) {
        l("62332c", a + 2, h + 1, a + 4, h - 1);
        r("a95129", lx + 2, b - 4, 2, 1);
      }
    } else if (f.condition > 2) {
      l(m[4], lx + 2, h + 1, a - 3, h - 2);
      if (f.condition === 4) pixelTools(ctx, 3, 2).star("fffcd5", a - 3, h - 2);
    }
  }
  if (female && accent) {
    // Both sides meet at the same seam. Light carries the three-quarter turn.
    const shine = mix(m[3], m[4], plate ? 0.66 : f ? 0.51 : 0.38);
    const rim = s.hot ? "ffbb72" : s.fire ? "99f6fa" : m[3];
    const w = 7 + s.build, cy = h + 1;
    function fitted(cx: number, nearSide: boolean) {
      const base = cy + 6, side = cx + w, start = cx - w;
      q(m[0], start, cy - 1, start + 2, cy - 4, cx - 1, cy - 6, cx + 3, cy - 6,
        side - 1, cy - 3, side, cy, side - 1, cy + 4, cx + 2, base, cx - 2, base, start + 1, cy + 3);
      p(m[1], start, cy - 1, cx - 3, cy - 4, cx + 2, cy - 5, side - 1, cy - 2,
        side - 1, cy + 2, cx + 2, base - 1, cx - 2, base - 1, start + 1, cy + 2);
      p(m[2], start + 1, cy - 2, cx - 2, cy - 5, cx + 2, cy - 5, side - 1, cy - 2,
        side - 2, cy + 1, cx + 1, cy + 3, cx - 3, cy + 2, start + 1, cy);
      if (f) {
        weave(ctx, s, start + 2, side - 2, cy - 4, cy + 4);
        p(m[1] + "68", start + 1, cy, cx, cy + 2, side - 1, cy, side - 2, cy + 3, cx, base - 1, start + 2, cy + 3);
      }
      p(m[3] + (nearSide ? "ae" : "75"), start + 1, cy - 1, cx - 3, cy - 4, cx + 1, cy - 4,
        cx + 3, cy - 2, cx, cy - 2, cx - 3, cy, start + 2, cy + 1);
      l(shine, cx - 3, cy - 3, cx - 2, cy - 4, cx, cy - 4);
      if (nearSide) r(m[4], cx - 3, cy - 3, 2);
      l(rim + (s.fire && !nearSide ? "ed" : "9a"), side - 2, cy - 3, side - 1, cy - 1, side - 1, cy + 1);
      if (plate) l(t[2], start + 2, cy + 3, cx - 2, base - 1, cx + 2, base - 1, side - 2, cy + 3);
      if (f && f.condition < 2) l("6f3a2f", cx - 2, cy + 1, cx + 1, cy - 2);
      if (f && f.condition > 2) r(m[4], cx, cy - 4, 2);
    }
    fitted(a + 1 + w, false);
    fitted(a + 1 - w, true);
  } else if (female) {
    // A continuous curved breast seam, fitted over the same base tunic.
    const dy = 1;
    p(m[2], a - 6, h - 2, a - 3, h - 4, a, h - 2, a, h + dy, a - 4, h + dy, a - 6, h);
    l(m[3], a - 6, h - 1, a - 4, h - 3, a - 2, h - 3);
    l(m[0], a - 6, h + 1, a - 3, h + dy + 1, a, h + dy, a + 2, h + dy + 1, right - 1, h + 1);
    l(m[2], a + 1, h - 2, a + 3, h - 3, right, h - 1);
  }
}

export function skirt(ctx: CanvasRenderingContext2D, s: Rig) {
  const { r, line: l, poly: p, shape: q } = pixelTools(ctx);
  const { bodyX: x, front: a, belt: b, hip, f, accent, female, fabric: c, material: m, metal: t, trim, theme } = s;
  const long = s.mage && !f;
  const hem = long
    ? 98
    : b +
      (s.heavy ? 14 : s.priest ? 17 : 10) +
      ((f?.length ?? 3) - 3) * 2 +
      (theme === "necro" ? 6 : theme === "dwarf" ? -2 : 0);
  const y = s.dwarf && !long ? Math.min(81, hem - 2) : hem;
  const w = hip + 2 + (f ? f.width - 3 : 0) + Number(s.female && s.accent),
    left = x - w,
    right = x + w;
  if (long) {
    q(
      c[0],
      x - 8,
      b,
      x + 8,
      b,
      right + 5,
      80,
      right + 3,
      89,
      right + 9,
      99,
      x + 5,
      97,
      x + 3,
      100,
      x,
      96,
      x - 12,
      99,
      x - 11,
      94,
      left - 13,
      97,
      left - 6,
      86,
    );
    p(c[1], x - 7, b, left - 3, 88, left - 10, 95, x - 10, 91, x - 8, 96, x, 89, a + 1, b + 3);
    p(c[2], x - 5, b + 6, x - 3, b + 5, x - 8, 85, left - 4, 90, left, 81);
    p(c[2], x + 5, b + 3, right + 3, 93, right - 2, 89, x + 5, 80, x, 92);
    p(c[1], x + 6, b + 4, right, 74, right + 3, 91, x + 8, 80);
    l(c[3], right - 1, 74, right + 2, 91, right + 6, 96);
    l(s.hot ? "9d5234" : c[2], right + 1, 69, right + 4, 80, right + 3, 87);
    const fire = s.hot ? ["4b2630", "8c422f", "ca6c34", "faaa4b"] : c;
    p(fire[0], x - 4, b + 1, x + 7, b, a + 5, 78, a + 1, 74, x - 4, 89, x - 3, 79, x - 12, 91);
    p(fire[1], x - 3, b + 3, x + 4, b + 2, x + 4, 67, x, 74, x + 1, 68, x - 9, 82);
    p(fire[2], x + 1, b + 2, x + 3, b + 3, x + 1, 65, x - 5, 73);
    l(fire[3], x + 3, b + 3, x + 1, b + 9, x - 2, b + 12);
    l(fire[2], a + 3, b + 6, a + 6, 74, a + 4, 82);
    l(fire[1], x - 4, 79, x - 7, 88, x - 7, 92);
    p(c[0], x - 1, 70, x - 4, 91, x - 8, 96, x - 4, 84);
    p(c[0], a + 3, 67, a + 5, 91, a + 2, 83, a, 88);
    p(fire[1], a + 1, 60, a + 4, 68, a + 3, 83, a + 1, 72);
    l(fire[2], a + 4, 64, a + 5, 71, a + 4, 78);
    l(fire[1], a - 2, 70, a - 4, 80, a - 6, 87);
    l(fire[2], x - 5, 72, x - 9, 81, x - 10, 85);
    l(c[2], x - 11, 85, x - 13, 92, x - 15, 94);
    l(c[2], x, 87, x - 1, 93, x, 97);
  } else {
    q(c[0], x - 8, b - 2, x + 8, b - 2, right + 2, y - 2, a + 5, y - 3, a + 2, y + 2, x - 3, y, left - 3, y + 1);
    p(c[2], left + 4, b + 2, a, b, a - 4, y - 2, left - 1, y);
    p(c[1], a, b + 3, right - 4, b, right + 1, y - 3, a + 6, y - 5);
    const tab = s.dwarf ? 2 : theme === "imperial" || s.priest ? 7 : theme === "elf" ? 5 : 1;
    q(c[1], a - 6, b, a + 5, b, a + 4, y, a - 1, y + tab, a - 6, y - 1);
    p(c[2], a - 5, b + 2, a + 1, b + 3, a - 2, y + tab - 2, a - 5, y - 2);
    l(c[3], a - 4, b + 5, a - 5, y - 2, a - 2, y + tab - 1);
    if (f) {
      if (["chain", "chainshirt", "ring", "scale"].includes(f.model)) weave(ctx, s, left + 2, right - 1, b + 3, y - 1);
      for (const dir of [-1, 1]) {
        const u = dir < 0 ? left : right,
          e = a + dir * 4,
          h = y - (dir > 0 ? 3 : 0);
        q(m[0], x + dir * (s.waist - 1), b, a + dir * 3, b + 2, e, h - 1, u, h + 1, u - dir, b + 7);
        p(m[1], x + dir * (s.waist - 1), b + 1, e, b + 3, e + dir, h - 2, u - dir, h, u - dir * 2, b + 7);
        p(m[2], e + dir, b + 4, e + 3 * dir, b + 3, u - dir * 3, h - 2, e + dir, h - 2);
        l(t[2], u - dir, h - 1, e + dir, h - 2);
        if (s.solid) {
          for (let j = b + 5; j < h - 1; j += 3) {
            l(m[0], u - dir * 2, j + 1, e + dir, j);
            l(m[3], u - dir * 3, j, e + dir, j - 1);
            r(t[4], e + dir, j - 1);
          }
        } else l(trim, u - dir * 2, b + 6, u - dir * 2, h - 2);
      }
      if (theme === "imperial" || theme === "dwarf") {
        for (let j = -2; j <= 2; j++) {
          const u = a + j * 3,
            v = y - 2 * Math.abs(j) + (theme === "imperial" ? 5 : 1);
          q(m[0], u - 1, b + 3, u + 1, b + 3, u + 1 + j, v - 1, u + j, v + 1, u - 2 + j, v - 1);
          l(trim, u, b + 4, u + j, v - 1);
          r(t[3], u + j - 1, v - 2, 2);
        }
      } else if (theme === "dragon" || theme === "demon" || theme === "orc") {
        for (const dir of [-1, 1]) {
          for (let i = 2; i >= 0; i--) {
            const u = x + dir * (w - 3),
              v = b + 4 + 3 * i;
            q(m[0], u - dir * 3, v - 3, u + dir * 2, v - 2, u + dir * (6 - i), v + 6, u - dir * 4, v + 2);
            p(m[2], u - dir * 3, v - 2, u + dir, v - 1, u + dir * (4 - i), v + 4, u, v + 1);
            l(trim, u - dir * 2, v + 1, u + dir * (4 - i), v + 4);
          }
        }
      } else if (theme === "celestial" || theme === "elf") {
        for (const dir of [-1, 1]) {
          const u = x + dir * w;
          q(m[1], u - dir * 4, b + 2, u, b + 4, u + dir * 4, y - 2, u + dir * 7, y + 1, u - dir * 1, y, u - dir * 6, y - 4);
          l(t[3], u - dir * 3, b + 4, u + dir, y - 2, u + dir * 5, y);
          l(trim, u - dir * 4, b + 5, u - dir * 2, y - 3);
        }
      }
      if (theme === "pirate" || theme === "elf" || theme === "barbarian") {
        const u = left - 11 + s.wind;
        q(trim, left + 3, b, u, b + 6, u - 4, b + 11, u + 4, b + 8, left + 4, b + 4);
        p(mix(trim, dark, 0.4), left, b + 4, u + 1, b + 10, u, b + 14, u + 4, b + 10, left + 1, b + 7);
      }
    }
  }
  if (!female && accent) {
    q(m[0], a - 5, b + 3, a, b + 1, a + 5, b + 3, a + 4, b + 9, a + 1, b + 12, a - 2, b + 11, a - 4, b + 8);
    p(m[2], a - 4, b + 4, a + 3, b + 4, a + 2, b + 8, a, b + 11, a - 3, b + 8);
    p(m[1], a + 1, b + 5, a + 4, b + 4, a + 3, b + 8, a, b + 10);
    l(t[3], a - 4, b + 4, a, b + 6, a + 4, b + 4);
    r(m[4], a - 2, b + 6, 2, 2);
  }
}

export function beltAndScarf(ctx: CanvasRenderingContext2D, s: Rig) {
  const { r, line: l, poly: p, shape: q, disc: d } = pixelTools(ctx);
  const { front: a, top: y, bodyX: x, belt: b, waist: w, metal: t, fabric: c, skinTone: skin, f, gem, trim, grade } = s;
  const left = x - w - 1,
    right = x + w + 1;
  const band = f?.grip ?? 1,
    depth = 2 + Math.floor(band / 2);
  q(leather[0], left, b - 2, a, b, right, b - 1, right, b + depth, left, b + depth + 1);
  l(leather[3], left + 1, b - 1, a, b + 1, right - 1, b);
  if (band % 2) l(t[2], left + 1, b + depth, a, b + depth - 1, right - 1, b + depth - 1);
  if (band > 2) r(trim, left + 2, b + 1, w - 2);
  if (s.dwarf && f) {
    for (const u of [left + 6, right - 4]) {
      r(leather[0], u - 1, b - 1, 4, 6);
      r(t[1], u, b, 2, 4);
      r(t[3], u, b, 1, 3);
      r(t[4], u, b);
    }
  }
  r(t[3], a - 2, b, 5, 4);
  r(leather[0], a - 1, b + 1, 3, 2);
  r(t[4], a - 2, b, 2);
  r(grade ? gem : t[2], a, b + 1, 2, 1);
  if (f) {
    const k = pixelTools(ctx, 3, 2);
    for (let j = 0; j < (f.runes ?? 0); j++) {
      const u = a - 4 + j * 1.6;
      k.line(trim, u, b + 5, u + 0.3, b + 3.67, u + 1, b + 4.33, u, b + 5.33);
      k.r("fff8c2", u, b + 4, 0.33, 0.67);
    }
  }
  q(leather[1], left - 2, b, left + 4, b + 1, left + 3, b + 7, left - 3, b + 6);
  p(leather[2], left - 1, b + 1, left + 3, b + 2, left + 2, b + 4, left - 2, b + 3);
  l(leather[3], left - 1, b + 1, left + 2, b + 2);
  r(gilt[3], left, b + 3);
  // Scarf wraps from the back to the lit side of the jaw.
  q(c[0], x - 10, y - 4, a, y - 1, x + 8, y - 4, x + 9, y + 1, a, y + 6, x - 6, y + 4);
  p(c[2], x - 9, y - 3, x + 2, y, x + 7, y - 3, x + 8, y + 1, a, y + 4, x - 5, y + 2);
  p(c[3], x - 7, y - 2, x - 1, y, x + 7, y - 2, a, y + 2, x - 4, y + 1);
  l(s.hot ? "eb993d" : c[4], x - 7, y - 2, x - 2, y, x + 1, y);
  l(c[1], x - 4, y + 2, a, y + 4, x + 7, y + 1);
  if (s.female && s.accent) {
    const seam = a + 1, span = 7 + s.build;
    q(skin[1], a - 5, y - 1, a + 4, y - 2, seam + span, y + 3, seam + span - 1, y + 6,
      seam + 3, y + 8, seam, y + 12, seam - 3, y + 8, seam - span + 1, y + 6, seam - span, y + 3);
    p(skin[2], seam - span + 1, y + 3, a + 2, y + 1, seam + span - 1, y + 3,
      seam + 4, y + 6, seam + 1, y + 8, seam, y + 6, seam - 1, y + 9, seam - 4, y + 6);
    l(skin[3], seam - 5, y + 4, seam - 3, y + 3, seam - 2, y + 3);
    l(skin[3], seam + 2, y + 3, seam + 4, y + 3);
    l(skin[0], seam, y + 7, seam, y + 10);
    for (const dir of [-1, 1]) {
      l(t[3], seam + dir * span, y + 5, seam + dir * (span - 1), y + 7, seam + dir * 3, y + 9, seam, y + 13);
      r(t[4], seam + dir * (span - 1), y + 7);
    }
  }
  const u = x - 5,
    v = y + 3;
  const k = pixelTools(ctx, 3, 2),
    variant = f?.pommel ?? 0;
  if (s.priest) {
    r(t[3], u, v + 2, 1, 6);
    r(t[3], u - 2, v + 4, 5);
  }
  if (f?.glow) d(gem + "42", u, v, 4);
  const rad = 1.94 + variant * 0.11;
  const vertices = (n: number, radius: number) =>
    Array.from({ length: n }, (_, i) => [
      u + radius * Math.sin((i * Math.PI * 2) / n),
      v - radius * Math.cos((i * Math.PI * 2) / n),
    ]).flat();
  k.shape(t[2], ...vertices(4 + variant, rad + 0.4));
  k.poly(t[3], ...vertices(4 + variant, rad));
  k.disc(dark, u, v, 1.56);
  k.disc(f && !grade ? "dee2e5" : gem, u, v, 1.17);
  k.r("ffffef", u - 0.7, v - 0.7, 0.7, 0.7);
  if (f && f.motif !== "none") {
    const glyphs = {
      studs: ["101", "000", "101"],
      runes: ["100", "110", "101", "110", "100"],
      leaves: ["001", "011", "101", "110", "100"],
      flame: ["010", "011", "101", "111", "010"],
      stars: ["010", "111", "010"],
      dragon: ["101", "011", "110", "010", "111"],
      skull: ["111", "101", "111", "010"],
    };
    const inset = s.female && s.accent;
    const glyphX = inset ? a : a - 1, glyphY = y + (inset ? 14 : 9);
    glyphs[f.motif].forEach((row, i) =>
      [...row].forEach((bit, j) => {
        if (bit === "1") k.r(grade > 2 ? t[3] : trim, glyphX + j * 0.67, glyphY + i * 0.67, 0.67, 0.67);
      }),
    );
  }
}
