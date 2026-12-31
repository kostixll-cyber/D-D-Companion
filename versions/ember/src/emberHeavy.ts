import type { Smith } from "./emberSmith";
import { forgedForm } from "./emberForm";

// Edges run from the top of the eye to the beard. Faces are sections through
// the haft from the eye to the striking plane. The point uses the same section
// convention, so its fuller, polished ridge and barbs can follow any bend.
type Die = {
  reach: number;
  span: number;
  edge: number[];
  face: number[];
  point: number[];
};

const dies: Record<string, Die> = {
  classic: {
    reach: 1,
    span: 1,
    edge: [0, -3, 5, -4, 9, -7, 10, -2, 10, 2, 9, 6, 6, 10, 5, 4, 0, 3],
    face: [0, -6, 6, 6, -6, 6, 7, -9, 9, 10, -9, 9],
    point: [0, -3, 3, 2, -9, 9, 4, -9, 9, 7, -5, 5, 10, 0, 0],
  },
  elf: {
    reach: 1.12,
    span: 0.93,
    edge: [
      0, -2, 4, -4, 7, -9, 6, -14, 10, -9, 11, -4, 10, 1, 7, 5, 9, 1, 5, 2, 0,
      2,
    ],
    face: [0, -4, 5, 4, -7, 5, 7, -12, 4, 8, -17, 2, 10, -9, -1, 10.5, -6, -3],
    point: [0, -3, 3, 3, -11, 6, 5, -10, 8, 8, -4, 7, 12, 7, 7],
  },
  dwarf: {
    reach: 0.84,
    span: 1.16,
    edge: [0, -4, 4, -4, 4, -8, 9, -8, 11, -6, 11, 7, 9, 9, 5, 9, 5, 4, 0, 4],
    face: [0, -8, 8, 4, -8, 8, 4, -12, 12, 9, -12, 12, 10, -10, 10],
    point: [
      0, -5, 5, 1, -5, 5, 1, -12, 12, 4, -12, 12, 4, -7, 7, 6, -7, 7, 9, 0, 0,
    ],
  },
  orc: {
    reach: 0.91,
    span: 1.08,
    edge: [
      0, -4, 3, -9, 4, -5, 11, -10, 10, -2, 8, 0, 10, -1, 9, 5, 6, 13, 5, 7, 2,
      8, 3, 3, 0, 3,
    ],
    face: [0, -6, 5, 3, -12, 6, 4, -6, 8, 7, -10, 14, 8, -8, 9, 11, -12, 10],
    point: [
      0, -4, 4, 2, -14, 6, 3, -6, 5, 5, -10, 9, 5, -5, 8, 8, -5, 1, 10, -4, -4,
    ],
  },
  imperial: {
    reach: 1.04,
    span: 0.94,
    edge: [0, -3, 4, -3, 6, -7, 8, -7, 10, -11, 10, 6, 6, 10, 6, 6, 3, 3, 0, 3],
    face: [0, -5, 5, 4, -8, 8, 4, -5, 5, 7, -9, 9, 7, -7, 7, 10, -11, 11],
    point: [
      0, -4, 4, 1, -12, 12, 2, -7, 7, 2, -4, 4, 4, -4, 4, 4, -8, 8, 11, 0, 0,
    ],
  },
  barbarian: {
    reach: 0.96,
    span: 1.06,
    edge: [0, -3, 6, -6, 10, -4, 12, 1, 11, 6, 7, 10, 4, 11, 4, 7, 0, 3],
    face: [0, -5, 6, 5, -10, 9, 8, -9, 13, 11, -4, 8, 12, 3, 5],
    point: [0, -5, 5, 3, -13, 11, 7, -7, 9, 9, 2, 2],
  },
  demon: {
    reach: 0.97,
    span: 1.1,
    edge: [
      0, -2, 5, -4, 3, -13, 9, -8, 11, -2, 9, 0, 11, 3, 8, 8, 3, 14, 5, 5, 0, 2,
    ],
    face: [0, -3, 3, 5, -8, 8, 6, -16, 16, 10, -10, 10, 11, -4, 4],
    point: [0, -4, 4, 1, -10, 11, 4, -5, 4, 6, -10, 9, 9, -8, 2, 12, 1, 1],
  },
  necro: {
    reach: 1.06,
    span: 1,
    edge: [0, -4, 6, -4, 10, -1, 12, 5, 11, 11, 8, 17, 8, 9, 6, 5, 3, 2, 0, 2],
    face: [0, -7, 5, 5, -6, 7, 9, -2, 13, 10, 4, 18, 12, 5, 10],
    point: [0, -3, 3, 2, -5, 5, 2, -12, 4, 5, -7, 7, 9, -1, 6, 12, -4, -4],
  },
  celestial: {
    reach: 1.08,
    span: 0.96,
    edge: [
      0, -2, 4, -7, 4, -4, 8, -11, 8, -7, 12, -12, 11, -4, 8, 3, 5, 5, 0, 2,
    ],
    face: [0, -4, 4, 3, -11, 6, 4, -5, 6, 7, -15, 4, 7, -7, 4, 11, -15, 0],
    point: [0, -3, 3, 3, -5, 5, 5, -11, 11, 6, -4, 4, 8, -6, 6, 11, 0, 0],
  },
  pirate: {
    reach: 0.88,
    span: 1.01,
    edge: [
      0, -3, 4, -2, 7, -5, 5, -6, 11, -10, 12, -2, 10, -4, 8, 1, 4, 4, 0, 3,
    ],
    face: [0, -4, 4, 5, -4, 4, 7, -10, 10, 9, -11, 11, 11, -7, 7, 11.5, -3, 3],
    point: [0, -4, 4, 4, -4, 4, 2, -15, 3, 6, -9, 7, 10, 1, 1],
  },
  dragon: {
    reach: 1.03,
    span: 1.09,
    edge: [
      0, -3, 1, -8, 4, -5, 5, -11, 7, -7, 10, -12, 11, -5, 9, 3, 5, 9, 7, 2, 4,
      5, 0, 2,
    ],
    face: [0, -5, 4, 3, -14, 7, 4, -7, 6, 7, -13, 10, 7, -8, 7, 10, -11, 10],
    point: [
      0, -5, 5, 1, -12, 8, 3, -6, 7, 4, -12, 5, 6, -5, 5, 7, -9, 5, 11, 2, 2,
    ],
  },
};

