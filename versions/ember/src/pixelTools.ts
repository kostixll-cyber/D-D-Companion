const ink = "140e21",
  gold = "e49b3f",
  shine = "ffe68d",
  white = "fff8dd";
// Integer scanlines keep the portrait and the equipment preview on the same pixel grid.
export function pixelTools(ctx: CanvasRenderingContext2D, grid = 1, pen = 1) {
  const point = (n: number) => Math.round(n * grid) + Math.floor(grid / 2);
  function block(c: string, x: number, y: number, w = 1, h = 1) {
    ctx.fillStyle = "#" + c;
    ctx.fillRect(x / grid, y / grid, w / grid, h / grid);
  }
  function stroke(c: string, width: number, p: number[]) {
    const offset = Math.floor(width / 2);
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i - 2],
        y = p[i - 1],
        dx = p[i] - x,
        dy = p[i + 1] - y,
        len = Math.max(Math.abs(dx), Math.abs(dy), 1);
      for (let n = 0; n <= len; n++)
        block(c, Math.round(x + (n * dx) / len) - offset, Math.round(y + (n * dy) / len) - offset, width, width);
    }
  }
  function r(c: string, x: number, y: number, w = 1, h = 1) {
    block(c, Math.round(x * grid), Math.round(y * grid), Math.round(w * grid), Math.round(h * grid));
  }
  function line(c: string, ...p: number[]) {
    stroke(c, pen, p.map(point));
  }
  function poly(c: string, ...coords: number[]) {
    const p = coords.map(point);
    const ys = p.filter((_, i) => i % 2);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      const xs: number[] = [];
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        if (p[i + 1] > y !== p[j + 1] > y)
          xs.push(Math.round(p[i] + ((y - p[i + 1]) * (p[j] - p[i])) / (p[j + 1] - p[i + 1])));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i < xs.length; i += 2) block(c, xs[i], y, xs[i + 1] - xs[i] + 1);
    }
    stroke(c, 1, [...p, p[0], p[1]]);
  }
  function shape(c: string, ...p: number[]) {
    poly(c, ...p);
    stroke(ink, grid === 1 ? 1 : 3, [...p, p[0], p[1]].map(point));
  }
  function disc(c: string, x: number, y: number, a: number, b = a) {
    x = point(x);
    y = point(y);
    a = Math.round(a * grid);
    b = Math.round(b * grid);
    for (let i = -b; i <= b; i++) {
      const k = Math.round(a * Math.sqrt(1 - (i * i) / (b * b)));
      block(c, x - k, y + i, k * 2 + 1);
    }
  }
  function star(c: string, x: number, y: number) {
    if (grid > 1) {
      line(c, x - 1.5, y, x + 1.5, y);
      line(c, x, y - 2.5, x, y + 2.5);
      disc(c, x, y, 0.75);
      return;
    }
    r(c, x - 1, y, 3);
    r(c, x, y - 2, 1, 5);
  }
  return { r, line, poly, shape, disc, star };
}
// The same low, gold-edged collar is used for the portrait and the fitted armour.
export function drawNeckline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  [, shade, mid, tone, light]: string[],
  [, dark, fold, cloth, edge]: string[],
  gem: string,
  grid = 1,
) {
  const { r, line, poly, shape } = pixelTools(ctx, grid, grid === 4 ? 2 : 1);
  ctx.save();
  ctx.translate(x, y);
  shape(dark, -21, -6, -8, -2, 0, 5, 12, -4, 20, -6, 18, 4, 9, 10, 0, 21, -9, 10, -18, 4);
  poly(fold, -20, -5, -9, 0, 0, 9, 16, -3, 18, 2, 9, 9, 0, 19, -10, 8, -17, 3);
  line(cloth, -18, -1, -15, 4, -9, 8);
  line(edge, 11, 7, 16, 3, 17, -2);
  poly(mid, -11, -9, 6, -9, 8, -5, 16, 0, 13, 4, 6, 8, 0, 17, -6, 8, -15, 3, -17, 0, -10, -5);
  poly(shade, -11, -9, 5, -8, 6, -4, -2, 0, -10, -3);
  poly(tone, -15, 0, -9, -1, -2, 2, 7, -2, 14, 0, 10, 4, 4, 7, 1, 12, 0, 7, -2, 12, -5, 7, -13, 3);
  line(light, -12, 2, -9, 1, -6, 2);
  line(light, 5, 2, 8, 1, 10, 1);
  line(mid, -2, 6, -1, 8, -1, 13);
  line(shade, 1, 7, 0, 10, 0, 16);
  for (const dir of [-1, 1]) {
    line(ink, dir * 16, 1, dir * 13, 4, dir * 6, 8, 0, 17);
    line(gold, dir * 16, 2, dir * 13, 5, dir * 6, 9, 0, 18);
    line(shine, dir * 12, 6, dir * 9, 8);
  }
  shape(gold, -3, 18, 0, 15, 3, 18, 0, 22);
  r(gem, -1, 17, 3, 3);
  r(white, -1, 17);
  ctx.restore();
}
