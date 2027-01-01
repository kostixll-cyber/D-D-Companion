import type { Item } from "./equipment";
import { cloaks, eyes, locks, skin, type Look } from "./portraitStyle";
import { racePixels } from "./racePixels";
import { shoulders, tips } from "./portraitGear";

// The badges and the atelier share a 28-cell drawing grid. A space in a
// stamp leaves the layer below it intact. All coordinates refer to that grid.
const { human, elf, dwarf, halfling } = racePixels;
const skies = [
  ["222043", "595691", "c6edff"],
  ["592139", "953039", "ffb150"],
  ["103637", "1a5143", "b6df70"],
  ["154259", "26738a", "84f6fb"],
  ["331930", "692039", "fe5334"],
  ["352045", "654677", "ff9f96"],
];
const skull = [
  "        oooooooo",
  "      oossttuuuvoo",
  "    oossttuuuuvvvvo",
  "   ossttuuuvvwwvvvvo",
  "  ossttuuuvvvvvvvvvvo",
  " osssttuuuuuuuvvvvvo",
  " osssttuuuuuuuuuvvvo",
  " ossstttuuuuuuuvuvvo",
  " ossstttuuuuuuvvvvvo",
  " ossttsssttsooxuuvvo",
  "  osstsssuuwEotuvvvo",
  "   osststtuxttstuvvo",
];
// Left and right edges of the cheekbones, jaw and chin from row 14.
const jaws = [
  [
    [9, 9, 9, 9, 10, 12, 14],
    [23, 22, 22, 21, 20, 20, 18],
  ],
  [
    [8, 8, 8, 8, 9, 10, 13, 16],
    [23, 23, 23, 22, 22, 21, 20, 18],
  ],
  [
    [8, 8, 8, 8, 8, 8, 9, 13],
    [23, 22, 22, 22, 22, 22, 21, 20],
  ],
  [
    [10, 10, 10, 10, 11, 11, 12, 14, 16],
    [22, 22, 21, 21, 21, 20, 20, 19, 18],
  ],
  [
    [8, 8, 9, 10, 11, 13, 15, 17],
    [23, 23, 22, 21, 20, 19, 18, 17],
  ],
  [
    [8, 7, 8, 9, 10, 11, 13, 15],
    [23, 23, 22, 21, 20, 20, 19, 18],
  ],
];
const hood = [
  "         oooooooooo",
  "       ooAABBBBBBBCoo",
  "      oABBBBCCCCBBBCoo",
  "     oABBCCBBBBAAABBCCo",
  "    oABCCBAAooooooAABBCo",
  "   oABBBAooo      ooABCo",
  "   oBCBAo           oABCo",
  "  oABBAo             oBCo",
  "  oABBAo              oBCo",
  "  oBBAo                oBo",
  "  oBBAo                oBo",
  " oABBAo                 ACo",
  " oABAAo                 ACo",
  " oBBAAo                 ABo",
  " oBBAAo                 ABo",
  "oABBAAAo               oABBo",
  "oABBAABo               oABBo",
  "oABABBAAo             oABABo",
  "oABABBAAo             oABABo",
  " oABABBAAo           oABABo",
  " oAABABBBAoo       ooABABBo",
  "  oBAABBBCCAo     oABBBBAo",
];
const wizardHat = [
  "          ooBBBCCBo",
  "        ooABCCBBBCCoo",
  "       oABCCAABAAABCCoo",
  "      oABBAAAABAAoABBBBo",
  "     oABAAAABBBAAooooABBo",
  "    oABBBCCCCCBBBBo  oAGo",
  "    oAGgggggggGGGGgo  oG",
  "  ooABBBBAAAGwGABBBCCooo",
  "ooBBBCCCCCCGGEGGCCCCCCCBBo",
  "AABBAAAoooooGGoooooAAABBBCCo",
  "ooooooo               oooooo",
];