export function emberHeavy(d: Smith) {
  const {
    f,
    grade,
    m,
    a,
    t,
    ink,
    jewel,
    p,
    line,
    oval,
    handle,
    gem,
    mark,
    band,
    tint,
    sides,
  } = d;
  const { model: id, width, length, curve, guard, theme = "classic" } = f;
  const die = dies[theme] ?? dies.classic;
  const halberd = id === "halberd",
    axe = halberd || id.endsWith("axe");
  const club = id.endsWith("club"),
    star = id === "morningstar";
  const lance = id === "lance",
    tri = id === "trident",
    pike = id === "pike";
  const glaive = id === "glaive",
    javelin = id === "javelin";
  const pole =
    halberd || glaive || javelin || pike || lance || tri || id === "spear";
  const large = id.startsWith("great") || id === "maul" || id === "twinaxe";
  const light = id === "club" || id === "hammer" || id === "axe";
  const reach = (length - 3) * 2.45;
  const neck = pole
    ? lance
      ? 25
      : glaive
        ? 34
        : javelin
          ? 32
          : pike
            ? 46
            : 39
    : large
      ? 40
      : light
        ? 25
        : 31;
  const rawReach = neck * die.reach + reach;
  // Forged short handles keep a minimum neck for the inscribed ferrule.
  const y = -(
    rawReach + (grade > 2 && !lance ? Math.max(0, 25 - rawReach) * 0.68 : 0)
  );
  const scale =
    die.span * (0.72 + width * 0.09 + Math.max(0, grade - 2) * 0.032);
  const shaft = (pole ? 1.02 : large ? 1.7 : 1.3) + width * 0.17;
  const end = pole
    ? (javelin ? 18 : pike ? 29 : 24) + reach * 0.45
    : large
      ? 14
      : light
        ? 6
        : 8;
  const steel = m[4],
    glint = grade === 5 ? jewel[2] : m[3];
  const trim = tint(m[2], a[2], 0.56);
  const metal = tint(m[1], ink, 0.35);
  const haft = d.wood.map((c, i) => tint(c, a[i], 0.23));
  handle(y - 1, large ? 10 : 6, shaft, end, haft);

  // The shoulder of each section follows a common spine. Broken bands of
  // reflected light remain aligned with the actual cutting edge on bent tips.
  type Project = (u: number, v: number) => [number, number];
  function section(knots: number[], project: Project, ridge = 0.5) {
    const rows: number[][] = [];
    for (let i = 0; i < knots.length; i += 3) rows.push(knots.slice(i, i + 3));
    function lane(k: number, at: number) {
      const [u, lo, hi] = rows[k];
      return project(u, lo + (hi - lo) * at);
    }
    function plane(c: string, from: number, to: number) {
      const points: number[] = [];
      for (let i = 0; i < rows.length; i++) points.push(...lane(i, from));
      for (let i = rows.length - 1; i >= 0; i--) points.push(...lane(i, to));
      p(c, ...points);
    }
    plane(m[1], 0, 1);
    plane(m[3], 0, ridge);
    plane(m[2], 0.18, ridge);
    plane(m[0], ridge, ridge + 0.09);
    plane(m[2], 0.84, 1);
    const last = rows.length - 1;
    const shine = Math.ceil(last * 0.55);
    p(
      steel,
      ...lane(shine - 1, 0.06),
      ...lane(shine, 0.04),
      ...lane(shine, ridge),
      ...lane(shine - 1, ridge * 0.6),
    );
    line(steel, 0.64, ...rows.flatMap((_, k) => lane(k, 0)));
    line(glint, 0.55, ...rows.flatMap((_, k) => lane(k, 1)));
    if (grade >= 2)
      line(
        grade >= 4 ? jewel[2] : trim,
        0.6,
        ...rows.slice(0, -1).flatMap((_, k) => lane(k, ridge + 0.1)),
      );
  }

  function point(
    x: number,
    root: number,
    h: number,
    w: number,
    bend: number,
    knots = die.point,
  ) {
    section(
      knots,
      (u, v) => [x + bend * (u / 10) ** 2 + (w * v) / 10, root - (h * u) / 10],
      0.45,
    );
  }

  function bit(s: number, w: number, h: number) {
    const outline = die.edge;
    function edge(size: number) {
      const coords: number[] = [];
      for (let i = 0; i < outline.length; i += 2) {
        const u = outline[i] * 0.1;
        coords.push(
          s * w * u * size,
          y + h * outline[i + 1] * size * 0.1 + u * u * curve * 1.35,
        );
      }
      return coords;
    }
    p(m[2], ...edge(1));
    p(m[1], ...edge(0.8));
    p(m[2], ...edge(0.64));
    const rim = edge(1),
      inner = edge(0.81);
    for (let i = 2; i < rim.length; i += 2) {
      const up = rim[i + 1] < rim[i - 1];
      const color = up ? m[3] : i < rim.length * 0.6 ? steel : glint;
      p(
        up ? m[2] : m[3],
        ...rim.slice(i - 2, i + 2),
        ...inner.slice(i, i + 2),
        ...inner.slice(i - 2, i),
      );
      line(color, 0.95, ...rim.slice(i - 2, i + 2));
    }
    p(m[0], 0, y + 1, s * w * 0.57, y, s * w * 0.34, y + 2, 0, y + 2);
    for (const i of [1, 2, 3]) {
      const x = s * w * (0.38 + i * 0.08);
      const z = y - h * 0.09 + curve * 0.32 - i * 0.48;
      line(i === 1 ? m[3] : m[1], 0.45, x, z, x + s * 0.83, z + 1);
    }
    line(grade >= 3 ? a[2] : m[3], 0.64, ...edge(0.69).slice(0, -2));
    mark(s * w * 0.43, y - 0.5 + curve * 0.21, Math.min(1.7, h * 0.22));
  }

  function poll(s: number, w: number, h: number) {
    const project: Project = (u, v) => [
      s * w * u * 0.1,
      y + h * v * 0.1 + (u / 10) ** 2 * curve * 0.84,
    ];
    const shape =
      id === "maul"
        ? die.face.map((v, i) => (i % 3 ? v * 0.72 + Math.sign(v) * 4.5 : v))
        : die.face;
    section(shape, project, 0.33);
    const k = die.face.length - 3;
    const [u, lo, hi] = shape.slice(k);
    line(m[0], 1.4, ...project(u, lo), ...project(u, hi));
    line(m[3], 0.68, ...project(u, lo), ...project(u, hi * 0.64));
    if (w > 7) {
      line(m[0], 1.38, ...project(5, -5), ...project(5, 5));
      line(grade >= 2 ? trim : m[3], 0.6, ...project(5, -5), ...project(5, 4));
      if (id === "maul") {
        const [x, z] = project(6, 0);
        d.rect(t[0], x - 1.42, z - h * 0.83, 2.84, h * 1.66);
        d.rect(t[2], x - 0.98, z - h * 0.82, 1.96, h * 1.52);
        for (const v of sides) oval(t[3], x, z + h * v * 0.55, 0.72);
      }
      mark(...project(7.5, theme === "elf" ? -6 : 0), h * 0.24);
    }
  }

  function beak(s: number, w: number, drop: number) {
    section(
      die.point,
      (u, v) => [
        s * w * u * 0.1,
        y + (u * 0.1) ** 2 * (drop + curve * 1.55) + v * 0.29,
      ],
      0.41,
    );
  }

  function pennon(s: number, root: number, spread: number, drop: number) {
    const x = spread * s;
    p(
      a[0],
      0,
      root,
      x * 0.57,
      root,
      x,
      root + drop * 0.44,
      x * 0.85,
      root + drop,
      x * 0.64,
      root + drop * 0.63,
      x * 0.39,
      root + drop * 0.8,
      x * 0.48,
      root + drop * 0.34,
      0,
      root + 3,
    );
    p(
      a[2],
      0,
      root,
      x * 0.62,
      root,
      x,
      root + drop * 0.44,
      x * 0.6,
      root + drop * 0.27,
      0,
      root + 2,
    );
    p(
      a[1],
      x * 0.61,
      root + drop * 0.27,
      x,
      root + drop * 0.44,
      x * 0.85,
      root + drop * 0.83,
    );
    line(a[3], 0.6, 0, root, x * 0.59, root, x, root + drop * 0.44);
  }

  function spear() {
    const h =
      (lance ? 37 : glaive ? 25 : pike ? 19 : tri ? 18 : javelin ? 11 : 16) +
      curve * 0.5;
    const w =
      (lance
        ? 5.6
        : glaive
          ? 5
          : tri
            ? 2.45
            : pike
              ? 2.25
              : javelin
                ? 2.95
                : 4.65) * scale;
    const bend = glaive ? -6 - curve * 1.7 : (lance ? -0.25 : -0.98) * curve;
    if (tri) {
      for (const s of sides) {
        const x = s * (7 + scale * 2 + guard * 0.5);
        const root = y - 4;
        const tip = root - h * 0.35;
        const sweep = s * (curve - 1) * 0.84 + bend * 0.45;
        p(
          m[1],
          0,
          y + 3,
          x * 0.76,
          y,
          x + s * 1.2,
          root,
          x + s * 1.2,
          tip,
          x - s * 1.1,
          tip,
          x - s * 1.1,
          root,
          0,
          y - 1,
        );
        line(m[3], 0.94, 0, y - 1, x - s * 1.1, root, x - s * 1.1, tip);
        line(m[2], 1, 0, y + 2, x * 0.72, y - 1, x, root);
        point(x, tip, h * 0.35, w * 0.84, sweep);
      }
    } else if (pike) {
      for (const s of sides) {
        const x = s * (5.6 + guard * 0.84);
        p(m[1], 0, y + 3, x, y - 3, x * 0.83, y + 2, 0, y + 7);
        line(steel, 0.9, 0, y + 3, x, y - 3);
      }
    } else if (lance) {
      // A tournament lance broadens below the steel tip, ending in a vamplate.
      const k = 6 + guard * 0.67;
      const r = 2.8 + scale * 1.25;
      p(m[1], -r, y - 4, r, y - 4, k, -6, -k, -6);
      p(m[3], -r, y - 4, 0, y - 4, -k * 0.2, -6, -k, -6);
      for (let j = 0; j < 3; j++) {
        const z = (y + 2) * (1 - j * 0.26) - j * 1.7;
        p(a[j === 1 ? 2 : 1], -r, z, r, z - 2, r, z + 0.37, -r, z + 2);
      }
      band(-6.3, k, 1.8, m);
    } else if (javelin) {
      line(ink, 1.95, 0, -16, -6, -12, -6, -7, -3, -7, 0, -14);
      line(d.hide[3], 0.84, 0, -16, -6, -12, -6, -7, -3, -7, 0, -14);
      band(-15, shaft + 0.65, 2, d.hide);
    } else if (glaive) {
      p(m[2], 0, y, w * 1.48, y - 5, w * 1.17, y, 0, y + 3);
      line(m[3], 0.78, 0, y, w * 1.48, y - 5);
    } else if (theme === "classic") pennon(-1, y + 2, 8, 11);
    if (f.shape) {
      forgedForm(d, 0, y - 1, h + 6, Math.max(3.2, w * 0.93), bend);
    } else if (lance) {
      const tip = die.point
        .slice(3)
        .map((val, i) => (i % 3 ? val * 0.63 : 6 + val * 0.4));
      point(0, y, h, w, bend, [0, -9, 9, 6, -3, 3, ...tip]);
    } else point(0, y, h, w, bend);
    if (lance) mark(bend * 0.52, y - h * 0.74, w * 0.28);
    else mark(bend * 0.12, y - h * 0.35, w * 0.47);
  }

  function spike(
    x: number,
    root: number,
    angle: number,
    h: number,
    w: number,
    c = m,
  ) {
    const dx = Math.sin(angle),
      dy = -Math.cos(angle);
    const tip: [number, number] = [x + dx * h, root + dy * h];
    p(c[1], x + dy * w, root - dx * w, ...tip, x - dy * w, root + dx * w);
    p(c[3], x + dy * w, root - dx * w, ...tip, x, root);
    line(c[4], 0.57, x + dy * w, root - dx * w, ...tip);
  }

  function cudgel() {
    const h = large ? 23 : 15;
    const w = (large ? 8.6 : 5.3) * scale;
    // Open grain along the long axis, full bark and knots on the dark side.
    const knots =
      theme === "classic"
        ? [
            0, -3, 3, 3, -7, 4, 5, -8, 7, 7, -9, 10, 9, -7, 10, 10, -4, 7, 10.4,
            1, 6,
          ]
        : [
            0,
            -3,
            3,
            ...die.face
              .slice(3)
              .map((v, i) => (i % 3 ? v * 0.85 + Math.sign(v) * 1.25 : v)),
          ];
    if (large)
      for (const s of sides) {
        spike(s * w * 0.34, y - h * 0.28, s * 1.23, w * 0.88, 1.9, t);
        spike(s * w * 0.26, y - h * 0.08, s * 1.34, w * 0.65, 1.45, t);
      }
    section(
      knots,
      (u, v) => [w * v * 0.1 + curve * (u * 0.1) ** 2, y + 5 - h * u * 0.1],
      0.61,
    );
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * w * 0.36;
      line(
        i === 0 ? m[3] : m[1],
        0.68,
        x,
        y + 2,
        x + curve * 0.21 - 0.56,
        y - h * 0.2,
        x + curve * 0.5 + 0.29,
        y - h * 0.39,
      );
    }
    const knot = y - h * 0.46;
    oval(m[0], curve * 0.46, knot, 1.56, 2.52);
    oval(m[2], curve * 0.46, knot, 1, 1.87);
    mark(curve * 0.46, knot, 1.52);
    if (large || grade >= 2) {
      for (const z of [y - 1, y - h * 0.28]) {
        band(z, w * 0.76, 1.58, t);
        for (const s of sides) oval(t[3], w * s * 0.46, z, 0.64);
      }
    }
  }

  function mace() {
    const r = (star ? 6.2 : 5.65) * scale;
    if (star) {
      const n =
        theme === "dwarf"
          ? 6
          : theme === "necro"
            ? 5
            : theme === "dragon"
              ? 10
              : 8;
      for (let j = 0; j < n; j++) {
        const angle = (j * 2 * Math.PI) / n;
        if (Math.cos(angle) < -0.93) continue;
        const x = Math.sin(angle) * r * 0.77,
          z = y - Math.cos(angle) * r * 0.77;
        spike(x, z, angle + 0.13 * curve, r * (j % 2 ? 1 : 1.3), r * 0.35);
      }
      oval(m[0], 0, y, r, r);
      oval(m[2], -0.6, y - 1, r * 0.88, r * 0.8);
      oval(m[3], -1, y - 2, r * 0.66, r * 0.56);
      section(die.face, (u, v) => [v * r * 0.068, y - u * r * 0.078]);
    } else {
      // The vanes meet at a crown, leaving narrow shadow channels between them.
      const head = y - r * 0.55;
      oval(m[0], 0, head, r, r * 1.26);
      for (const s of sides) {
        section(
          die.face,
          (u, v) => [
            s * u * r * 0.148,
            head + v * r * 0.116 + (u * 0.1) ** 2 * curve,
          ],
          0.47,
        );
        const x = s * r * 0.86;
        p(
          m[0],
          0,
          y + 6,
          x,
          head + r * 0.43,
          x,
          head - r * 0.62,
          0,
          head - r * 1.47,
        );
        p(
          m[2],
          0,
          y + 5,
          x * 0.78,
          head + r * 0.38,
          x * 0.78,
          head - r * 0.57,
          0,
          head - r * 1.4,
        );
        line(
          m[3],
          0.66,
          0,
          y + 4,
          x * 0.74,
          head - r * 0.16,
          0,
          head - r * 1.42,
        );
      }
      p(m[1], 0, y + 5, -r * 0.42, head, 0, head - r * 1.46, r * 0.42, head);
      p(m[3], 0, y + 4, -r * 0.37, head, 0, head - r * 1.46);
      band(head - r * 1.34, r * 0.55, 1.56, m);
      if (grade >= 2) spike(0, head - r * 1.37, 0, 5, 1.83);
    }
    mark(0, y - 4.1, r * 0.22);
  }

  if (axe) {
    const w = (light ? 10.8 : id === "greataxe" ? 19 : 13.5) * scale;
    const h =
      (light ? 7.6 : id === "greataxe" ? 17 : large ? 13 : 10.4) * scale;
    if (id === "twinaxe") bit(1, w, h);
    else if (id === "greataxe") bit(1, w * 0.52, h * 0.62);
    else if (light && theme !== "pirate") poll(1, w * 0.52, 3.2);
    else beak(1, w * (halberd ? 0.85 : 0.65), halberd ? 7 : 1);
    bit(-1, w, h);
    if (halberd || id === "greataxe")
      point(0, y, halberd ? 21 : 12, 3.36 * scale, -curve * 0.7);
  } else if (pole) spear();
  else if (f.shape && (club || star || id === "mace")) {
    const h = (large ? 36 : club ? 24 : 22) + reach * 0.38;
    const w = (large ? 6.6 : club ? 4.7 : 5.25) * scale;
    const spine = forgedForm(d, 0, y + 4, h, w, curve * 1.24);
    if (!club)
      for (const s of sides)
        for (const u of [0.34, 0.65]) {
          const [x, z] = spine(u);
          spike(
            x + s * w * 0.72,
            z,
            s * (star ? 1.39 : 1.04),
            w * (star ? 1.16 : 0.76),
            w * 0.26,
          );
        }
    mark(...spine(0.55), Math.min(w * 0.35, 1.6));
  } else if (club) cudgel();
  else if (star || id === "mace") mace();
  else if (id === "pick") {
    beak(-1, 17 * scale, 5.6);
    poll(1, 7 * scale, 3.1);
    mark(-6 * scale, y + 0.13 * (5.6 + curve * 1.55), 1.24);
  } else {
    const w = (light ? 8.44 : large ? 14.6 : 11.6) * scale;
    const h = (light ? 4.89 : large ? 10.35 : 6.5) * scale;
    poll(-1, w, h);
    if (id === "warhammer") {
      beak(1, w, 3.5);
      spike(0, y - 2, 0, 6, 1.9);
    } else poll(1, w * (light ? 0.66 : 1), h * (light ? 0.67 : 1));
  }

  if (f.shape && (axe || (!pole && !club && !star && id !== "mace"))) {
    const offset = halberd ? 12 : large ? 8 : 4;
    forgedForm(
      d,
      0,
      y - offset,
      (large ? 21 : 15) + 0.5 * length,
      (large ? 4.6 : 3.3) * scale,
      -curve * 0.5,
    );
  }
  const socket = y + (pole && !halberd ? 1 : 0);
  const lip = socket + 4.25;
  const r = shaft + 0.78 + guard * 0.29;
  const foot = end + [0, 2, 3.8, 5.3, 4, 4.2][f.pommel];
  const horn = (
    s: number,
    x: number,
    z: number,
    w: number,
    h: number,
    palette = m,
  ) => {
    p(
      palette[1],
      x,
      z - 1,
      x + w * s * 0.67,
      z + h * 0.21,
      x + w * s,
      z + h,
      x + w * s * 0.46,
      z + h * 0.43,
      x,
      z + 1,
    );
    line(
      palette[3],
      0.93,
      x,
      z - 1,
      x + w * s * 0.67,
      z + h * 0.21,
      x + w * s,
      z + h,
    );
  };
  switch (theme) {
    case "elf":
      for (const s of sides) {
        const x = s * (6 + guard * 0.5);
        p(
          a[1],
          0,
          lip + 2,
          x * 0.83,
          lip - 1,
          x,
          lip - 7,
          x * 0.53,
          lip - 3,
          0,
          lip,
        );
        line(a[3], 0.71, 0, lip + 1, x * 0.71, lip - 2, x, lip - 7);
      }
      horn(1, 0, foot, 4, 5);
      break;
    case "dwarf":
      band(lip + 2, r + 0.84, 3, m);
      band(end - 1, shaft + 1.2, 2.4, m);
      for (const s of sides) {
        d.rect(t[1], s * 4 - 1.6, socket - 3, 3.2, 6);
        d.rect(m[3], s * 4 - 1.6, socket - 3, 3.2, 1.3);
        oval(ink, s * 4, socket, 0.88, 0.88, 4);
      }
      break;
    case "orc":
      for (let i = 0; i < 2; i++)
        spike(-1, lip + i * 3, -2.14, 8 - i * 2.35, 1.69);
      line(a[1], 1.53, -3, lip - 3, 3, lip + 3, -2, lip + 5);
      spike(1, foot - 1, 2.34, 6, 1.48);
      break;
    case "imperial":
      if (id === "maul") {
        spike(0, socket - 7, 0, 12, 4.5);
        for (const s of sides) spike(s * 6, socket - 7, s * 0.36, 9, 2.8);
      }
      pennon(1, lip, pole ? 14 : 11, pole || id === "maul" ? 19 : 12);
      for (const s of sides) {
        const x = s * (4 + guard * 0.43);
        p(m[2], 0, socket, x, socket - 3, x, lip - 3, 0, lip + 1);
        line(steel, 0.63, x, socket - 3, x, lip - 3, 0, lip + 1);
      }
      band(end - 0.9, shaft + 0.57, 1.15, a);
      break;
    case "barbarian":
      for (const s of sides) horn(s, 0, lip, 7, 9, s === 1 ? haft : m);
      for (let j = 0; j < 3; j++)
        line(d.hide[3], 0.96, -r, lip + j, r, lip + j - 2);
      line(d.hide[2], 1.16, 0, foot, -4, foot + 2, -5, foot + 6);
      oval(m[3], -5, foot + 5, 1.13, 1.69, 5);
      break;
    case "demon":
      for (const s of sides) {
        horn(s, 0, lip, 9 + guard * 0.42, -8);
        horn(s, 0, lip + 1, 6, 7, a);
        horn(s, 0, foot - 1, 4, 5);
      }
      break;
    case "necro":
      for (let j = 0; j < 3; j++)
        for (const s of sides) horn(s, 0, lip + j * 2.46, 7 - j * 1.14, 4.5);
      spike(0, foot, Math.PI, 7, 1.83);
      break;
    case "celestial":
      for (const s of sides)
        for (let j = 0; j < 3; j++) {
          const x = s * ((pike ? 15 : 10) - 1.9 * j),
            z = lip - (pike ? 10 : 5) + 2.67 * j;
          p(m[1], 0, lip + j, x, z, x * 0.73, z + 3, 0, lip + j + 2);
          line(steel, 0.89, 0, lip + j, x, z);
        }
      oval(m[3], 0, foot + 2, 3.29, 3.29, 12);
      oval(ink, 0, foot + 2, 2.27, 2.27, 12);
      break;
    case "pirate":
      // A captain's lanyard and a single boarding hook.
      line(
        ink,
        2.13,
        0,
        foot,
        -5,
        foot + 2,
        -6,
        foot - 3,
        -4,
        end - 4,
        0,
        end - 4,
      );
      line(
        a[2],
        1,
        0,
        foot,
        -5,
        foot + 2,
        -6,
        foot - 3,
        -4,
        end - 4,
        0,
        end - 4,
      );
      line(m[1], 2.65, 0, lip, 6, lip + 6, 10, lip + 4, 10, lip);
      line(m[3], 0.92, 0, lip, 6, lip + 5, 9, lip + 4, 10, lip);
      spike(10, lip + 1, -0.38, 4, 1.86);
      break;
    case "dragon":
      if (lance)
        for (let j = 0; j < 3; j++)
          spike(3, y - 6 - j * 7, 1.11, 10 - j * 2, 2.9);
      for (let j = 0; j < 3; j++) {
        const x = 9 - 1.75 * j,
          z = lip + 2 * j;
        p(m[0], 0, z, x, z - 4, x * 0.67, z + 1, 0, z + 4);
        p(m[2], 0, z, x, z - 4, x * 0.6, z, 0, z + 2);
        line(a[2], 0.64, 0, z, x, z - 4);
      }
      horn(-1, 0, foot, 4, 5);
      break;
  }

  // The head and its socket are a single forged assembly. Leave a clear
  // strip below the eye for every rune, even on the shortest hand axe.
  const k = r + 0.26;
  p(
    metal,
    -k,
    lip - 1,
    -k,
    socket - 2,
    0,
    socket - 4,
    k,
    socket - 2,
    k,
    lip - 1,
    0,
    lip + 1,
  );
  p(t[2], -k, lip - 1, -k, socket - 2, 0, socket - 4, 0, lip);
  line(t[3], 0.77, -k, lip - 1, -k, socket - 2, 0, socket - 4, k, socket - 2);
  band(lip, r + 0.3, 1.4 + guard * 0.29, t);
  if (grade >= 2) band(lip + 2, r - 0.44, 1.09, a);
  if (grade >= 4) {
    for (const s of sides) {
      const x = s * (5.6 + guard * 0.68);
      p(t[1], 0, socket, x, lip + 1, x * 0.64, lip + 4, 0, lip);
      line(jewel[2], 0.77, 0, socket, x, lip + 1);
      if (grade === 5) {
        const z = lip + 9 + s;
        const u = s * 8.83;
        p(m[1], u - 1.91, z, u + s * 0.5, z - 3.85, u + 1.9, z, u, z + 3.1);
        line(jewel[2], 0.92, u - 1.91, z, u + s * 0.5, z - 3.85, u, z + 1.74);
      }
    }
  }
  gem(
    0,
    socket,
    1.29 + 0.29 * grade,
    1.62 + 0.31 * grade,
    a,
    theme === "dwarf" ? 8 : grade > 1 ? 4 : 6,
  );
  const start = lance ? y - 22 : lip + (grade >= 2 ? 3 : 1.65);
  const stop = lance ? y - 5 : -6;
  if (f.runes) {
    line(ink, shaft * 1.43, 0, start, 0, stop);
    line(t[1], shaft, 0, start, 0, stop);
  }
  d.runeSite = (_, u) => [
    0,
    start + (stop - start) * u,
    Math.min(1.14, ((stop - start) * 0.37) / Math.max(1, f.runes ?? 0)),
  ];
}
