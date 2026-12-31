import { type Look, locks } from "./portraitStyle";
import type { pixelTools } from "./pixelPortrait";
import type { portraitDetail } from "./portraitDetail";

type Curve = [number, number, number, number, number, number, number, number];

// The same contours feed both pixel grids and the transparent head sprite.
export function hairstyle(
  s: Look,
  { line, disc, poly, shape, r }: ReturnType<typeof pixelTools>,
  detail: ReturnType<typeof portraitDetail> | null,
) {
  const [, shadow, mid, light, shine] = locks[s.locks];
  const ink = "140e21",
    gold = "e49b3f",
    glint = "ffe68d";
  const style = s.hair,
    covered = s.head >= 2;
  const temple = (s.race === 2 ? 43 : 40) - s.sex * 0.5;
  const left = s.race === 2 ? 14 : 15;

  // Sample the centre and normal of a cubic. Nested strips follow its
  // curvature, so a lock keeps its volume even when it turns back on itself.
  function lock(curve: Curve, radius: number, lit = true, blunt = false) {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = curve;
    const steps = radius < 2 ? 8 : 14;
    const points: { x: number; y: number; nx: number; ny: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        u = 1 - t;
      const x =
        u ** 3 * x0 + 3 * t * u * u * x1 + 3 * t * t * u * x2 + t ** 3 * x3;
      const y =
        u ** 3 * y0 + 3 * t * u * u * y1 + 3 * t * t * u * y2 + t ** 3 * y3;
      const dx = u * u * (x1 - x0) + 2 * u * t * (x2 - x1) + t * t * (x3 - x2);
      const dy = u * u * (y1 - y0) + 2 * u * t * (y2 - y1) + t * t * (y3 - y2);
      const profile = blunt
        ? Math.min(1, Math.sqrt(9 * t * u))
        : Math.sqrt(4 * t * u) * (1.2 - 0.65 * t);
      const scale = (radius * profile) / Math.max(0.01, Math.hypot(dx, dy));
      points.push({ x, y, nx: -dy * scale, ny: dx * scale });
    }
    function strip(c: string, a: number, b: number, start = 0, end = steps) {
      const p: number[] = [];
      for (let i = start; i <= end; i++) {
        const { x, y, nx, ny } = points[i];
        p.push(x + nx * a, y + ny * a);
      }
      for (let i = end; i >= start; i--) {
        const { x, y, nx, ny } = points[i];
        p.push(x + nx * b, y + ny * b);
      }
      poly(c, ...p);
    }
    strip(shadow, -1, 1);
    strip(mid, -0.83, 0.82, 0, steps - 1);
    // Flip highlights on locks swept to the left, keeping light overhead.
    const side = x3 < x0 - 4 && y3 < y0 + 12 ? 1 : -1;
    strip(light, side * 0.68, side * (lit ? -0.15 : 0.35), 1, steps - 2);
    if (lit)
      strip(
        shine,
        side * 0.55,
        side * 0.27,
        Math.round(steps * 0.24),
        Math.round(steps * 0.5),
      );
    if (detail && radius > 2) {
      strip(light, -side * 0.31, -side * 0.41, 3, steps - 3);
      strip(shine, side * 0.59, side * 0.66, 4, 8);
      strip(lit ? shine : light, side * 0.06, side * 0.14, 6, 9);
      strip(mid, side * 0.49, side * 0.54, 8, 11);
      strip(
        shadow,
        -side * 0.61,
        -side * 0.69,
        Math.round(steps * 0.55),
        steps - 1,
      );
    }
  }

  function band(x: number, y: number, w: number) {
    r(ink, x - w / 2, y - 0.5, w, 3);
    r(gold, x - w / 2, y, w, 2);
    r(glint, x - w / 2 + 0.75, y, w * 0.35, 1.5);
  }
  function curl(x: number, y: number, a: number, dark: boolean) {
    disc(shadow, x, y, a + 0.5);
    disc(dark ? mid : light, x - 0.5, y - 0.5, a);
    disc(dark ? shadow : mid, x + 0.5, y + 0.5, a * 0.55);
    line(
      dark ? light : shine,
      x - a + 0.5,
      y - 1,
      x - a * 0.5,
      y - a + 0.5,
      x,
      y - a + 0.5,
    );
    detail?.curl(x, y, a, dark);
  }
  function back() {
    if ([1, 10, 11].includes(style)) {
      const bottom = style === 1 ? 42 : 49;
      shape(
        shadow,
        14,
        24,
        28,
        18,
        47,
        22,
        49,
        35,
        52,
        bottom - 1,
        45,
        bottom + 1,
        28,
        bottom - 1,
        12,
        bottom,
        14,
        34,
      );
      lock([43, 21, 51, 25, 46, bottom - 4, 52, bottom], 3.7, false, true);
      lock([44, 22, 47, 28, 43, bottom - 6, 48, bottom + 1], 2.7, false);
      lock([17, 22, 12, 30, 17, bottom - 3, 11, bottom + 1], 3, false);
    }
    if (covered) return;
    if (style === 4) {
      lock([40, 13, 51, -4, 64, 16, 52, 29], 5.4);
      lock([51, 11, 57, 20, 48, 29, 55, 40], 3.8, false);
      lock([47, 8, 66, 15, 51, 28, 58, 34], 2.3);
      lock([41, 12, 47, 7, 53, 4, 56, 17], 2.3);
      line(gold, 42, 8, 46, 15);
      line(glint, 43, 8, 46, 13);
    }
    if (style === 9) {
      disc(ink, 41, 10, 11, 9);
      disc(shadow, 41, 10, 10.3, 8.3);
      lock([31, 10, 34, 1, 47, 0, 50, 10], 3.2);
      lock([33, 7, 45, 0, 55, 8, 45, 15], 3.6, false);
      lock([33, 11, 41, 11, 51, 10, 45, 4], 3);
      lock([35, 6, 40, 4, 47, 6, 45, 10], 1.9);
      line(gold, 34, 8, 49, 14, 53, 10);
      disc(gold, 53, 10, 1.3);
      disc(glint, 52.5, 9.5, 0.5);
    }
    if (style === 8) {
      disc(shadow, 32, 23, 24, 18);
      for (const [x, y] of [
        [12, 29],
        [12, 21],
        [14, 15],
        [20, 10],
        [28, 8],
        [36, 8],
        [44, 10],
        [50, 15],
        [53, 22],
        [52, 30],
        [48, 35],
        [16, 34],
      ]) {
        disc(ink, x, y, 5.9);
        curl(x, y, 5, true);
      }
    }
  }

  function braid(x: number, y: number, n: number, w: number) {
    const shift = x > 20 ? 2 : -1;
    const end = y + n * 3;
    lock(
      [x, y - 2, x - 1, y + 6, x + shift, end - 5, x + shift, end + 6],
      w * 0.78,
      false,
      true,
    );
    for (let i = 0; i < n; i++) {
      const cx = x + (shift * i) / n,
        cy = y + i * 3;
      lock(
        [cx + w, cy - 2, cx + w, cy, cx, cy + 1, cx - w * 0.55, cy + 2.5],
        w * 0.53,
        false,
        true,
      );
      lock(
        [
          cx - w,
          cy - 0.9,
          cx - w,
          cy + 1,
          cx,
          cy + 2.5,
          cx + w * 0.65,
          cy + 3.5,
        ],
        w * 0.55,
        true,
        true,
      );
    }
    lock(
      [
        x + shift,
        end,
        x + shift,
        end + 2,
        x + shift - 1,
        end + 4,
        x + shift + 1,
        end + 6,
      ],
      w * 0.9,
    );
    band(x + shift, end, w * 1.9);
  }
  function crest() {
    // A continuous swept crest, with the temples left bare.
    lock([26, 17, 36, 14, 46, 16, 50, 10], 4.7, false);
    lock([25, 17, 30, 8, 41, 14, 48, 5], 5);
    lock([22, 18, 24, 6, 36, 12, 42, 2], 5.5);
    lock([20, 21, 15, 10, 26, 10, 32, 2], 5.1);
    lock([21, 21, 16, 17, 18, 11, 23, 8], 2.6, false);

    lock([21, 21, 26, 13, 33, 18, 39, 12], 2.3, false);
    lock([22, 20, 26, 11, 34, 15, 40, 7], 1.7);
    lock([21, 19, 21, 10, 28, 12, 30, 7], 1.15);
    lock([32, 16, 37, 14, 44, 16, 47, 12], 1.35);
    line(shadow, 36, 19, 39, 20, 41, 22);
    line(shadow, 37, 21, 40, 23);
  }
  function crown() {
    // Keep the sideburns in front of the ear, clear of the brows.
    shape(
      shadow,
      left,
      26,
      left - 1,
      20,
      17,
      14,
      23,
      11,
      30,
      9,
      38,
      10,
      44,
      13,
      48,
      19,
      48,
      24,
      temple + 2,
      27,
      temple,
      31,
      38,
      23,
      30,
      18,
      23,
      21,
      18,
      23,
      17,
      29,
    );
    lock([31, 12, 44, 8, 50, 19, 47, 25], 4.2, false);
    lock([30, 13, 39, 16, 44, 18, temple, 32], 3.5, false);
    lock([left + 1, 29, left - 3, 19, 19, 14, 28, 14], 3.5, false);
    if (style === 3) {
      for (const [x, y, a] of [
        [16, 22, 4],
        [17, 17, 4],
        [21, 13, 4],
        [27, 11, 4.7],
        [33, 11, 4],
        [39, 13, 4.5],
        [44, 17, 4],
        [45, 22, 3.8],
        [40, 20, 4],
        [35, 17, 3.6],
        [29, 16, 4],
        [23, 18, 4.5],
        [17, 22, 3.5],
      ])
        curl(x, y, a, x > 39 || y > 20);
      return;
    }
    if (style === 11) {
      for (let i = 0; i < 5; i++) {
        const x = 29 - i * 2;
        lock(
          [x, 10 + i, x - 3, 12, x - 8, 17, x - 8, 24 + i * 0.7],
          2.4,
          i % 2 === 0,
          true,
        );
        lock(
          [30 + i * 2, 10, 36 + i * 2, 12, 37 + i * 2, 17, 40 + i * 2, 24],
          2.4,
          i % 2 !== 0,
          true,
        );
      }

      lock([29, 10, 26, 13, 22, 17, 21, 23], 2.7, true, true);
      lock([29, 10, 31, 15, 34, 19, 39, 22], 2.3, false, true);
      lock([29, 10, 31, 14, 30, 17, 25, 20], 2.1, true, true);
      band(42, 18, 4);
      return;
    }
    lock([28, 12, 34, 5, 47, 11, 49, 21], 3.7);
    lock([29, 12, 35, 12, 44, 15, 46, 23], 3.6, false);
    lock([28, 13, 31, 18, 38, 16, temple + 1, 26], 2.7, false);
    lock([31, 11, 25, 6, 14, 14, left - 1, 24], 4.4);
    if (style === 0) {
      lock([34, 13, 30, 3, 17, 9, 14, 17], 5.1);
      lock([33, 12, 31, 20, 19, 16, 18, 24], 4.7);
      lock([32, 12, 30, 16, 28, 20, 23, 22], 2.2, false);

      lock([33, 12, 28, 7, 21, 16, 16, 15], 2.4);
      lock([30, 13, 29, 18, 27, 22, 21, 24], 1.45);
      lock([31, 12, 33, 16, 31, 20, 29, 21], 1.15, false);
      lock([33, 12, 30, 6, 24, 7, 21, 9], 1.5);
    } else if (style === 9) {
      lock([14, 25, 16, 14, 27, 14, 37, 9], 3.9);
      lock([20, 22, 27, 18, 31, 17, 36, 10], 2.8);
      lock([36, 13, 41, 19, 44, 23, temple, 33], 1.6);
      line(gold, 35, 9, 41, 10, 46, 13, 49, 17);
      disc(glint, 46, 13, 1);
    } else {
      lock([33, 11, 29, 18, 21, 14, 14, 24], 4.2);
      lock([32, 12, 30, 19, 24, 21, 18, 23], 3.1);
      if (style === 4) {
        line(gold, 41, 8, 44, 10, 46, 14);
        line(glint, 42, 8, 45, 11);
        disc(gold, 44, 10, 1.3);
        disc(glint, 43.5, 9.5, 0.5);
      }
      if (style === 7 || style === 10) {
        for (let i = 0; i < 5; i++) {
          const x = 31 + i * 3,
            y = 16 + i * 1.2;
          lock(
            [x - 1, y, x, y - 2, x + 2, y - 1, x + 3, y + 1],
            1.55,
            true,
            true,
          );
          lock(
            [x + 1, y + 2, x + 2, y, x + 3, y + 1, x + 4, y],
            1.45,
            false,
            true,
          );
        }
        band(45, 21, 4);
        line(gold, 18, 20, 25, 17, 30, 13);
      }
    }
  }

  function front() {
    if (!covered) {
      if (style === 6) crest();
      else if (style === 8) {
        disc(mid, 31, 15, 20, 10);
        for (let row = 0; row < 3; row++) {
          for (let j = 0; j < 7; j++) {
            const x = 12 + j * 6 + (row % 2) * 2,
              y = 6 + row * 6 + Math.round((j - 3) ** 2 * 0.73) + (j % 2);
            curl(x, y, 3.5 + ((row + j) % 2) * 0.7, row === 2 || j > 4);
          }
        }
      } else if (style !== 5) crown();
    }
    const x = temple;
    if (style === 1) {
      lock(
        [left + 2, 19, left - 2, 25, left + 4, 35, left - 2, 42],
        3,
        true,
        true,
      );
      lock([x - 1, 19, x + 6, 25, x + 2, 38, x - 2, 42], 3.4, false, true);
      lock([x - 1, 20, x + 3, 28, x - 1, 36, x, 40], 1.8);
    }
    if (style === 2) {
      lock([x - 1, 20, x + 5, 28, x - 1, 34, x + 2, 40], 2.8);
      braid(x + 2, 38, 6, 2.9);
    }
    if (style === 7) {
      braid(left, 23, 8, 2);
      braid(x + 1, 24, 10, 2.1);
    }
    if (style === 10) {
      lock([left + 1, 20, left - 7, 37, left + 6, 41, left - 4, 55], 3.4);
      lock([x, 20, x - 3, 38, x + 10, 47, x + 2, 57], 3.1);
      lock(
        [left + 1, 20, left - 3, 36, left + 8, 40, left - 2, 52],
        1.4,
        false,
      );
      lock([x, 29, x - 1, 44, x + 9, 40, x + 6, 51], 2.4, false);
      lock([x + 5, 43, x + 4, 53, x, 56, x + 10, 62], 2.4);
      band(x + 4, 43, 5);
    }
    if (style === 11) {
      lock(
        [left, 24, left - 5, 33, left - 6, 47, left - 3, 53],
        2.6,
        false,
        true,
      );
      lock(
        [left + 1, 21, left + 2, 30, left - 2, 38, left + 1, 48],
        2.3,
        true,
        true,
      );
      lock([x, 22, x - 3, 32, x + 4, 46, x + 2, 52], 2.1, true, true);
      lock([48, 36, 50, 43, 54, 49, 52, 56], 2.5, false, true);
      lock([45, 36, 44, 41, 49, 51, 47, 60], 2.5, true, true);
      band(left, 41, 4);
      band(x + 2, 46, 4);
      band(47.5, 54, 4);
    }
  }
  return { back, front };
}
