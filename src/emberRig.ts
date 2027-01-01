import { cloaks, jobs, skin, type Look } from "./portraitStyle";
import type { Choices, Physique } from "./rules";
import { family, forgeFor, type Forge } from "./forge";
import type { Item } from "./equipment";
import { rarity, rarities, rarityGem } from "./rarity";
import { bowHold } from "./emberBows";
import { alloys, type Hold } from "./forgeArt";
// Fasteners share one finish from gorget to boots, even on dyed leather.
export function fittings(item: Item | undefined, design: Forge | undefined) {
  const finishes = {
    common: "iron",
    uncommon: "steel",
    rare: "silver",
    veryRare: "gold",
    legendary: "gold",
    artifact: design?.material === "silver" ? "obsidian" : "silver",
  } as const;
  const metal = item ? finishes[rarity(item)] : "bronze";
  return alloys[metal].map((c) => c.slice(1));
}

export type Pose = { blink: boolean; lift: number; sway: number; hurt: boolean; asleep?: boolean };
export const ink = "0b0a18";
export const leather = ["1b1321", "39202a", "663439", "aa5940", "ed9859"];
export const gilt = ["341b25", "704032", "b5733c", "efb85c", "fff0ac"];
export function mix(c: string, d: string, ratio: number) {
  return [0, 2, 4]
    .map((i) =>
      Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - ratio) + parseInt(d.slice(i, i + 2), 16) * ratio)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
}

// Width, height, shoulder joint, half waist and foot spacing on the drawing board.
// Shorter ancestries also have a lower pelvis and a relatively longer trunk.
const measure = {
  human: [100, 100, 12, 8, 11],
  elf: [93, 105, 11, 7, 10],
  // The dwarf is drawn on a square grid. Stature comes from the skeleton.
  dwarf: [100, 100, 16, 12, 13],
  halfling: [74, 68, 12, 9, 11],
};

