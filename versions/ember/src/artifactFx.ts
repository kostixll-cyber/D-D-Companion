import { family, forgeFor, viewAngle, type Forge } from "./forge";
import type { Item } from "./equipment";
import { rarityGem } from "./rarity";

// Each floating fragment is a tiny cut-stone sprite. Light, mid-tone,
// shadow and the shared ruby inlay read even on a 3× equipment canvas.
type Fragment = [light: string, mid: string, dark: string, rows: string];
const fragments: Record<string, Fragment> = {
  classic: [
    "#ffe4cd",
    "#ff617b",
    "#a7204e",
    "...+|..++o|..+oo|.+oro-|+orrr--|.oor--|..oo-|..o--|...-",
  ],
  elf: [
    "#eaffb5",
    "#59f5be",
    "#127978",
    "......+|....++o|..++oo-|.+ooo+-|+oor+o-|+or+o-|o-+o-|.+--|+",
  ],
  dwarf: [
    "#fff4a8",
    "#ffb441",
    "#ae451c",
    "...+|..++o|.+o.oo|+o.r.oo|.+oro-|..or-|.+oo--|+o.o.--|...-",
  ],
  orc: [
    "#fff1c7",
    "#df8049",
    "#8b2739",
    "+.....+|+o...+o|+oo.oo-|.o+r+-|..rrr|.+oro-|.o-o--|.-.o.-|...-",
  ],
  imperial: [
    "#fff9c6",
    "#ffc649",
    "#b16a2a",
    "...+|..++o|...o|+.oro.+|+orrr+o|.+oro-|.oooo-|.++++-|.-----",
  ],
  barbarian: [
    "#fffbdd",
    "#ffc68a",
    "#a05a38",
    "...++oo|..++oo-|.+oorr-|.+orr-|+o--o-|+o-..-|+o-|o-|-",
  ],
  demon: [
    "#ffe597",
    "#ff7b26",
    "#c02b41",
    "....+|...+o|.+.+o-|.o+oo-+|.ooroo-|+orrr-o|oorrr--|.oorr-|..---",
  ],
  necro: [
    "#f4e3ff",
    "#c48bff",
    "#733bcc",
    "..+++|.+++oo|++ooooo|+ooooo-|or-.rr-|o--.---|.oo-oo|..o.o|..-.-",
  ],
  celestial: [
    "#ffffff",
    "#8ceeff",
    "#6171f4",
    "...+|...+|+.+o+.+|.++r+o|+orrroo|.ooro-|-.oo-.-|...o|...-",
  ],
  pirate: [
    "#fff5b1",
    "#ffc746",
    "#a15324",
    "..+++|.+ooo-|+o+++o-|+o+ro--|+orro--|+ooro--|o-oo---|.oo---|..---",
  ],
  dragon: [
    "#fffd94",
    "#8ef95b",
    "#167e52",
    "+..+..+|+o.+.oo|+o+o+o-|.ooro-|.+rrr-|..oro|..+o-|...o|...-",
  ],
};

function sprite([light, mid, dark, rows]: Fragment) {
  const image = document.createElement("canvas");
  image.width = 9;
  image.height = 11;
  const ctx = image.getContext("2d")!;
  const colors: Record<string, string> = {
    "+": light,
    o: mid,
    "-": dark,
    r: rarityGem.artifact,
  };
  const pixels = rows.split("|");
  for (const outline of [true, false]) {
    pixels.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === ".") continue;
        ctx.fillStyle = outline ? "#160e27" : colors[row[x]];
        if (outline) ctx.fillRect(x, y, 3, 3);
        else ctx.fillRect(x + 1, y + 1, 1, 1);
      }
    });
  }
  return image;
}

