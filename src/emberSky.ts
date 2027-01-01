import { pixelTools } from "./pixelTools";

// Each scene stays on the same half-pixel lattice at every avatar size.
const cache = new Map<number, HTMLCanvasElement>();
export function emberSky(ctx: CanvasRenderingContext2D, sky: number): void {
  let scene = cache.get(sky);
  if (!scene) {
    scene = document.createElement("canvas");
    scene.width = scene.height = 224;
    const art = scene.getContext("2d")!;
    art.scale(2, 2);
    landscape(art, sky);
    if (cache.size === 2) cache.delete(cache.keys().next().value!);
    cache.set(sky, scene);
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(scene, 0, 0, 112, 112);
  ctx.restore();
}

// From the nearest rocks back through the blue distance to the source of light.
const palettes = [
  "0b081b 19152f 2b2951 3e4277 5c63a0 848ac1 b3b8df dbe7fc f3ffff",
  "110d1d 2b1c32 53314b 855064 b67472 e59a78 f9c88d ffe6ac fff9da",
  "070f17 0e2429 153939 24564b 427965 71a678 accd8c e3ecad fffbd5",
  "09081a 17192b 282e41 404c60 637489 8799a6 b2c2cb dbeef0 f2ffff",
  "110917 280f22 53152c 812039 b7393b e66036 ff983e ffd481 fff7bb",
  "0e0a20 251933 432953 684272 965b8e d77c99 f5b49e ffe2b7 fff7d9",
].map((p) => p.split(" "));

function landscape(ctx: CanvasRenderingContext2D, sky: number) {
  const { r, line, poly, disc, star } = pixelTools(ctx, 2);
  const [ink, shade, stone, wall, mist, haze, glow, sun, white] = palettes[sky] ?? palettes[3];
  let seed = 134 + sky * 137;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pick = (n: number) => Math.floor(rand() * n);
  const mid = pixelTools(ctx);
  const [bark, rust, ochre, flame, spark] = ["392133", "763f38", "be713d", "f6ac51", "ffe699"];
  const north = sky === 3,
    wood = sky === 2,
    eclipse = sky === 4;
  const moon = sky === 0,
    dawn = sky === 1;
  const bothSides = (draw: (left: boolean) => void) => {
    draw(true);
    ctx.save();
    ctx.translate(112, 0);
    ctx.scale(-1, 1);
    draw(false);
    ctx.restore();
  };

  // Break up the bands at the edge of a bank of cloud, with streaks below.
  function bank(colour: string, edge: string, h: number, bend: number) {
    const boundary = (x: number) =>
      h + bend * ((x - 56) / 50) ** 2 + Math.sin(x * 0.16 + sky) * 1.3 + Math.sin(x * 0.37) * 0.5;
    for (let x = 0; x < 112;) {
      const w = 1 + pick(4),
        y = boundary(x) + rand() * 1.5;
      r(colour, x, 0, w, y);
      x += w;
    }
    for (let i = 0; i < 190; i++) {
      const x = rand() * 112,
        y = boundary(x) + rand() * 10 - 5;
      r(y > boundary(x) ? colour : edge, x, y, 0.5 + pick(9) * 0.5, pick(5) ? 0.5 : 1);
    }
  }

  r(glow, 0, 0, 112, 112);
  bank(haze, glow, north ? 44 : 48, 9);
  bank(mist, haze, north ? 10 : 29, 8);
  bank(wall, mist, north ? 15 : 16, 6);
  if (!north) bank(stone, wall, moon ? 17 : 7, 5);
  if (moon || sky === 5) {
    for (let i = 0; i < 105; i++) r(pick(4) ? haze : sun, rand() * 112, rand() * 34, 0.5, 0.5);
    star(white, 30, 9);
    star(glow, 94, 15);
  }

  if (moon) {
    disc(haze, 56, 40, 36);
    disc(glow, 56, 40, 33);
    disc(sun, 56, 40, 31);
    disc(white, 56, 40, 29);
    for (const [x, y, a] of [
      [37, 30, 3],
      [41, 24, 2],
      [71, 57, 4],
      [78, 36, 3],
      [36, 38, 5],
      [67, 61, 1],
    ])
      for (let i = 0; i < 7; i++) disc(sun, x + pick(a), y + pick(a), 0.5 + rand() * a);
  } else if (north) {
    disc(sun, 56, 59, 34);
    r(sun, 25, 53, 62, 36);
  } else if (eclipse) {
    disc(glow, 56, 38, 31);
    disc(sun, 56, 38, 29);
    disc(white, 56, 38, 27);
    disc(stone, 56, 37, 26);
    disc(shade, 56, 36, 24);
    for (let i = 0; i < 16; i++) {
      const a = rand() * 6.28,
        x = Math.cos(a),
        y = Math.sin(a),
        reach = 30 + pick(6);
      poly(sun, 56 + x * 28, 38 + y * 28, 56 + x * 29 - y, 38 + y * 29 + x, 56 + x * reach, 38 + y * reach);
    }
  } else if (sky === 5) {
    disc(sun, 78, 19, 10);
    disc(wall, 74, 16, 10);
    disc(sun, 55, 72, 28);
  } else {
    disc(sun, 56, 53, 32);
    if (!wood) disc(white, 56, 53, 23);
  }
  // Rim-lit clouds rise in tiers on both sides of the valley.
  function cloud(x: number, y: number, w: number, h: number, base: string, edge: string) {
    const row = [
      [0, 0, 1],
      [0.48, 0.24, 0.63],
      [0.76, 0.41, 0.42],
      [0.94, 0.6, 0.23],
    ];
    for (const [col, shift] of [
      [edge, 1.5],
      [base, 0],
    ] as const) {
      for (const [dx, dy, k] of row) disc(col, x + w * dx + shift, y + h * dy - shift, w * k * 0.66, h * k);
    }
    for (let i = 0; i < 34; i++) {
      const t = rand(),
        u = x + t * w,
        v = y + h * (1 - (1 - t) * 0.48) + rand() * h * 0.57;
      r(pick(3) ? edge : base, u, v, 0.5 + rand() * w * 0.32, pick(3) ? 0.5 : 1);
    }
  }
  if (!wood)
    bothSides((left) => {
      const d = left ? 0 : 6;
      if (north) cloud(0, 12 + d, 32, 14, haze, sun);
      else cloud(-2, 24 + d + pick(4), 20 + pick(12), 6, mist, haze);
      cloud(-5, 28 + d, 37, 8, haze, glow);
      cloud(4, 38 + d * 0.7, 24, 6, glow, sun);
      for (let i = 0; i < 42; i++) {
        const x = rand() * 33,
          y = 42 + x * 0.3 + d + rand() * 6;
        r(pick(3) ? glow : sun, x, y, 0.5 + rand() * 9, 0.5 + rand());
      }
    });

  // Distant ridge, forest line and cold light reflected in the pass.
  function ridge(y: number, slope: number, c: string, relief: number) {
    let v = 0;
    for (let x = 0; x < 112; x++) {
      v = 0.8 * v + (rand() - 0.5) * relief;
      const top = y - slope * Math.abs(x - 56) + v + 2 * Math.sin(x * 0.37);
      r(c, x, top, 1, 104 - top);
      if (!pick(3)) r(c, x, top - rand() * 3, 0.5, 4);
    }
  }
  ridge(83, 0.73, glow, 4);
  ridge(87, 0.66, haze, 4);
  ridge(91, 0.62, mist, 6);
  function fir(x: number, y: number, h: number, c: string) {
    r(c, x, y - h, 0.5, h);
    for (let i = 1; i < 8; i++) {
      const t = y - h + (i * h) / 9,
        w = (h * i) / 44;
      poly(c, x - w, t + h * 0.15, x, t - h * 0.15, x + w, t + h * 0.17, x, t + h * 0.1);
      r(c, x - w, t + h * 0.13, rand() * 1.5);
    }
  }

  function spire(x: number, top: number, width: number, roof: number, lit: boolean) {
    const y = top + roof,
      edge = x + width,
      h = 90 - y;
    r(wall, x, y, width, h);
    r(stone, x, y, width * 0.58, h);
    r(mist, edge - 0.5, y, 0.5, h);
    r(stone, x - 1, y, width + 2, 1.5);
    r(mist, x + width * 0.62, y, width * 0.38 + 1, 1);
    if (roof) {
      poly(stone, x - 1, y, x + width * 0.5, top, edge + 1, y);
      poly(wall, x + width * 0.5, top, edge + 1, y, edge - 0.5, y);
      r(stone, x + width * 0.5, top - 3, 0.5, 5);
      if (lit && dawn) poly(rust, x + width * 0.5, top - 2, x - 3, top - 1, x - 5, top + 1, x + width * 0.5, top);
    } else {
      for (let t = 0; t <= width; t += 2) r(t >= width * 0.5 ? wall : stone, x + t - 1, y - 1.5, 1.5, 2);
    }
    for (let i = 0; i < 12; i++) r(pick(2) ? wall : mist, x + rand() * (width - 1), y + 2 + rand() * h, 0.5, 1 + pick(4));
    for (let t = y + 3; t < 78; t += 6) {
      r(lit && !pick(3) ? ochre : shade, x + 1, t, 1, 2.5);
      if (width >= 5) r(lit && !pick(3) ? flame : stone, edge - 2, t, 1, 2);
    }
  }
  function cliff(x: number, y: number, w: number) {
    const edge = x + w;
    poly(wall, x, 87, x, y + 4, edge - 1, y, edge, y + 9, edge + 1, 88);
    poly(stone, x, 88, x, y + 4, x + w * 0.55, y + 2, x + w * 0.3, 88);
    for (let i = 0; i < w * 3; i++) {
      const dx = rand() * w;
      r(dx > w * 0.5 ? mist : wall, x + dx, y + 4 + rand() * (84 - y), 0.5 + rand(), 1 + rand() * 7);
    }
    line(mist, x, y + 4, edge - 1, y, edge - 1, y + 4);
  }
  if (!wood)
    bothSides((left) => {
      const offset = (left ? 0 : 5) + (moon ? 5 : 0);
      const castle = left ? sky !== 5 : sky !== 1;
      if (castle) {
        spire(0, 34 + offset, 8, 7, false);
        spire(7, 28 + offset, 7, 10, true);
        spire(13, 40 + offset, 5, 0, false);
        spire(16, 45 + offset, 5, 8, true);
      }
      for (let i = 0; i < 7; i++) {
        const x = i * 5 + pick(3),
          base = 46 + offset + i * 3;
        cliff(x, base + pick(9) - (castle ? 0 : 17), 4 + pick(4));
      }
      if (!castle) {
        for (let i = 0; i < 12; i++) fir(rand() * 25, 75, 8 + pick(24), stone);
      } else spire(27, 56 + offset, 4, 0, false);
      for (let i = 0; i < 28; i++) {
        const x = rand() * 39,
          y = 81 + rand() * 8 + x * 0.15;
        r(pick(2) ? mist : haze, x, y - rand() * 9, 1 + rand() * 2, 14);
      }
    });
  if (wood)
    bothSides((left) => {
      for (const x of [38, 32, 24, 8, 18, 3]) {
        const c = x >= 30 ? haze : mist,
          slip = pick(16),
          w = 7 - x / 7;
        poly(c, x - w - slip, 0, x + 1 - slip, 0, x, 38, x - w * 0.4, 66, x + w, 90, x - w * 2, 90, x - w, 37);
        line(c, x - w, 60, x + 3, 47, x + 8, 43, x + 10, 38);
        for (let i = 0; i < 15; i++) disc(c, x + pick(12), 42 + pick(5), 1 + rand() * 3, 1 + rand());
      }
      for (let i = 0; i < 18; i++) fir(rand() * 32, 90, 25 + pick(20), wall);
      const reach = left ? 38 : 29;
      for (let t = 0; t < 3; t++) {
        const c = [mist, wall, stone][t];
        for (let i = 0; i < 65; i++) {
          const x = rand() * (reach + 19 - t * 7),
            y = 42 - t * 8 - x * 0.64 + pick(8);
          disc(c, x, y, 4 + rand() * 8, 3 + rand() * 6);
          if (!pick(6)) r(c, x, y, 0.5, 8 + rand() * 15);
        }
      }
    });
  ridge(93, 0.38, wall, 3);
  bothSides(() => {
    for (let i = 0; i < 38; i++) {
      const x = rand() * 42;
      fir(x, 90 + x * 0.21, 3 + rand() * (27 - 0.6 * x), pick(2) ? stone : wall);
    }
  });
  function bough(c: string) {
    poly(
      c,
      -3,
      1,
      1,
      6,
      2,
      14,
      7,
      5,
      13,
      4,
      19,
      -1,
      17,
      2,
      12,
      6,
      8,
      7,
      5,
      15,
      4,
      19,
      12,
      17,
      14,
      13,
      19,
      10,
      16,
      13,
      13,
      18,
      4,
      22,
      0,
      29,
      -3,
      31,
    );
    line(c, 7, 6, 4, 2, 4, 0, 1, -1);
    line(c, 4, 4, 7, 2, 6, -1);
    line(c, 14, 4, 20, 4, 24, 1, 24, -1);
    line(c, 4, 22, 10, 23, 14, 23, 18, 25, 22, 25, 25, 24, 25, 22);
    line(c, 7, 23, 8, 26, 10, 27);
    line(c, 17, 25, 19, 28, 21, 28);
    line(c, 13, 18, 18, 17, 19, 15);
    line(c, 15, 13, 15, 10, 16, 9);
  }
  if (!dawn && sky !== 5) bough(ink);
  ctx.save();
  ctx.translate(112, 0);
  ctx.scale(-1, 1);
  ctx.translate(wood || sky === 5 ? 1 : -8, moon ? -12 : sky === 5 ? 0 : 4);
  bough(wood ? ink : shade);
  ctx.restore();

  if (wood)
    bothSides((left) => {
      for (let i = 0; i < 120; i++) {
        const x = rand() * 45,
          y = 33 + rand() * 12 - 0.82 * x,
          c = pick(5) ? wall : mist;
        r(c, x, y, 1 + rand() * 2, 0.5 + rand() * 1.5);
        if (!pick(4)) line(c, x, y, x + 1, y + 1, x + 2, y + 1);
      }
      const root = left ? 15 : 7;
      poly(shade, 0, 0, root, 0, root - 8, 20, root - 3, 36, root + 3, 44, root, 68, root + 10, 79, 0, 96);
      poly(shade, root, 49, root + 9, 37, root + 17, 35, root + 26, 26, root + 19, 36, root + 11, 39, root, 57);
      for (let i = 0; i < 16; i++) {
        const x = root + pick(10),
          y = 37 + pick(4);
        line(stone, x, y, x - 5, y + 11, x - 7, y + 24, x - 5, y + 27);
      }
      for (let i = 0; i < 26; i++) {
        const x = rand() * 39,
          y = 12 + pick(9) - x * 0.33;
        disc(shade, x, y, 1 + pick(4), 1 + rand() * 3);
        if (!pick(3)) r(shade, x, y, 0.5, 10 + rand() * 20);
      }
      for (let i = 0; i < 24; i++) {
        const x = rand() * 39,
          y = 30 + rand() * 52;
        r(pick(4) ? sun : flame, x, y, 1, 1);
        r(glow, x + 1, y - 1, 0.5, 0.5);
      }
    });

  // Near bank. Ragged silhouettes and a few exposed rock faces break up the slope.
  bothSides((left) => {
    const foot = left ? 63 : 69;
    for (let i = 0; i < 12; i++) {
      const x = i * 3,
        y = foot + i * 2.7;
      fir(x, y + 9, 9 + rand() * 17, shade);
    }
    poly(ink, 0, foot, 6, foot + 3, 14, 79, 23, 84, 29, 92, 42, 99, 66, 100, 66, 112, 0, 112);
    for (let i = 0; i < 76; i++) {
      const x = rand() * 44,
        y = 97 - (44 - x) ** 2 * 0.013 + rand() * 3;
      r(ink, x, y, 2, 5);
      line(ink, x, y + 2, x + rand() * 4 - 2, y - rand() * 3);
    }
    const x = left ? 12 : 5;
    poly(
      ink,
      -1,
      43,
      3,
      56,
      x,
      49,
      x + 7,
      49,
      x + 1,
      50,
      5,
      59,
      1,
      73,
      11,
      69,
      18,
      67,
      23,
      62,
      20,
      67,
      15,
      71,
      7,
      73,
      5,
      83,
      0,
      87,
    );
    line(ink, x, 50, x + 4, 53, x + 4, 55, x + 8, 57);
    line(ink, 15, 71, 18, 71, 25, 73, 29, 71);
    line(ink, 0, 65, 6, 62, 10, 62, 12, 59);

    // Gnarled roots lit from the gap between the cliffs.
    for (let j = 0; j < 4; j++) {
      const dx = pick(7),
        y = 80 + pick(14);
      poly(ink, 0, y, dx + 8, y + 1, dx + 17, y + 8, dx + 26, y + 11, dx + 15, y + 10, dx + 6, y + 5, 0, y + 3);
      line(bark, 0, y, dx + 7, y + 1, dx + 16, y + 8, dx + 25, y + 11);
      line(rust, dx + 3, y, dx + 8, y + 1, dx + 12, y + 5);
      line(ochre, dx + 15, y + 7, dx + 18, y + 9, dx + 22, y + 10);
    }
    for (let i = 0; i < 19; i++) {
      const x = rand() * 32 - 5,
        y = 98 + rand() * 8 - (31 - x) ** 2 * 0.012,
        w = 1 + rand() * 4;
      poly(ink, x - w, y, x - 1, y - w, x + 2, y - w, x + w, y + 1, x + w, y + 4, x - w, y + 3);
      poly(shade, x - w, y, x - 1, y - w, x + 1, y - w, x + w, y, x, y - 1);
      line(pick(3) ? stone : rust, x - w, y - 1, x - 1, y - w, x + 2, y - w);
    }
  });

  function lantern(x: number, y: number) {
    r(ink, x - 1, y + 1, 2, 15);
    r(ink, x - 4, y - 8, 8, 10);
    poly(ink, x - 5, y - 7, x, y - 11, x + 5, y - 7);
    line(rust, x - 5, y - 7, x, y - 11, x + 5, y - 7);
    r(bark, x - 3, y - 6, 6, 6);
    r(ochre, x - 2.5, y - 5.5, 5, 4.5);
    r(flame, x - 1.5, y - 5, 3, 4);
    r(spark, x - 1, y - 4, 2, 2);
    r(shade, x - 2, y - 6, 0.5, 6);
    r(shade, x + 1.5, y - 6, 0.5, 6);
    r(rust, x - 4.5, y, 9);
    r(ochre, x - 2, y, 4, 0.5);
  }
  function ruin(x: number, y: number, w: number, h: number) {
    r(ink, x - 1, y, w + 2, h);
    r(bark, x, y, w, h - 1);
    for (let t = 0; t < h - 1; t += 3) {
      const offset = t % 2 ? 0 : -3;
      for (let u = offset; u < w; u += 6) {
        const a = x + Math.max(0, u),
          b = x + Math.min(w, u + 6);
        r(pick(3) ? shade : ink, a, y + t, b - a, 2.5);
        r(pick(3) ? rust : bark, a + 0.5, y + t, b - a - 0.5, 0.5);
        if (u + 6 >= w) r(ochre, b - 1, y + t, 1, 2);
      }
    }
    r(ink, x - 2, y - 2, w + 4, 2);
    r(rust, x - 2, y - 2, w + 4, 1);
    r(ochre, x + w / 2, y - 2, w / 2 + 1, 1);
    r(rust, x + 1, y + 2, 1.5, h - 3);
    r(ochre, x + w - 2, y + 3, 0.5, h - 5);
  }
  if (!wood) {
    ruin(-3, 68, 11, 18);
    ruin(8, 76, 8, 10);
    ruin(16, 87, 9, 7);
    ruin(107, 67, 10, 26);
    ruin(90, 84, 10, 8);
    disc(ink, 95, 88, 4);
    line(rust, 91, 88, 92, 85, 96, 84, 99, 87, 99, 90, 95, 92, 92, 91);
    line(ochre, 91, 87, 93, 85, 95, 85);
    for (let i = 0; i < 5; i++) {
      const x = 19 + i * 2,
        y = 93 + i * 1.5;
      r(ink, x - 1, y - 1, 8, 3);
      r(rust, x, y, 6, 1);
      r(ochre, x + 2, y, 3, 0.5);
    }
  }
  if (wood || moon || sky === 5) lantern(10, wood ? 83 : 74);
  if (!moon && !eclipse && !north) lantern(101, 86);
  if (eclipse || dawn) {
    for (let i = 0; i < 47; i++) {
      const x = rand() * 112;
      if (Math.abs(x - 56) > 34) r(pick(3) ? ochre : spark, x, 47 + rand() * 41, 0.5, 1 + rand());
    }
  }

  // Broken stone steps, with warmer, flatter highlights near the feet.
  r(ink, 0, 100, 112, 12);
  for (let y = 99; y < 112; y += 1.5) {
    for (let x = -3; x < 112;) {
      const w = 2 + pick(11),
        d = Math.abs(56 - x - w * 0.5),
        t = y + rand() * 0.65;
      const light = (y - 99) * 0.1 + d * 0.018 + rand() * 0.63;
      const c = light < 0.68 ? ochre : light < 1 ? rust : light < 1.6 ? bark : light < 2 ? shade : ink;
      r(c, x, t, w, 1.5);
      r(light < 0.8 ? flame : light < 1.35 ? ochre : light < 1.66 ? rust : stone, x + 1, t, rand() * (w - 1), 0.5);
      r(ink, x + w * 0.75, t + 1, 1, 0.5);
      x += w + 0.5;
    }
  }
  bothSides(() => {
    for (let i = 0; i < 35; i++) {
      const x = rand() * 42,
        y = 96 + rand() * 10 + x * 0.16;
      r(ink, x, y, 4, 2);
      r(pick(3) ? stone : rust, x + 0.5, y, 1 + rand() * 2, 0.5);
      if (x < 12) line(ink, x, y + 2, x + 1, y - 1, x + 2, y - 2);
    }
  });
}
