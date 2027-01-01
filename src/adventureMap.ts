import { pixelTools } from "./pixelPortrait";

// The DOM labels and these landmarks share the same 160 × 108 grid.
export const pins = [
  [80, 50],
  [30, 22],
  [130, 77],
  [130, 22],
  [30, 77],
];
export function landscape(ctx: CanvasRenderingContext2D, count: number) {
  const { r, line, poly, disc, shape, star } = pixelTools(ctx);
  r("28574f", 0, 0, 160, 108);
  for (let i = 0; i < 90; i++) {
    disc(
      ["336655", "41745b", "24544f"][i % 3],
      (i * 59) % 161,
      (i * i * 31) % 109,
      8 + (i % 10),
      4 + (i % 4),
    );
  }
  for (let i = 0; i < 550; i++)
    r(i % 2 ? "5e9467" : "225249", (i * 83) % 161, (i * 91) % 109, 2, 1);
  // A winding river with two banks.
  for (let y = 0; y < 108; y++) {
    const x = Math.round(
      87 + 14 * Math.cos(y * 0.077) + 7 * Math.sin(y * 0.16),
    );
    r("223d45", x, y, 15, 1);
    r("8bc598", x + 1, y, 13, 1);
    r("469db0", x + 2, y, 11, 1);
    r("245986", x + 4, y, 7, 1);
    if (!(y % 3)) r("7fdace", x + 3 + (y % 7), y, 3, 1);
  }
  for (const [x, y] of [
    [54, 17],
    [84, 21],
    [70, 16],
    [57, 27],
    [11, 82],
    [153, 32],
    [146, 39],
  ]) {
    shape("5b5567", x - 12, y, x, y - 16, x + 12, y);
    poly("b68a74", x - 10, y - 1, x, y - 14, x - 2, y - 2);
    poly(
      "ffe3bc",
      x - 5,
      y - 9,
      x,
      y - 15,
      x + 5,
      y - 9,
      x,
      y - 11,
      x - 2,
      y - 8,
    );
  }
  for (const [a, b] of [
    [-2, 0],
    [24, -3],
    [127, -5],
    [141, 45],
    [8, 37],
    [34, 42],
    [55, 76],
    [84, 89],
    [130, 87],
    [-6, 90],
  ]) {
    for (let i = 0; i < 14; i++) {
      const x = a + ((i * 17) % 28),
        y = b + Math.floor(i / 4) * 4 + (i % 3);
      r("102e33", x, y, 1, 3);
      poly("15383a", x - 3, y, x, y - 9, x + 3, y);
      poly(i % 2 ? "4f9665" : "30795d", x - 2, y - 2, x, y - 8, x, y - 3);
      r("92bc68", x, y - 8);
    }
  }
  if (!count) return;
  for (const [x, y] of pins.slice(1, count)) {
    for (let i = 0; i <= 12; i++) {
      const px = Math.round(x + ((80 - x) * i) / 12),
        py = Math.round(y + ((50 - y) * i) / 12 + 4 * Math.sin(i / 2));
      r("563c3b", px - 1, py - 1, 4, 4);
      r("ffdb88", px, py, 2, 2);
    }
  }
  for (const [x, y] of pins.slice(0, count)) {
    disc("1b3337", x, y, 10, 3);
    disc("9f8154", x, y - 1, 8, 2);
    const center = x === 80;
    for (const dx of center ? [-5, 5, 0] : [0]) {
      const w = x + dx,
        top = y - (center && !dx ? 14 : 8);
      r("292238", w - 4, top, 9, y - top);
      r("d18a63", w - 3, top, 7, y - top - 1);
      r("ffdc91", w - 3, top, 3, y - top - 1);
      r("35223a", w, top + 2, 2, 3);
      shape(center ? "e3494d" : "683880", w - 5, top, w, top - 7, w + 5, top);
      line("ffc47a", w - 3, top - 1, w, top - 5);
    }
    if (center) {
      r("202432", x - 2, y - 5, 5, 5);
      r("ffe5a0", x, y - 26, 1, 6);
      r("ffbd58", x + 1, y - 26, 6, 3);
      star("fff5bf", x - 10, y - 19);
    }
  }
}
