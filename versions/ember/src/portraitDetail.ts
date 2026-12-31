import { type Look, skin, locks, cloaks, eyes } from "./portraitStyle";
import type { pixelTools } from "./pixelPortrait";

type Tools = ReturnType<typeof pixelTools>;
const ink = "140e21",
  bronze = "81442e",
  gold = "e49b3f",
  shine = "ffe68d",
  white = "fff8dd";
function mix(a: string, b: string, t = 0.5) {
  return [0, 2, 4]
    .map((i) =>
      Math.round(
        parseInt(a.slice(i, i + 2), 16) * (1 - t) +
          parseInt(b.slice(i, i + 2), 16) * t,
      )
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
}

// Use an independent deterministic sky so changing a hairstyle never moves a star.
export function nightscape(
  { r, disc, line, poly, star }: Tools,
  sky: string[],
  scene: number,
) {
  const [night, blue, violet, rose, light, hill, forest] = sky;
  let seed = scene + 181;
  function rand(n: number) {
    seed = (seed * 16807) % 2147483647;
    return Math.floor((seed * n) / 2147483647);
  }
  r(rose, 0, 0, 256, 256);
  for (let i = 0; i < 18; i++) {
    const j = Math.floor(i / 6),
      color = mix(sky[j], sky[j + 1], (i % 6) / 6);
    r(color, 0, i * 7, 256, 7);
    for (let x = 0; x < 256; x += 2) r(color, x, 7 * i - 1, x % 4 ? 1 : 2);
  }
  for (let i = 0; i < 110; i++) {
    const x = rand(256),
      y = rand(98);
    if (i % 11 === 0) star(light, x, y);
    else r(i % 4 ? rose : light, x, y);
  }
  for (let i = 3; i > 0; i--)
    disc(mix(blue, rose, (4 - i) * 0.3), 45, 53, 30 + i * 4);
  disc(light, 45, 53, 30);
  const pearl = mix(rose, light, 0.68);
  if (scene === 4) disc(night, 49, 49, 26);
  else if (scene !== 1)
    for (const [x, y, a] of [
      [27, 50, 5],
      [33, 58, 8],
      [42, 61, 4],
      [32, 33, 3],
      [56, 36, 5],
      [63, 39, 3],
      [50, 73, 4],
    ])
      disc(pearl, x, y, a);
  for (let i = 0; i < 15; i++) {
    const x = rand(256) - 28,
      y = 53 + rand(57),
      w = 16 + rand(36);
    const color = mix(y < 75 ? blue : violet, rose, 0.5);
    poly(color, x, y, (x + w / 3) | 0, y - 3, x + w - 15, y - 4, x + w, y);
    r(color, x + 6, y + 2, w, 1);
    r(light, x + 12, y + 4, Math.floor(w * 0.5));
  }
  for (let x = -10; x < 290; x += 39) {
    const y = 95 + rand(32);
    poly(hill, x - 57, 167, x, y, x + 12, y + 15, x + 19, y + 18, x + 62, 167);
    poly(violet, x - 39, y + 48, x, y, x - 5, y + 20, x - 12, y + 19);
    poly(
      rose,
      x - 13,
      y + 16,
      x,
      y,
      x + 10,
      y + 13,
      x + 2,
      y + 7,
      x,
      y + 11,
      x - 3,
      y + 8,
    );
  }
  r(forest, 0, 165, 256, 91);
  if (scene !== 2) {
    for (const [x, y, w] of [
      [12, 130, 6],
      [203, 110, 7],
      [242, 120, 11],
      [224, 80, 10],
    ]) {
      r(forest, x - w, y, 2 * w, 90);
      r(hill, x - w, y, Math.floor(w * 0.6), 49);
      poly(forest, x - w - 4, y, x, y - 4 * w, x + w + 4, y);
      poly(hill, x - w - 3, y - 1, x, y - 4 * w, x - 3, y - 4);
      r(forest, x - w - 2, y + 3, 2 * w + 4, 3);
      r(rose, x - w - 2, y + 3, w, 1);
      line(forest, x, y - 4 * w, x, y - 4 * w - 10);
      poly(rose, x, y - 4 * w - 10, x + 12, y - 4 * w - 8, x, y - 4 * w - 5);
      for (let j = 0; j < 4; j++)
        for (const a of [-4, 3]) {
          const b = y + 10 + 12 * j;
          r(night, x + a - 2, b, 5, 8);
          r(j % 2 ? rose : light, x + a - 1, b + 1, 2, 6);
        }
    }
  }
  for (let i = 0; i < 37; i++) {
    const x = rand(256),
      y = 119 + rand(57) - (scene === 2 ? 34 : 0);
    const c = i < 20 ? forest : "161128";
    r(c, x - 1, y, 3, 120);
    for (let j = 1; j <= 6; j++) {
      const a = y + j * 8,
        w = j * 3;
      poly(
        c,
        x - w,
        a + rand(5),
        x,
        a - 14,
        x + w,
        a,
        x + 2,
        a - 2,
        x - 3,
        a + 2,
      );
      line(c, x - w - 2, a + 4, x, a - 6, x + w + 2, a + 3);
    }
  }
  for (let i = 0; i < 48; i++)
    r(i % 3 ? rose : light, rand(256), 140 + rand(98), 1, 1 + rand(2));
}

// The temples stay under the same helmet. Each profile has its own cheek
// width, jaw corners and chin on the 64-unit grid used by both render sizes.
// Order follows settings.face and the serialized avatar index.
const profiles = [
  { cheek: 0, height: 34, jaw: 2, angle: 39, chin: 3, length: 0 },
  { cheek: 2, height: 33, jaw: 0, angle: 39, chin: 4, length: -2 },
  { cheek: 1, height: 34, jaw: 0.75, angle: 41, chin: 5.5, length: 0 },
  { cheek: -1, height: 33, jaw: 2.5, angle: 42, chin: 3, length: 3 },
  { cheek: 1, height: 32, jaw: 4, angle: 39, chin: 1, length: 1 },
  { cheek: 2, height: 32, jaw: 2.5, angle: 37, chin: 2, length: 2 },
];
export function facePlanes(
  s: Look,
  { shape, poly, line, r }: Tools,
  detail: boolean,
) {
  const [, sd, sm, sb, sl] = skin[s.skin];
  const p = profiles[s.face],
    dwarf = s.race === 2;
  const l = (dwarf ? 14 : 16) + s.sex,
    right = (dwarf ? 47 : 44) - s.sex,
    chin = Math.max(
      43,
      (s.race === 3 ? 43 : s.race === 1 ? 46 : 45) + p.length,
    );
  const cheekL = l - p.cheek,
    cheekR = right + p.cheek,
    cheekY = p.height,
    jawL = l + p.jaw + s.sex * 0.5,
    jawR = right - p.jaw - s.sex * 0.5,
    jawY = Math.min(chin - 2, p.angle),
    chinL = 28 - p.chin,
    chinR = 28 + p.chin;
  // Follow the outline with stepped, successively lighter planes. The face
  // turns left, leaving a wider band of reflected light on the far jaw.
  const near = (d: number) => [
    chinL,
    chin - d,
    (chinL + jawL) / 2 + d,
    chin - (chin - jawY) * 0.35 - d,
    jawL + d,
    jawY - d,
    cheekL + d,
    cheekY,
  ];
  const far = (d: number) => [
    cheekR - d,
    cheekY,
    jawR - d,
    jawY - d,
    (jawR + chinR) / 2 - d,
    chin - (chin - jawY) * 0.4 - d,
    chinR,
    chin - d,
  ];
  shape(
    sm,
    l,
    22,
    l + 2,
    18,
    23,
    13.5,
    29,
    12,
    37,
    13,
    42,
    17,
    right,
    22,
    ...far(0),
    ...near(0),
  );
  const mid = mix(sb, sm),
    warmth = mix(sb, sl, 0.48),
    shade = mix(sm, sd);
  if (detail) {
    poly(shade, 36, 16, right - 0.5, 22, ...far(0.5), 27, chin - 0.5, 34, 37);
    poly(
      sd,
      38,
      21,
      right - 1,
      23,
      cheekR - 1,
      cheekY,
      jawR - 1,
      jawY - 1,
      33,
      chin - 2,
      38,
      35,
    );
    poly(mid, l + 0.75, 22, 24, 14, 33, 14, 40, 20, ...far(1.5), ...near(0.75));
  }
  poly(
    sb,
    l + 1,
    23,
    24,
    15,
    32,
    15,
    37,
    20,
    38,
    27,
    35,
    31,
    37,
    34,
    32,
    38,
    30,
    chin - 1.5,
    ...near(1.25),
  );
  if (detail) {
    poly(
      warmth,
      l + 1.5,
      23,
      22,
      16.5,
      29,
      14,
      36,
      18,
      30,
      21,
      26,
      28,
      23,
      32,
      cheekL + 1.5,
      cheekY,
    );
    // Narrow rim light and the break in the cheek plane below the cheekbone.
    line(sl, l + 1, 26, cheekL + 0.75, cheekY, jawL + 0.75, jawY - 0.75);
    poly(warmth, cheekL + 1.5, cheekY, 22, 33.5, 24, 36, jawL + 2, jawY - 0.75);
    poly(
      sm,
      36,
      29,
      cheekR - 2,
      cheekY,
      jawR - 2,
      jawY - 1,
      chinR,
      chin - 1.5,
      34,
      38,
      38,
      34,
    );
    poly(
      shade,
      39,
      30,
      cheekR - 1,
      cheekY,
      jawR - 1,
      jawY - 1,
      jawR - 3,
      jawY - 1,
      37,
      37,
      39,
      34,
    );
    poly(mid, 33, 38, 36, 36, 35, 38.5, 31, chin - 2, 31, 41);
    poly(mid, 31, 33, 37, 32.5, 39, 34, 35, 36, 31, 39, 29, 36);
    poly(warmth, 29, 34, 35, 33, 37, 34.25, 32, 36, 30, 35);
    poly(
      warmth,
      25,
      chin - 2.5,
      29,
      chin - 3,
      30,
      chin - 2.25,
      27,
      chin - 1.75,
    );
    poly(mid, 24, 40, 27, 40.5, 31, 40, 29, 41.5, 26.5, 41.5);
    line(shade, 26.25, 40.75, 29.5, 40.75, 31, 40.25);
    line(warmth, 20, 36.5, 21.75, 37, 23, 37);
    line(mix(sb, mid), 33.25, 36.75, 35.5, 35.75, 36.5, 35.75);
    for (const [x, y, w] of [
      [31, 36, 1],
      [34, 35.5, 1.25],
      [35, 35, 0.75],
      [22, 36, 0.75],
    ])
      r(warmth, x, y, w, 0.5);
  }
  poly(sl, l + 2, 22, 24, 17, 30, 17, 26, 22, 23, 26, l + 2, 27);
  // Cast shadows beneath the brim, hood or individual locks.
  if (s.head >= 2) {
    const tip = s.head === 2 ? 19 : s.head === 3 ? 24 : 23;
    poly(
      sm,
      l + 1,
      22,
      26,
      15,
      36,
      17,
      right - 1,
      23,
      39,
      29,
      35,
      tip + 1,
      29,
      tip,
      20,
      26,
      l + 1,
      28,
    );
    poly(shade, 19, 20, 30, 16, 38, 19, 42, 26, 36, tip, 29, tip - 1, 19, 24);
  } else if (s.hair !== 5) {
    const tip = [3, 8, 11].includes(s.hair) ? 23 : s.hair === 6 ? 19 : 21;
    poly(
      sm,
      l + 1,
      22,
      28,
      15,
      38,
      19,
      41,
      28,
      34,
      tip + 1,
      31,
      tip,
      27,
      tip + 3,
      28,
      tip + 1,
      22,
      tip + 4,
      19,
      25,
      l + 1,
      28,
    );
  }
  return { l, right, chin, jawL, jawR, jawY };
}

// Quarter units are individual HD pixels. Coordinates match the 64-unit rig.
export function portraitDetail(
  s: Look,
  { r, line, poly, shape, disc, star }: Tools,
) {
  const [, sd, sm, sb, sl] = skin[s.skin],
    [, hd, hm, hb, hl] = locks[s.locks],
    [, cd, cm, cb, cl] = cloaks[s.cloak],
    [, eye, glow] = eyes[s.eyes];
  const blush = mix(sb, sm),
    shade = mix(sd, sm),
    dark = mix(sd, ink),
    root = mix(hd, hm),
    glint = mix(hb, hl);
  const elf = s.race === 1,
    dwarf = s.race === 2,
    small = s.race === 3;
  function jewel(x: number, y: number, a: number) {
    const b = a + 1;
    shape(bronze, x - a, y, x, y - b, x + a, y, x, y + b);
    poly(gold, x - a + 0.5, y, x, y - b + 0.5, x + a - 0.5, y, x, y + b - 1);
    line(white, x - a + 1, y, x, y - b + 1, x + 1, y - b + 2);
    line(shine, x + 1, y + b - 2, x + a - 0.75, y);
    const w = a * 0.57,
      h = b * 0.69;
    poly(mix(eye, ink), x - w, y, x, y - h, x + w, y, x, y + h);
    poly(eye, x - w, y, x, y - h, x + 0.5, y + 1, x, y + h);
    poly(glow, x - w, y, x, y - h, x - 0.5, y, x, y + h - 0.75);
    line(glow, x + 0.5, y + 1, x + w - 0.25, y);
    disc(white, x - 0.75, y - 0.75, 0.5);
    disc(white, x + 0.75, y + 0.25, 0.25);
  }
  function eyeDetail(x: number, y: number, w: number, side: number) {
    const mid = x + w / 2,
      outer = x + (side < 0 ? 0 : w);
    const h = small ? 4.75 : 4;
    poly(
      mix(sm, sd, 0.2),
      x - 0.5,
      y,
      x + 1,
      y - 1,
      mid,
      y - 1.25,
      x + w,
      y - 0.75,
      x + w + 0.5,
      y + 1,
      x + w - 1,
      y + h - 1,
      mid,
      y + h + 0.25,
      x,
      y + h - 1,
    );
    poly(
      white,
      x,
      y + 0.5,
      mid,
      y,
      x + w,
      y + 0.25,
      x + w - 0.25,
      y + h - 1.5,
      x + w - 2,
      y + h - 0.25,
      x + 1,
      y + h - 0.5,
    );
    poly(
      "d3bdc4",
      x,
      y + 0.5,
      mid,
      y - 0.25,
      x + w,
      y + 0.25,
      x + w - 0.25,
      y + 1.5,
      mid,
      y + 1.25,
      x + 0.5,
      y + 2,
    );
    const iris = x + (side === 1 ? 3.5 : 3),
      cy = y + h / 2;
    disc(ink, iris, cy, 2.25, h / 2 + 0.25);
    disc(eye, iris, cy, 1.75, h / 2 - 0.25);
    poly(
      mix(eye, ink),
      iris - 1.5,
      cy - 1,
      iris,
      cy - 1.75,
      iris + 1.5,
      cy - 1,
      iris + 1.5,
      cy,
      iris,
      cy + 0.5,
      iris - 1.5,
      cy,
    );
    poly(
      glow,
      iris - 1.5,
      cy + 0.25,
      iris,
      cy + 1,
      iris + 1.5,
      cy,
      iris + 1,
      cy + 1.25,
      iris,
      cy + 1.5,
      iris - 1,
      cy + 1.25,
    );
    disc(ink, iris - 0.25, cy - 0.5, 1, 1.5);
    disc(white, iris - 0.75, cy - 1, 0.5);
    disc(white, iris + 1, cy + 0.5, 0.25);
    r(mix(glow, white), iris - 0.25, cy + 1.5, 0.75, 0.5);
    poly(
      ink,
      x - 0.5,
      y + 0.75,
      x + 0.5,
      y - 0.5,
      mid,
      y - 1,
      x + w - 0.5,
      y - 0.75,
      x + w + 0.75,
      y,
      x + w - 0.25,
      y + 0.75,
      mid,
      y + 0.25,
      x + 1,
      y + 0.5,
      x,
      y + 1.5,
    );
    poly(
      ink,
      outer - side * 2,
      y,
      outer + side * (s.sex ? 2 : 1),
      y - (s.sex ? 1.5 : 0.75),
      outer,
      y + 1.75,
    );
    if (s.sex) line(ink, outer - side, y, outer + side * 0.5, y - 2);
    line(
      shade,
      outer,
      y + h - 1.75,
      outer - side * 1.25,
      y + h - 0.75,
      mid,
      y + h,
    );
  }
  function face(right: number, chin: number, blink: boolean) {
    if (s.hair === 5 && s.head < 2) {
      line(sl, 19, 18, 23, 14.75, 28, 13.5);
      poly(sl, 22, 17, 26, 15, 30, 14.75, 27, 16.75);
      disc(mix(sl, white), 23, 16, 0.5);
    }
    if (elf) {
      shape(sm, 16, 31, 11, 25, 12, 31, 17, 35);
      line(sl, 12, 27, 16, 31);
      shape(sb, 40, 29, 47, 27, 57, 21, 53, 30, 48, 36, 44, 37, 40, 36);
      poly(sl, 41, 30, 47, 27.75, 55.75, 22.5, 50, 27.75, 45, 29.5);
      poly(
        sm,
        41,
        32,
        45,
        30,
        49,
        29,
        54,
        25,
        50,
        31.5,
        46,
        34,
        44,
        36,
        42,
        35,
      );
      poly(sd, 43, 32, 49, 30, 52, 28, 49, 31, 46, 32, 44, 35);
      poly(shade, 41, 31, 44, 30, 46, 30, 44, 32, 43, 35, 41, 35);
      poly(blush, 49, 28, 55, 24, 52, 28, 50, 29);
      line(dark, 44, 32, 46, 31, 48, 31);
      line(mix(sl, white), 47, 27.75, 51, 25.25);
      line(sb, 44.25, 34.75, 46.25, 32.75, 48.5, 32);
      line(sl, 46, 34, 50, 31, 53.5, 26);
      for (const x of [49, 50.5]) {
        line(bronze, x, 34 - (x - 49), x - 1.5, 31 - (x - 49));
        line(shine, x + 0.25, 34 - (x - 49), x - 1, 31 - (x - 49));
      }
      disc(gold, 46, 35, 0.75);
      disc(white, 45.75, 34.75, 0.25);
    } else {
      const a = small ? 6 : 4,
        x = right - 1;
      const edge = x + a;
      shape(
        sm,
        x - 3,
        30,
        x - 1,
        27.5,
        x + 1,
        26.75,
        edge - 0.5,
        28,
        edge,
        31,
        edge - 1,
        34,
        x + 1,
        36.75,
        x - 1,
        37,
        x - 2.75,
        35.5,
      );
      poly(
        sb,
        x - 2.5,
        30,
        x - 1,
        28,
        x + 1,
        27.25,
        edge - 1,
        28.5,
        edge - 0.75,
        31,
        edge - 2,
        33,
        x + 1,
        30,
      );
      poly(
        shade,
        x - 2.5,
        30.5,
        x,
        29,
        x + 1.5,
        29.5,
        edge - 1.25,
        31,
        x + 1,
        34,
        x - 1,
        36,
        x - 2.5,
        35,
      );
      poly(
        blush,
        x - 1.5,
        35,
        x + 1,
        34,
        edge - 1,
        31,
        edge - 1.5,
        34,
        x + 0.5,
        36,
        x - 1,
        36,
      );
      poly(
        sd,
        x - 1.5,
        32,
        x,
        30,
        x + 1.25,
        30,
        x + 1.5,
        31.5,
        x,
        31,
        x + 0.75,
        33,
        x - 1,
        34,
      );
      line(sl, x - 2, 30, x, 28, x + 1, 28, edge - 1, 29.5);
      line(sb, x + 0.5, 34, x + 1.75, 32.5, x + 1.75, 31);
      line(dark, x - 1.5, 32, x, 30.5, x + 0.75, 30.75);
      line(sb, x - 2.5, 33, x - 1.75, 32.75, x - 1.25, 33.5);
      r(sb, x - 0.5, 35, 1.25, 0.5);
    }
    if (s.style === 2 || elf) {
      disc(bronze, right, 36, 1);
      disc(shine, right, 36, 0.75);
      r(gold, right, 36, 1, 4);
      jewel(right, 40, 2.5);
    }
    const y = small ? 28 : 29;
    for (const [x, w, k] of [
      [18.5, 6, -1],
      [29, 8.75, 1],
    ]) {
      const mid = x + w / 2;
      poly(
        blush,
        x - 0.25,
        y - 2,
        mid,
        y - 3,
        x + w + 0.25,
        y - 2,
        x + w,
        y + 2,
        mid,
        y + 5,
        x,
        y + 2,
      );
      poly(sl, x, y + 5.25, mid, y + 4.5, x + w - 1, y + 4.75, mid, y + 6.25);
      line(sm, x, y - 0.75, mid, y - 2, x + w, y - 1.25);
      if (blink)
        poly(
          ink,
          x - 0.5,
          y + 1,
          mid,
          y + 2.5,
          x + w + 0.5,
          y + 1,
          x + w - 1,
          y + 2.75,
          mid,
          y + 3.25,
          x + 1,
          y + 2.75,
        );
      else eyeDetail(x, y, w, k);
      const tilt = [0.75, -0.5, 1.5][s.mood] * k,
        t = s.sex ? 1 : dwarf ? 2 : 1.5;
      const arch =
        s.face === 1 ? 0.75 : s.face === 4 ? 1 : s.face === 2 ? -0.5 : 0;
      const a = y - 3.5 + tilt,
        b = y - 3.5 - tilt;
      poly(
        sm,
        x,
        a,
        mid,
        y - 4 - arch,
        x + w,
        b,
        x + w - 0.5,
        b + 1.25,
        mid,
        y - 3 - arch,
        x,
        a + 1,
      );
      poly(
        root,
        x - 0.75,
        a + 0.25,
        x + 0.5,
        a - t,
        mid,
        y - 4 - t - arch,
        x + w,
        b - t,
        x + w + 0.5,
        b + 0.25,
        mid,
        y - 4 - arch,
      );
      line(hb, x, a - 0.75, mid, y - 4.5 - arch, x + w - 1, b - 0.75);
      line(hd, x - 0.5, a + 0.25, mid, y - 4 - arch, x + w, b + 0.25);
      line(glint, mid - 1, y - 4.75 - arch, mid, y - 4.75 - arch);
    }
    poly(blush, 26.5, 27, 29, 30, 28.5, 33, 30.5, 36, 28, 37.5, 24, 36, 25, 33);
    poly(sm, 26.5, 30, 28.5, 35, 30, 36, 27, 36.75, 25, 35);
    poly(sb, 26, 29, 26.5, 33, 28, 35, 26, 36, 24, 35);
    poly(sl, 26, 30, 26, 34, 27, 35, 24, 35.5);
    line(sm, 25.5, 32, 23.5, 35, 24.5, 36);
    poly(sd, 24, 35.75, 26, 36, 27, 35.5, dwarf ? 29 : 28, 36, 25.5, 36.5);
    r(mix(sl, white, 0.35), 25, 34.5, 1.25, 0.5);
    line(shade, 27, 36.75, 28, 36, 29, 36);
    line(sl, 26, chin - 2.25, 28, chin - 2.25, 29, chin - 2.5);
    const lip = s.sex ? mix(sd, "c14065") : shade;
    if (s.mood === 1) {
      poly(dark, 23.5, 38, 27, 38.5, 33, 37.75, 31, 40.5, 28, 41, 25.5, 40);
      poly(white, 24.75, 38.5, 31.75, 38.25, 30.5, 39.25, 26, 39.25);
      line(lip, 26, 40.75, 29, 41.25, 31, 40.75);
      line(sm, 33, 37, 34, 38);
    } else {
      const corner = s.mood === 2 ? 40 : s.job === 1 ? 38.25 : 39;
      poly(
        lip,
        25,
        39.25,
        27,
        38.75,
        28,
        39,
        29,
        38.75,
        31.5,
        39,
        29.5,
        40.5,
        27,
        40.5,
      );
      line(
        dark,
        24.5,
        s.mood === 2 ? 39.75 : 39.25,
        26,
        39,
        28,
        39.25,
        31,
        39,
        32,
        corner,
      );
      line(sl, 27, 40, 28.5, 40);
    }
    if (s.mark === 1)
      for (const [x, y] of [
        [21, 34],
        [23, 35],
        [35, 35],
        [37, 34],
        [33, 34],
        [38, 36],
        [32, 35.5],
        [21, 35.5],
        [34, 36.5],
        [25, 34],
      ])
        disc(sd, x, y, 0.25);
    if (s.mark === 2)
      for (const [x, y] of [
        [38, 22],
        [35, 33],
      ]) {
        poly(sd, x, y, x - 1, y + 4, x - 2.5, y + 6, x - 1.5, y + 2.5);
        line(sl, x + 0.25, y + 1, x - 1, y + 5, x - 2, y + 6);
        line(shade, x - 1.75, y + 2.75, x, y + 3.5);
      }
    if (s.mark === 3) {
      poly(eye, 38, 33, 36, 36, 37.5, 37, 35, 39.5, 36, 37, 34.5, 36);
      line(glow, 37, 34.5, 35.5, 36, 37, 37);
      line(eye, 21, 34, 22, 36, 23, 34, 22, 35);
      disc(glow, 22, 35, 0.25);
    }
    if (s.mark === 4) {
      poly(ink, 18.75, 36, 43, 22.5, 43, 24, 19, 37);
      shape("30243c", 28, 28, 38, 27, 38, 32, 35, 34.5, 32, 35, 29, 33);
      line("675571", 29, 28.5, 37, 27.75, 37.25, 31);
      line(gold, 30, 32.5, 32, 34, 35, 33.5, 37, 32);
      star(gold, 33, 30.5);
      disc(shine, 33, 30.5, 0.5);
    }
  }
  function stubble(chin: number) {
    for (let i = 0; i < 60; i++) {
      const x = 20 + ((i * 19) % 65) / 4;
      const y = chin - 1.5 - Math.abs(28 - x) * 0.6 - (i % 4) * 0.75;
      if (y < 38 || y > 40.75 || x < 24 || x > 32)
        line(i % 2 ? root : sd, x, y, x + 0.25, y + 0.5);
    }
    for (let x = 24; x < 32; x += 0.75)
      line(root, x, 37.5, x + (x < 28 ? -0.5 : 0.5), 38);
  }
  function beard() {
    for (let i = 0; i < 10; i++) {
      const x = 20 + i * 2,
        k = (28 - x) * 0.35,
        y = 41 + (5 - Math.abs(i - 4)) * 0.5;
      poly(
        i % 2 ? root : hb,
        x - 1,
        y - 1,
        x + 0.5,
        y + 2,
        x + k,
        y + 6,
        x + k - 1,
        y + 2,
      );
      line(i % 2 ? hb : hl, x - 0.5, y, x + k * 0.5, y + 2, x + k, y + 4.5);
      line(hd, x + 1, y + 1, x + k + 1, y + 5, x + k + 1, y + 7);
    }
    for (const k of [-1, 1]) {
      poly(
        hm,
        28,
        36.5,
        28 + 4 * k,
        37.5,
        28 + 8 * k,
        40,
        28 + 5 * k,
        39,
        28,
        37,
      );
      line(hl, 28 + k, 36.75, 28 + 5 * k, 38, 28 + 8 * k, 39.75);
      line(hd, 28, 36.25, 28, 37.5, 28 + 2 * k, 38);
    }
  }
  function braidedBeard(x: number) {
    for (const y of [44, 46, 51]) plait(x, y, 0.8);
    line(bronze, x - 2, 49, x + 2, 49);
    disc(bronze, x, 48, 0.75);
    disc(shine, x, 48, 0.5);
  }
  function plait(x: number, y: number, n: number) {
    for (const k of [-1, 1]) {
      const v = k === 1 ? y : y - 1;
      poly(
        k === 1 ? hb : glint,
        x + 1.5 * k * n,
        v - 1,
        x + 1.5 * k * n,
        v + 0.5,
        x - 0.5 * k * n,
        v + 2,
        x,
        v + 0.5,
      );
      line(hd, x + 1.75 * k * n, v + 0.5, x - 0.5 * k * n, v + 2);
      line(hl, x + 1.25 * k * n, v, x + 0.5 * k * n, v + 0.75);
    }
  }
  function curl(x: number, y: number, a: number, shadow: boolean) {
    const u = shadow ? hb : hl,
      v = shadow ? hd : hm;
    poly(
      root,
      x - 2,
      y + 2,
      x + 1,
      y + 1,
      x + 2,
      y - 1,
      x + 1,
      y - 2,
      x + 2.25,
      y - 1,
      x + 2.5,
      y + 0.75,
      x + 1,
      y + 2.5,
    );
    poly(
      shadow ? hm : glint,
      x - 3,
      y - 1,
      x - 2,
      y - 3,
      x + 1,
      y - 3,
      x - 1,
      y - 2.25,
      x - 2,
      y,
    );
    line(
      v,
      x - a,
      y - 0.5,
      x - a + 0.5,
      y + 1,
      x - 1,
      y + 2,
      x + 1,
      y + 1,
      x + 1,
      y - 1,
      x - 0.5,
      y - 1,
      x - 1,
      y,
      x,
      y,
    );
    line(
      u,
      x - a,
      y - 1,
      x - 2,
      y - a,
      x + 0.5,
      y - a + 0.5,
      x + 2,
      y - a + 1.5,
    );
    line(glint, x - a + 0.5, y + 1, x - 2, y + 2.25, x + 0.5, y + 2.25);
    disc(u, x - 1.75, y - 1.75, 0.5);
  }
  function pauldron(x: number, k: number, far: number) {
    const edge = x + k * 6,
      d = s.garb ? "592239" : "30324b",
      m = s.garb ? "db8155" : "ccdcef";
    poly(d, x, 56, edge, 52, far + k, 55, edge, 53);
    poly(
      m,
      x,
      50.75,
      edge,
      47,
      edge + 3 * k,
      48,
      edge + k,
      49,
      edge + 2 * k,
      49.5,
      edge - k,
      49.5,
    );
    poly(d, far, 51, far + 3 * k, 56, far - k, 54, edge + 2 * k, 51);
    line(m, edge, 51.25, edge + 1.5 * k, 51.75, edge + 3 * k, 52);
    r(white, edge + 0.5 * k, 48, 1.5, 0.5);
    line(white, x, 50, edge, 46.5, far, 50.5);
    line(bronze, x - k * 2, 59, edge, 55, far + k, 58);
    line(shine, x - k * 2, 57.5, edge, 53.5, far + k, 56.5);
    for (let i = 0; i < 3; i++) {
      line(m, x + k * (1 + i), 51 + i * 0.5, x + k * (3 + i), 49 + i * 0.5);
      const a = x + k * i * 3,
        b = 58 - i * 1.5;
      disc(bronze, a, b, 0.75);
      disc(shine, a - 0.25, b - 0.25, 0.5);
    }
    for (let i = 0; i < 4; i++) line(d, x - k * 2, 60 + i, edge - k, 56 + i);
  }
  function blade(x: number, k: number) {
    const glow = "c3d6e8";
    poly(
      "b6bfdc",
      x - 1.5,
      23,
      x + 3 * k,
      15,
      x,
      23,
      x - 3.5 * k,
      37,
      x - 1.5 - 3.5 * k,
      37,
    );
    line(white, x - 1, 24, x + 3 * k, 15);
    line("414568", x + 1, 23, x + 1 - 3.5 * k, 37);
    for (let i = 0; i < 4; i++) {
      const a = x - k * i,
        b = 24 + i * 4;
      line(
        glow,
        a + 0.5,
        b,
        a + 1,
        b + 1.5,
        a,
        b + 2,
        a - 0.25,
        b + 1,
        a + 0.5,
        b,
      );
      line(white, a - 1, b, a - 2, b + 1);
    }
    star(white, x - k * 2, 30);
  }
  function shaft() {
    line(shine, 6, 25, 6, 52);
    line("4a2135", 9.5, 25, 9.5, 48);
    for (let y = 33; y < 51; y += 4) {
      poly("4d2944", 6, y + 2, 10, y, 10, y + 2, 6, y + 4);
      line(gold, 6, y + 2, 10, y);
      line(shine, 6, y + 2.5, 8, y + 1.5);
      disc(gold, 8, y + 2.5, 0.5);
    }
  }
  function moon() {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      disc(
        i % 2 ? white : bronze,
        8 + Math.cos(a) * 5.5,
        21 + Math.sin(a) * 5.5,
        0.25,
      );
    }
    star(white, 9, 20);
    line(gold, 8, 17, 8, 19, 9, 19);
    line(white, 4, 20, 5, 23, 7, 24);
  }
  function folds(edge: number) {
    if (s.job !== 0 && !(s.job === 3 && (s.style === 1 || s.garb))) {
      for (const k of [-1, 1]) {
        const x = k < 0 ? edge + 4 : 60 - edge;
        poly(cb, x, 53, x - k * 6, 50, x - k * 2, 55, x + k, 61);
        line(cl, x, 53, x - k * 4, 51);
        line(cd, x + k, 55, x - k * 2, 59, x - k * 3, 64);
        line(cb, x - k, 56, x - k * 3, 58, x - k * 5, 64);
        line(cl, x - k * 2, 58, x - k * 4, 61);
      }
    }
  }
  function clothes() {
    if (s.job === 1) {
      for (let i = 0; i < 9; i++) {
        line(shine, 34 + i * 2, 62 - i * 1.5, 35 + i * 2, 61.25 - i * 1.5);
        line(cb, 13, 53 + i, 18, 55 + i);
      }
      line(bronze, 43, 53, 49, 53, 49, 59, 43, 59, 43, 53);
      line(shine, 43, 53, 43, 58, 47, 58);
      r(gold, 45, 53, 1, 4);
    } else if (s.job !== 0 && !(s.job === 3 && (s.style === 1 || s.garb))) {
      for (const k of [-1, 1]) {
        const x = k < 0 ? 19 : 44;
        line(cd, x + k * 6, 52, x + k * 3, 64);
        for (let j = 0; j < 4; j++) {
          const a = x + k * (5 - j * 0.75),
            b = 52 + j * 3;
          line(gold, a - k, b, a, b + 1.25, a + k, b);
          disc(shine, a, b + 1, 0.25);
        }
        if (s.job === 2) {
          line(cl, x, 56, x + k * 3, 53, x + k * 5, 56, x + k * 2, 61, x, 56);
          star(white, x + k, 61);
        } else {
          line(
            bronze,
            x + 1,
            54,
            x + 1,
            56,
            x + 3,
            56,
            x + 3,
            58,
            x + 1,
            58,
            x + 1,
            62,
            x - 1,
            62,
            x - 1,
            58,
            x - 3,
            58,
          );
          line(shine, x, 54, x, 61);
          disc(bronze, x, 57, 1.25);
          disc(gold, x, 57, 1);
          disc(white, x - 0.25, 56.75, 0.5);
        }
      }
    }
  }
  function collar(high: boolean) {
    poly(
      cd,
      21,
      47,
      26,
      48,
      32,
      49,
      42,
      high ? 42 : 46,
      37,
      50,
      32,
      52,
      27,
      51,
    );
    line(mix(cm, cb), 22, 49, 25, 51, 30, 52, 33, 51);
    poly(cd, 15, high ? 41 : 46, 22, 48, 27, 53, 23, 52);
    poly(cb, 34, 51, 41, 46, 47, high ? 39 : 44, 44, 47, 39, 50);
    line(cl, 36, 51, 43, 46, 46, high ? 41 : 44);
    line(cd, 14, high ? 40 : 45, 18, 49, 25, 53, 29, 54, 36, 52, 45, 47);
    line(shine, 18, 50.5, 28, 54.5, 35, 53.5, 44, 48.5);
    for (let i = 0; i < 5; i++)
      for (const k of [-1, 1]) {
        const x = 29 + k * (5 + i * 2),
          y = 55 - i * (k === 1 ? 1.25 : 0.75);
        disc(bronze, x, y, 0.75);
        disc(shine, x - 0.25, y - 0.25, 0.5);
      }
  }
  function headwear() {
    switch (s.head) {
      case 1:
        for (const [x, y] of [
          [16, 18],
          [19, 19],
          [33, 20],
          [37, 19],
          [41, 18],
        ]) {
          poly(gold, x - 1, y, x, y - 3, x + 1, y, x, y + 1);
          line(shine, x - 1, y, x, y - 3);
          disc(white, x, y - 0.75, 0.5);
        }
        break;
      case 2:
        poly(cd, 34, 5, 39, 13, 46, 18, 50, 25, 46, 27, 40, 19, 31, 13);
        line(cb, 35, 5, 44, 12, 50, 20);
        line(cl, 36, 5, 44, 10, 50, 16);
        line(shine, 13, 29, 18, 19, 29, 13, 40, 19, 46, 26);
        line(bronze, 14, 29, 19, 20, 29, 15, 40, 21, 45, 27);
        for (let i = 0; i < 8; i++) {
          line(cl, 16 + i * 1.5, 17 - i, 17 + i * 1.5, 17 - i);
          line(gold, 33 + i * 1.5, 14 + i, 34 + i * 1.5, 14 + i);
        }
        if (s.job === 1 && s.style === 1) {
          line(cb, 20, 36, 28, 39, 37, 35);
          line(cd, 22, 41, 28, 44, 36, 40);
          line(cl, 21, 38, 25, 40, 31, 41);
        }
        break;
      case 3:
        poly("373550", 32, 10, 37, 11, 45, 17, 47, 21, 43, 20, 42, 22, 34, 19);
        poly("adbcdc", 18, 16, 23, 11, 28, 10, 25, 15, 22, 17, 20, 20, 20, 17);
        poly("63749a", 16, 20, 20, 17, 19, 20, 24, 16, 23, 20);
        line("e3eefa", 20, 15, 22, 13, 24, 12);
        line("b4c6de", 15, 19, 15, 21);
        line("353150", 18, 21, 25, 19);
        poly("686d90", 34, 9, 42, 11, 48, 18, 42, 15, 38, 14);
        line("cbd3ee", 35, 9, 42, 12, 47, 17);
        line(shine, 15, 22.5, 23, 21);
        line(shine, 34, 20.25, 45, 22.5);
        line(bronze, 33, 10, 32, 17);
        for (const x of [15, 43]) {
          line("b4c6de", x - 1, 24, x, 34, x + 1.5, 31);
          poly(
            "403961",
            x + 1,
            24,
            x + 2.5,
            23.75,
            x + 1.75,
            31.75,
            x + 0.5,
            33,
            x + 1.25,
            29,
          );
          line("d9e3ff", x - 1, 24.5, x - 0.5, 28);
          r("f6f1ff", x - 0.5, 26, 0.5, 1.25);
          disc(bronze, x + 1, 26, 1);
          disc(shine, x + 0.75, 25.75, 0.5);
          for (let i = 0; i < 3; i++)
            line("323354", x, 28 + i, x + 1, 27.5 + i);
        }
        star(white, 21, 13);
        break;
      case 4:
        line(cl, 23, 8, 36, 1.75, 49, 4.5, 52, 8);
        line(cd, 30, 11, 36, 6, 42, 5, 48, 6);
        line(shine, 8, 19.5, 23, 16.5);
        line(shine, 36, 16, 46, 16.5, 56, 21);
        line(cd, 7, 21, 25, 18.5, 39, 20, 58, 22.5);
        for (const [x, y] of [
          [19, 13],
          [26, 10],
          [37, 11],
          [49, 6],
          [14, 20],
          [49, 20],
        ]) {
          disc(gold, x, y, 0.5);
          line(shine, x, y - 1, x, y + 1);
        }
    }
  }
  return {
    blade,
    shaft,
    moon,
    face,
    stubble,
    beard,
    braidedBeard,
    curl,
    pauldron,
    folds,
    clothes,
    collar,
    jewel,
    headwear,
  };
}