export function rig(
  race: Choices["race"],
  physique: Physique,
  items: Item[],
  carried: string[],
  look?: Look,
  pose?: Pose,
) {
  const [width, height, span, taper, stride] = measure[race];
  const female = physique.sex === "female",
    accent = physique.fantasy;
  const build = physique.build === "strong" ? 1 : physique.build === "slim" ? -1 : 0;
  const dwarf = race === "dwarf",
    short = dwarf || race === "halfling";
  const lift = pose?.lift ?? 0,
    wind = pose?.sway ?? 0;
  const job = look
    ? jobs[look.job]
    : carried.includes("book")
      ? "wizard"
      : carried.includes("symbol")
        ? "cleric"
        : carried.includes("tools")
          ? "rogue"
          : "fighter";
  const mage = job === "wizard",
    scout = job === "rogue",
    priest = job === "cleric";
  const weapon = items.find((i) => i.kind === "weapon"),
    shield = items.find((i) => i.shield),
    armor = items.find((i) => i.kind === "armor" && !i.shield);
  const design = weapon && forgeFor(weapon);
  const model = design?.model ?? "",
    kind = model ? family(model) : null;
  const f = armor ? forgeFor(armor) : undefined;
  const id = f?.model,
    theme = f?.theme ?? "classic",
    group = f ? family(f.model) : null;
  const heavy = group === "heavy",
    plate = id === "plate" || id === "halfplate" || id === "breastplate";
  const solid = heavy || plate || id === "scale";
  const grade = armor ? Object.keys(rarities).indexOf(rarity(armor)) : 0;
  const trim = f?.color.slice(1) ?? "bd773d";
  const gem = armor && grade ? rarityGem[rarity(armor)].slice(1) : priest ? "62ded8" : "f1b859";
  const cloth = cloaks[look?.cloak ?? (mage ? 0 : priest ? 3 : scout ? 2 : 1)].slice(1);
  const fabric = [mix(cloth[0], ink, 0.6), ...cloth];
  const drawBow = kind === "bow" && !shield;
  const cross = kind === "crossbow" && !shield && model !== "handcrossbow";
  const fire =
    !drawBow &&
    !cross &&
    !!look &&
    !shield &&
    !weapon?.twoHanded &&
    (mage || priest || look.head === 3 || look.head === 4);
  const hot = fire && (mage || look?.head === 4);
  const skinTone = look ? skin[look.skin].slice(1) : ["6c3940", "a66343", "d39766", "ffdda1"];
  const metal = fittings(armor, f);
  const patina = f ? [0.48, 0.24, 0, 0.05, 0.12][f.condition] : 0;
  const material = f
    ? alloys[f.material].map((c) => mix(c.slice(1), f.condition < 2 ? "823b23" : "fff1c8", patina))
    : fabric;
  const bodyX = 53,
    shoulder = span + 2 * build - Number(female),
    waist = taper + 2 * build - Number(female) * 2;
  const hip = Math.max(waist + 1, 9 + build + Number(female) * (1 + Number(accent)) + Number(short));
  const pole = kind === "pole";
  const high = ["greatsword", "greataxe", "twinaxe", "greatclub", "maul"].includes(model);
  const side = !shield && !fire && ["katana", "saber", "scimitar"].includes(model);
  const planted = ["longsword", "rapier"].includes(model) || side;
  const low = !planted && !high && (kind === "blade" || kind === "axe" || kind === "blunt" || model === "sickle");
  const stance = stride + build - (pole || drawBow || mage ? 3 : high || side ? 1 : 2);
  const tilt = high ? -1 : pole ? 1 : scout ? 1 : 0;
  const top = (dwarf ? 44 : 32) - lift,
    belt = (dwarf ? 66 : short ? 59 : 55) - Number(scout);
  const near = bodyX - shoulder + tilt,
    far = bodyX + shoulder - 2 + tilt;
  const front = bodyX + 3,
    chin = top - 1;
  const blade = kind === "blade",
    bow = kind === "bow" || kind === "crossbow";
  const open = !weapon && fire;
  // Positions of the wrists and elbows are paired. Ground contacts do not bob with breathing.
  let gx = near - 11,
    gy = belt - 1 - lift,
    ox = far + 5,
    oy = belt + 7 - lift;
  let ex = near - 4,
    ey = top + 15,
    fx = far + 5,
    fy = top + 15;
  let hold: Hold | undefined;
  let wx = 0,
    wy = 0;
  const extra = (design?.length ?? 3) - 3;
  if (pole) {
    gx = 40;
    gy = dwarf ? 58 : 56;
    ex = near - 2;
    ey = top + 13;
    hold = { angle: -2.37, reach: 58, tail: 58 + extra * 2, thickness: 0.84, maxLeft: 32, maxDown: 43 };
  } else if (high) {
    gx = 30;
    gy = top - 6;
    ex = Math.min(near - 8, 29);
    ey = top + 9;
    ox = far + 2;
    oy = belt - 1 - lift;
    fx = far + 10;
    hold = {
      angle: 1.8,
      reach: (model === "greatsword" ? 69 : 65) + extra * 1.5,
      tail: 17,
      maxRight: 72,
      maxLeft: 23,
      maxUp: 17,
      thickness: 0.93,
    };
  } else if (planted) {
    if (side) {
      gx = near - 11;
      gy = top + 6;
      ex = near - 8;
      ey = top + 17;
      ox = far + 13;
      oy = 56 - extra * 2;
      fx = far + 6;
    } else {
      gx = Math.max(22, near - 15);
      gy = 51 - extra * 2;
      ex = near - 4;
      ey = top + 14;
      ox = far + 2;
      oy = belt - 1 - lift;
      fx = far + 10;
    }
    hold = {
      angle: Math.PI,
      reach: 100 - (side ? oy : gy),
      thickness: 0.9,
      maxLeft: side ? 44 : 19,
      maxRight: side ? 24 : 44,
    };
  } else if (drawBow && design) {
    const { span, rise } = bowHold(design);
    wx = bodyX + 1;
    wy = belt + 6 - lift;
    gx = wx - span;
    ox = wx + span;
    gy = oy = wy - rise;
    ex = near - 6;
    fx = far + 7;
    ey = fy = top + 15;
    hold = { angle: -Math.PI / 2, thickness: 0.74 };
  } else if (cross) {
    gx = 44;
    gy = belt + 2 - lift;
    ex = near - 6;
    ox = 58;
    oy = gy - 1;
    fx = far + 6;
    hold = { angle: 1.48, thickness: 0.74 };
  } else if (low) {
    gx = Math.max(28, near - 9);
    gy = belt + (dwarf ? -2 : 4) - lift;
    const small = model === "dagger" || model === "hammer" || model === "axe" || model === "club";
    hold = { angle: -2.65, reach: (small ? 22 : 31) + extra * 2, maxLeft: 24, maxDown: 36, thickness: 0.86 };
    ox = far + 1;
    oy = belt - 2 - lift;
    fx = far + 9;
  } else if (!weapon) {
    gx = open ? bodyX + 2 : near - 5;
    gy = belt + (open ? -3 : 7) - lift;
  }
  if (fire) {
    ox = far + 16;
    oy = top + 13;
    fx = far + 3;
  }
  if (shield) {
    ox = far + (dwarf ? 13 : 11);
    oy = belt + 1 - lift;
    fx = far + 5;
  }
  if (!drawBow) {
    wx = side ? ox : gx;
    wy = side ? oy : gy;
  }
  return {
    race,
    look,
    pose,
    carried,
    short,
    dwarf,
    build,
    female,
    accent,
    width: width - Number(female) * 3,
    height: height - Number(female) * 3,
    mage,
    scout,
    priest,
    armor,
    weapon,
    shield,
    kind,
    model,
    f,
    id,
    theme,
    heavy,
    plate,
    solid,
    grade,
    trim,
    gem,
    fabric,
    fire,
    hot,
    skinTone,
    metal,
    material,
    wind,
    top,
    belt,
    chin,
    near,
    far,
    front,
    bodyX,
    shoulder,
    waist,
    hip,
    stance,
    tilt,
    blade,
    bow,
    open,
    drawBow,
    cross,
    pole,
    high,
    side,
    planted,
    low,
    hold,
    ex,
    ey,
    fx,
    fy,
    wx,
    wy,
    gx,
    gy,
    ox,
    oy,
  };
}
export type Rig = ReturnType<typeof rig>;