export function emberPortrait(
  ctx: CanvasRenderingContext2D,
  look: Look,
  layer: "portrait" | "landscape" | "head",
  blink: boolean,
  equipment?: Item[],
) {
  const { hair, race, head, mark, beard, face, sex, job, style, mood } = look;
  const [, s, t, u, v] = skin[look.skin];
  const [, h, a, b, c] = locks[look.locks];
  const [, H, A, B, C] = cloaks[look.cloak];
  const [, e, E] = eyes[look.eyes];
  const [sky, cloud, light] = skies[look.sky];
  const palette: Record<string, string> = {
    h,
    a,
    b,
    c,
    H,
    A,
    B,
    C,
    s,
    t,
    u,
    v,
    e,
    E,
    ".": sky,
    ":": cloud,
    "*": light,
    o: "110e1c",
    x: "42203a",
    w: "fff3d3",
    g: "cc7732",
    G: "ffca54",
    m: "253047",
    n: "506178",
    p: "a5baca",
    r: "ff7858",
  };
  const dot = (x: number, y: number, color: string) => {
    ctx.fillStyle = "#" + palette[color];
    ctx.fillRect(x, y, 1, 1);
  };
  function row(x: number, y: number, strip: string) {
    for (let i = 0; i < strip.length; i++)
      if (strip[i] !== " ") dot(x + i, y, strip[i]);
  }
  function stamp(x: number, y: number, lines: string[]) {
    lines.forEach((line, i) => row(x, y + i, line));
  }
  function copy(
    rows: string[],
    top: number,
    bottom: number,
    mask: (x: number, y: number, k: string) => boolean,
    dx = 0,
    dy = 0,
  ) {
    for (let y = top; y <= bottom; y++)
      for (let x = 0; x < 28; x++) {
        const k = rows[y][x];
        if (mask(x, y, k)) dot(x + dx, y + dy, k);
      }
  }

  if (layer !== "head") {
    ctx.fillStyle = "#" + sky;
    ctx.fillRect(0, 0, 28, 28);
    stamp(0, 14, ["::", "::::", "::::::::", ":::::::::"]);
    stamp(24, 5, ["  ::", "::::", "::"]);
    if (look.sky === 0 || look.sky === 4)
      stamp(19, 1, [
        "  ***",
        " *:::*",
        "*:::::*",
        "*:::::*",
        "*:::::*",
        " *:::*",
        "  ***",
      ]);
    for (const [x, y] of [
      [2, 10],
      [25, 16],
      [4, 2],
      [9, 0],
      [26, 8],
    ])
      dot(x, y, "*");
    if (layer === "landscape") return;
    const weapon = equipment?.find((it) => it.kind === "weapon");
    const armor = equipment?.find((it) => it.kind === "armor" && !it.shield);
    if (look.weapon && (!equipment || weapon)) {
      const standard = ["longsword", "shortbow", "staff", "mace"][job];
      const model = weapon?.forge?.model ?? weapon?.id ?? standard;
      // Wood has its own palette, independent of hair dye.
      palette.J = "643039";
      palette.K = "aa573d";
      palette.L = "ed9955";
      stamp(
        0,
        10,
        (tips[model] ?? tips[standard])
          .replaceAll("a", "J")
          .replaceAll("b", "K")
          .replaceAll("c", "L")
          .split("/"),
      );
    }
    const wide = look.build - 1 + (race === 2 ? 1 : 0) - sex;
    const cloth = [human, halfling, elf, human][job].rows;
    const rise = style === 2 ? 1 : 0;
    for (let y = 16; y < 28; y++) {
      const line = cloth[Math.min(27, y + rise)];
      for (let x = 0; x < 28; x++) {
        const k = line[x];
        if ("ABCgoGx".includes(k))
          dot(x + (x < 9 ? -wide : x > 21 ? wide : 0), y, k);
        else if (y >= 20 && x >= 7 && x <= 20) dot(x, y, "A");
      }
    }
    stamp(7, 18, [
      "oBAsssssssttAABo",
      "oCBBAssttuvvABCo",
      " oBCBBAAttuABBo",
      "  oBBCCBBAABBo",
      "   ABBBCCCBBBo",
      "     AAABBBBAo",
    ]);
    if (sex && look.fantasy)
      stamp(11, 20, [
        "AssttuuvvA",
        "BAsttuuvAB",
        " BAstuuvAB",
        "  AsttuAB",
        "  BAttAB",
        "   BAAB",
      ]);
    if (job === 3 || style === 1)
      stamp(13, 22, ["  g", " gGg", "gGEGg", " gGg", "  g"]);
    if (job === 2) stamp(12, 23, ["BBCCBB", " BgGB", "  GE", "  gG"]);
    if (look.garb)
      stamp(4 - wide, 21, [" onp", "onppn", "opnnm", " mnmm", "  mm"]);
    if (armor)
      stamp(
        2 - wide,
        20,
        (shoulders[armor.forge?.model ?? armor.id] ?? shoulders.plate).split(
          "/",
        ),
      );
    if (equipment?.some((it) => it.shield))
      stamp(22, 18, shoulders.shield.split("/"));
  }

  // Back locks and ties lie behind the ear. An opaque helmet conceals
  // all hair, so swapping a style beneath it leaves the silhouette alone.
  const exposed = head !== 2 && head !== 3;
  const braid = (x: number, y: number, n: number) => {
    for (let i = 0; i < n; i++)
      stamp(x - (i % 2), y + i * 3, ["oabco", "obcao", "oabao"]);
    stamp(x, y + 3 * n, ["ogGo", "oabo", " ao"]);
  };
  if (exposed) {
    if (hair === 1 || hair === 7 || hair === 10) {
      for (let y = 7; y < (hair === 1 ? 19 : 25); y++)
        row(3, y, "oabbao             obao");
    }
    if (hair === 4)
      stamp(0, 6, [
        "   ogGo",
        "  obcGo",
        " obbaao",
        "ocbaao",
        "obaao",
        "obabo",
        "oaabo",
        "oaabo",
        " oabo",
        " obao",
        "  obao",
        "   obao",
        "  oabo",
        " oabo",
        " oo",
      ]);
    if (hair === 8)
      stamp(0, 4, [
        "    oobbbbbb",
        "  oobccbaaaa",
        " oabbbabaaaa",
        "obbbabaaaaaa",
        "oabaabbbaaaa",
        "oababaaaaaaa",
        " oababaaaaaa",
        "oababaaaaaaa",
        "oabaaaaaaa",
        " oabaaaaa",
        "  oaaaa",
        "   ooo",
      ]);
  }
  stamp(4, 2, skull);
  // Faces share the same eye line, with the original highlights and nose
  // of each badge. The chin is drawn separately for every face option.
  const base = race === 1 ? elf : race === 3 ? halfling : human;
  const shift = race === 3 ? -1 : 0;
  copy(
    base.rows,
    10 - shift,
    13 - shift,
    (x, y, k) => x >= 9 && x <= 23 && !"abcGg.".includes(k),
    0,
    shift,
  );
  if (race === 1) row(12, 10, "xxuvvvu");
  const [left, right] = jaws[face];
  for (let i = 0; i < left.length; i++) {
    const l =
      left[i] -
      (race === 2 ? 1 : 0) +
      (race === 1 && i > 1 && i < left.length - 2 ? 1 : 0);
    const r = right[i] - (race === 1 && i >= 3 ? 1 : 0);
    const last = i === left.length - 1;
    row(l - 1, 14 + i, "o" + "x".repeat(Math.max(0, r - l + 1)) + "o");
    if (last) continue;
    for (let x = l; x <= r; x++) {
      const d = x - l;
      const col =
        d === 0
          ? "x"
          : d < 3
            ? "s"
            : d < 5 || i >= left.length - 2
              ? "t"
              : x >= r - 1
                ? "v"
                : "u";
      dot(x, 14 + i, col);
    }
  }
  if (race === 0) stamp(16, 14, ["uxtuuvw", "uutxxv", "uvvuu"]);
  if (race === 1) stamp(15, 14, ["vtuvvvw", "vvsstuv", "uvvvvv"]);
  if (race === 3) stamp(16, 14, ["suvsuvs", "vtvvus", "uussuv"]);
  const lip = race === 0 ? 16 : 15;
  row(lip, 17, ["xxxx", "xuuux", "xxxx"][mood]);
  if (mood === 1) row(lip + 1, 18, "xxx");
  if (sex) row(lip + 1, mood === 1 ? 19 : 18, "trt");
  if (race === 2) {
    stamp(8, 10, [
      "xxxxxssttuuxxx",
      "sttsoxtuuvvsttu",
      "uuwEootuvvvxEowu",
      "sttxxttuvvwvvxx",
      "ssttttuvvwwvvtt",
      "sttttxuuuvvtx",
    ]);
  }
  if (mood === 2) row(10, 10, "xxssttuuuvvssxx");
  const eyeX = race === 0 ? 15 : race === 1 ? 12 : race === 2 ? 11 : 12;
  const farEye = [21, 19, 20, 20][race];
  for (const x of [eyeX, farEye]) {
    if (sex || mood === 2) row(x - 2, 11, "xooo");
    if (blink) row(x - 2, 12, "txxx");
    else {
      if (x === eyeX) row(x - 1, 12, "wEo");
      else row(x, 12, "Eow");
      if (sex) dot(x, 13, "e");
    }
  }
  if (mark === 1) row(10, 14, "s s s s    s s");
  if (mark === 2)
    stamp(eyeX - 3, 9, ["    s", "   s", "   t", " ", "  s", " x", "s"]);
  if (mark === 3) stamp(9, 12, [" E", "E E", " E", " E E", "  E"]);
  if (mark === 4)
    stamp(6, 9, ["oo", "  ooo", "     oooo", "      ommoo", "       ooo"]);
  // Fringes and sideburns borrow the badge silhouettes at native size.
  const fringe =
    hair === 3 || hair === 8
      ? halfling
      : hair === 7 || hair === 10 || hair === 1
        ? elf
        : human;
  if (head !== 3 && hair !== 5) {
    if (hair === 6) {
      stamp(8, 0, [
        "   ooo oo oo",
        "  obcboabcbo",
        " oabbbcbbbco",
        " oabaabbccbo",
        "oabbabcbbbo",
        "oabaabbbbo",
        " oaaaaboo",
        "  oabao",
        "   oo",
      ]);
    } else {
      copy(
        fringe.rows,
        0,
        14,
        (x, y, k) =>
          (exposed || (y >= 6 && x > 6 && x < 22)) &&
          ("abc".includes(k) ||
            (y <= 9 &&
              "ogG".includes(k) &&
              !(fringe === elf && x > 9 && x < 21)) ||
            (x <= 5 && y <= 11 && k === "o")),
      );
      if (hair === 1) {
        stamp(5, 6, [
          "abcbbcccbbccccbbcbo",
          "abcbbaabbbbaaabbcbo",
          "abaabaabbbaaabaabao",
          "aba  aa   a   a",
        ]);
        for (let y = 9; y < 19; y++) row(4, y, "bacbo");
      }
      if (exposed && hair === 9)
        stamp(3, 0, [
          "    ooooooo",
          "  oobcccbbao",
          " obbbaabbabo",
          " obbaaaabaaGo",
          " ooabaabbgGo",
          "   oooggGo",
        ]);
      if (exposed && hair === 8)
        stamp(4, 0, [
          "  oo oooboooo oo",
          " obbobcabbbbboabo",
          "obcbcbabababbcbcbo",
          "abbabaabbbbaaaaaaao",
        ]);
      if (exposed && hair === 11) {
        for (let x = 3; x < 11; x += 2)
          stamp(x, 4 + (x % 3), [
            "obco",
            "obao",
            "obbo",
            "oabo",
            "oabo",
            "obao",
            "obao",
            "ogGo",
            "oabo",
            " oo",
          ]);
        stamp(11, 5, [" obcabcbbo", " obaobabo", "oabo oao", "ogGo", "oao"]);
      }
    }
  }
  if (race === 1) {
    stamp(0, 9, [
      "wo",
      "vwwo",
      " vvvw",
      "  sttvu",
      "   xxtu",
      "    oax",
      "      G",
      "      E",
      "      G",
    ]);
    stamp(23, 9, ["  oow", "owwvo", "wvo", "vx"]);
  } else if (head !== 2 && head !== 3) {
    stamp(5, 11, ["ouvo", "osts", "oxst", " oxx"]);
    if (race === 3) stamp(23, 11, [" oo", "uvvo", "sto", "xo"]);
  }
  if (exposed) {
    if (hair === 2 || hair === 7) braid(4, 14, 3);
    if (hair === 7) braid(22, 16, 2);
    if (hair === 10)
      copy(elf.rows, 13, 27, (x, y, k) => x <= 9 && "abc".includes(k));
    if (hair === 11)
      for (let i = 0; i < 3; i++)
        stamp(2 + i * 2, 13 + i, [
          "oabo",
          "obco",
          "obao",
          "oabo",
          "ogGo",
          "oabo",
          " oo",
        ]);
  }
  if (beard === 1)
    stamp(9, 15, ["a a", " a a", "a a a", " a a a", "  a a a a a", "     aaa"]);
  if (beard === 2 || beard === 3) {
    const braided = beard === 3;
    copy(
      dwarf.rows,
      13,
      27,
      (x, y, k) =>
        y === 13
          ? x >= 6 && x < 24
          : x >= (y < 21 ? 4 : y - 17) &&
            x <= Math.min(24, 46 - y) &&
            !"ABC.".includes(k) &&
            (braided || !"gG".includes(k)),
      0,
      2,
    );
    if (!braided) {
      stamp(6, 20, ["abbbc", "aabca", " abba", " abca", "  abba", "   aba"]);
      stamp(18, 20, ["bbbaa", "abcaa", "abbba", "bcbao", "abbbo", "aaao"]);
    }
  }
  if (race === 2 && !blink && mark !== 4) row(10, 12, "wEoo");
  if (head === 1)
    stamp(6, 7, [
      "ggGGg            gG",
      "    gGGGwwGGGGggg",
      "        GEG",
      "         G",
    ]);
  if (head === 2) stamp(0, 0, hood);
  if (head === 3) {
    stamp(4, 6, [
      "ommn",
      "omnpo",
      "omnpmo",
      "omnnmo",
      "omnnmo",
      "omnnmo",
      "omnnmo",
      "omnnmo",
      "omnno",
      "onno",
      "omo",
      "oo",
    ]);
    stamp(23, 6, ["npo", "npo", "npo", "mpo", " mpo", " mno", " mo", " o"]);
    stamp(
      0,
      0,
      dwarf.rows
        .slice(0, 9)
        .map((r) =>
          r
            .replaceAll(".", " ")
            .replaceAll("A", "m")
            .replaceAll("B", "n")
            .replaceAll("C", "p")
            .replace(/[abc]/g, "m"),
        ),
    );
  }
  if (head === 4) stamp(0, 0, wizardHat);
}