// Local tracks, prior to the rotation of the blade, shaft or stock.
// In the inspector the anchor is the image centre. On the body it is
// the upper edge of the weapon, a shoulder, or the upper shield rim.
function track(f: Forge, detail: boolean) {
  const id = f.model,
    group = family(id);
  const length = (f.length - 3) * 0.65;
  const girth = (f.width - 3) * 0.45;
  const edge = f.curve * 0.48;
  return (a: number): [number, number] => {
    const u = Math.cos(a),
      v = Math.sin(a),
      wave = 2 * u * v;
    switch (group) {
      case "blade": {
        const reach =
          id === "dagger"
            ? 8
            : id === "shortsword"
              ? 10
              : id === "greatsword"
                ? 15
                : 13;
        const width =
          id === "rapier"
            ? 4
            : id === "greatsword"
              ? 8
              : id === "katana"
                ? 5
                : 6;
        const bevel =
          f.edge === "serrated"
            ? Math.sin(7 * a)
            : f.edge === "wave"
              ? wave
              : 0;
        return [
          (width + girth + bevel) * u +
            edge * (1 - v) ** 2 * (id === "scimitar" ? 0.85 : 0.55),
          (reach + length) * v,
        ];
      }
      case "axe": {
        const span = id === "greataxe" ? 14 : id === "axe" ? 9 : 12;
        return [
          (span + girth) * u,
          (id === "twinaxe" ? 8 * wave : 7 * v - 4 * u * u) - (detail ? 5 : 1),
        ];
      }
      case "blunt": {
        const lobes =
          id === "morningstar"
            ? 8
            : id === "mace"
              ? 6
              : id === "club" || id === "greatclub"
                ? 3
                : 4;
        const radius =
          (id === "maul" || id === "greatclub" ? 10 : 8) +
          girth +
          1.8 * Math.cos(lobes * a);
        return [
          radius * u * (id === "pick" ? 1.5 : id === "warhammer" ? 1.34 : 1.15),
          radius * v - (detail ? 6 : 1),
        ];
      }
      case "pole": {
        const tines = id === "trident" ? 3 : id === "halberd" ? 2 : 1;
        const head = id === "glaive" ? 5 : id === "pike" ? 2 : 3;
        return [
          (head + girth + 3 * (1 - v)) * Math.cos(tines * a),
          (id === "javelin" ? 10 : id === "lance" ? 16 : 13) * v + length * v,
        ];
      }
      case "bow":
        return [
          (id === "longbow" ? 9 : 7) * u - 4 * wave,
          (id === "longbow" ? 15 : 12) * v,
        ];
      case "crossbow": {
        const span =
          id === "handcrossbow" ? 8 : id === "heavycrossbow" ? 15 : 12;
        return [span * u, 9 * v - 6 * Math.abs(u)];
      }
      case "magic":
        if (id === "orb")
          return [12 * u + 2 * Math.cos(3 * a), 12 * v - 2 * Math.sin(3 * a)];
        if (id === "grimoire") return [14 * u, 9 * v - 5 * Math.abs(u)];
        return [9 * wave, (id === "wand" ? 8 : 10) * v - (detail ? 7 : 1)];
      case "special":
        if (id === "whip") return [11 * wave, 12 * v];
        if (id === "flail") return [10 * u, 8 * v + 4 * wave];
        if (id === "sickle") return [9 * u + 6 * v * v, 10 * v - 3];
        if (id === "dart") return [5 * u, 14 * v];
        return [8 * u, 9 * v + 4 * u * u];
      case "light":
        return [
          13 * u + 2 * Math.sin((id === "studded" ? 6 : 3) * a),
          (id === "padded" ? 6 : 8) * wave - 5,
        ];
      case "medium": {
        if (id === "hide") return [12 * u + 3 * wave, 8 * v - 4];
        if (id === "chainshirt") return [13 * u, 7 * v + 2 * Math.sin(6 * a)];
        if (id === "scale")
          return [13 * u, 8 * v - 5 * Math.abs(Math.cos(3 * a))];
        return [(id === "halfplate" ? 16 : 13) * u, 9 * v - 3 * Math.abs(u)];
      }
      case "heavy":
        if (id === "ring")
          return [13 * u + 2 * Math.cos(5 * a), 8 * v + 2 * Math.sin(5 * a)];
        if (id === "chain") return [14 * u, 9 * v + 2 * Math.sin(8 * a)];
        return [
          14 * u,
          9 * v - 6 * u * u + (id === "splint" ? 2 * Math.sin(4 * a) : 0),
        ];
      case "shield": {
        const radius = id === "buckler" ? 12 : 15;
        if (id === "roundshield" || id === "buckler")
          return [radius * u, radius * v];
        if (id === "tower")
          return [12 * Math.sin(1.6 * u), 16 * Math.sin(1.6 * v)];
        if (id === "heater") return [15 * u, 13 * v - 6 * Math.abs(u)];
        return [(14 - (id === "kite" ? 6 : 4) * v) * u, 15 * v - 3 * u * u];
      }
    }
  };
}

export function artifactFx(
  item: Item,
  scale: number,
  width: number,
  height = width,
) {
  const f = forgeFor(item);
  const detail = width === 64;
  const fragment = fragments[f.theme ?? "classic"] ?? fragments.classic;
  const image = sprite(fragment);
  const trail = ["", "e0", "a0", "60"].map((alpha) => fragment[1] + alpha);
  const angle = viewAngle(f.model, detail, !detail);
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const path = track(f, detail);
  // Keep the entire loop, including the wake, in a small lookup table.
  // The hero reuses it as the mount moves between cached breathing poses.
  const period = 34 + f.length + f.width + (f.seed % 7);
  const points = Array.from({ length: period }, (_, i) => {
    const phase = (i * Math.PI * 2) / period;
    let [x, y] = path(phase);
    // Secondary motion follows the character of the engraving.
    if (f.theme === "elf") x += 1.8 * Math.sin(3 * phase);
    if (f.theme === "demon") y -= 3 * Math.abs(Math.sin(2 * phase));
    if (f.theme === "necro") y += 1.5 * Math.cos(3 * phase);
    if (f.theme === "dragon") x += 1.5 * Math.sin(4 * phase);
    if (f.theme === "dwarf") {
      x = Math.round(x);
      y = Math.round(y);
    }
    if (!detail && item.kind === "armor") {
      x = x * 0.58 - (item.shield ? 5 : 0);
      y = y * 0.68 + (item.shield ? 8 : 0);
    }
    return {
      x: (x * cos - y * sin) * scale,
      y: (x * sin + y * cos) * scale,
      depth: Math.sin(phase),
    };
  });
  const count = detail ? 3 : 2;
  return (ctx: CanvasRenderingContext2D, x: number, y: number, t: number) => {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const grid = ctx.canvas.width / width;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const size = grid * scale * (detail ? 0.43 : 0.5);
    for (let i = 0; i < count; i++) {
      const step = (t + f.seed + Math.floor((period * i) / count)) % period;
      const depth = points[step].depth;
      for (let j = f.glow ? 3 : 0; j >= 0; j--) {
        const point = points[(step + period - j) % period];
        let px = x + point.x;
        if (!detail) {
          // Keep the outer shoulder and weapon trails clear of the face.
          if (item.kind === "weapon" && (y < height * .48 || Math.abs(x-width/2)>12))
            px = x < width / 2 ? Math.min(px, width / 2 - 11) : Math.max(px,width/2+11);
          else if (item.kind === "armor" && !item.shield)
            px = Math.min(px, width / 2 - 11);
          px = Math.min(width - 3, Math.max(3, px));
        }
        const cx = Math.round(px * grid),
          cy = Math.round(((y + point.y) * ctx.canvas.height) / height);
        if (j) {
          const r = Math.max(1, Math.round((4 - j) * size * 0.7));
          ctx.fillStyle = trail[j];
          ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
        } else {
          const p = size * (1 + depth * 0.18);
          const w = Math.round(p * 9),
            h = Math.round(p * 11);
          ctx.drawImage(
            image,
            cx - Math.floor(w / 2),
            cy - Math.floor(h / 2),
            w,
            h,
          );
        }
      }
    }
    ctx.restore();
  };
}
