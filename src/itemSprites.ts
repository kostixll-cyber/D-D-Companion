// One dark keyline around each silhouette keeps small sprites readable on
// inventory slots, light backgrounds, and the equipment preview.
const colors: Record<string, string> = {
  k: "140e23",
  d: "33223b",
  b: "663439",
  w: "a95332",
  o: "d67c3e",
  h: "ffc074",
  g: "9b562a",
  y: "eda63d",
  l: "ffdf79",
  f: "fff9db",
  W: "ffffff",
  s: "34365a",
  t: "576184",
  a: "8e9dc0",
  i: "cadff1",
  e: "ecffff",
  m: "15515c",
  j: "198b8e",
  c: "43e9c5",
  C: "bbfff7",
  v: "472a7f",
  p: "7951c4",
  q: "b78aff",
  Q: "eed8ff",
  r: "772043",
  R: "d33252",
  x: "ff6473",
  X: "ffc5b4",
  u: "203e80",
  n: "347dd5",
  z: "6cc9ff",
  Z: "cbfaff",
  H: "4f6c39",
  G: "81b748",
  L: "e3ff70",
};
const armor = [
  "padded",
  "leather",
  "studded",
  "hide",
  "chainshirt",
  "scale",
  "breastplate",
  "halfplate",
  "ring",
  "chain",
  "splint",
  "plate",
];
const bags = ["explorer", "delver", "priest", "scholar", "burglar"];
const potions = [
  "healing",
  "greater",
  "superior",
  "supreme",
  "antitoxin",
  "arcane",
  "oil",
  "water",
];

function raster(id: string) {
  const cells = Array<string>(24 * 24).fill("");
  function dot(x: number, y: number, color: string) {
    if (x >= 0 && x < 24 && y >= 0 && y < 24 && colors[color])
      cells[x + 24 * y] = color;
  }
  function rect(
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
  ) {
    for (let i = 0; i < height; i++)
      for (let j = 0; j < width; j++) dot(x + j, y + i, color);
  }
  function stamp(x: number, y: number, ...lines: string[]) {
    lines.forEach((line, j) => {
      for (let i = 0; i < line.length; i++) dot(x + i, y + j, line[i]);
    });
  }
  function line(x: number, y: number, x1: number, y1: number, color: string) {
    const n = Math.max(Math.abs(x1 - x), Math.abs(y1 - y), 1);
    for (let i = 0; i <= n; i++)
      dot(
        Math.round(x + ((x1 - x) * i) / n),
        Math.round(y + ((y1 - y) * i) / n),
        color,
      );
  }
  function oval(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    ring = false,
  ) {
    for (let i = -w; i <= w; i++)
      for (let j = -h; j <= h; j++) {
        if (
          (i * i) / (w * w) + (j * j) / (h * h) <= 1.07 &&
          (!ring || (i * i) / (w - 1) ** 2 + (j * j) / (h - 1) ** 2 >= 1)
        )
          dot(x + i, y + j, color);
      }
  }
  function star(x: number, y: number) {
    stamp(x - 1, y - 1, ".l.", "lWl", ".l.");
  }
  // Sample a blade or shaft in its own diagonal coordinate system. Both
  // parities of the pixel grid are sampled to avoid gaps along the bevel.
  function diagonal(
    start: number,
    end: number,
    strip: string | ((v: number) => string),
    offset = 0,
  ) {
    for (let v = start; v <= end; v++) {
      const row = typeof strip === "string" ? strip : strip(v);
      const edge = 23 + offset - Math.floor(row.length / 2);
      for (let i = 0; i < row.length; i++) {
        const x = (edge + i + v) / 2;
        if (Number.isInteger(x)) dot(x, x - v, row[i]);
      }
    }
  }
  function grip(from: number, to: number) {
    diagonal(from, to, (v) =>
      v === from || v === to ? "glllyyg" : v % 4 === 0 ? "hoffg" : "obwbd",
    );
  }
  function weapon() {
    switch (id) {
      case "longsword":
      case "greatsword":
      case "shortsword":
      case "rapier":
      case "dagger":
      case "scimitar": {
        const thin = id === "rapier",
          heavy = id === "greatsword",
          curved = id === "scimitar";
        const lo = id === "dagger" ? -14 : id === "shortsword" ? -16 : -18;
        const guard = lo + (heavy ? 13 : 9),
          tip = id === "dagger" ? 10 : id === "shortsword" ? 16 : 19;
        grip(lo, guard);
        diagonal(lo - 1, lo + 2, "ylfly");
        diagonal(guard, tip, (v) => {
          const n = tip - v;
          if (n < 2) return "eWi";
          if (thin) return "eit";
          if (n < 4) return "eWiia";
          if (curved) return n < 12 ? "....eeWiiaznt" : "eiiaats";
          return heavy
            ? "eWiiaztsaat"
            : id === "longsword"
              ? "eWiiaatss"
              : "eiiaats";
        });
        const reach = heavy ? 9 : id === "dagger" ? 5 : 7;
        diagonal(guard - 1, guard + 1, (v) =>
          (v === guard + 1 ? "l" : "g").repeat(2 * reach + 1),
        );
        diagonal(guard + 1, guard + 3, "lyy", reach - 1);
        diagonal(guard + 1, guard + 3, "fll", -reach + 1);
        diagonal(guard - 2, guard + 2, "ylfly");
        diagonal(
          guard - 1,
          guard + 1,
          heavy
            ? "xRr"
            : id === "dagger"
              ? "qvp"
              : id === "shortsword"
                ? "znu"
                : "Ccm",
        );
        if (thin) {
          stamp(3, 10, ".ll", "lf.", "y..", "gy.", "..l");
          stamp(5, 17, "......l", ".....yl", "....ly.", "..yyl..", "lyg....");
          diagonal(guard + 2, guard + 4, "lflyy");
        }
        break;
      }
      case "axe":
      case "greataxe":
      case "battleaxe":
      case "halberd": {
        const small = id === "axe",
          double = id === "greataxe",
          pole = id === "halberd";
        const end = small ? 9 : 7;
        diagonal(small ? -15 : -19, end + 4, "howbb");
        grip(small ? -15 : -18, -9);
        if (pole) diagonal(end, 19, (v) => (v > 15 ? "eia" : "eiats"));
        diagonal(end - 3, end + 2, "aaaitts", 4);
        if (double) diagonal(end - 3, end + 2, "iiaatts", -4);
        const rows = small
          ? [
              "......i",
              ".....eai",
              "....iaat",
              "...itaats",
              "...ttaits",
              "..staia.",
              ".saaie..",
              "ieee....",
            ]
          : [
              ".......e",
              "......ei",
              "......iai",
              "......iata",
              ".....istat",
              ".....tsiat",
              "....assats",
              "...eiatss",
              "..eiiats",
              "eeiiatt",
              ".eii",
            ];
        rows.forEach((row, y) => {
          for (let x = 0; x < row.length; x++) {
            const u = x + 12,
              v = y + 7;
            dot(u, v, row[x]);
            if (double) dot(23 - v, 23 - u, row[x]);
          }
        });
        if (!double) diagonal(end - 2, end + 2, small ? "ait" : "iitss", -4);
        diagonal(end - 3, end + 3, "fllyggb");
        diagonal(end - 1, end + 1, "saa");
        break;
      }
      case "club":
      case "greatclub":
      case "mace":
      case "morningstar": {
        const wood = id.endsWith("club"),
          spiky = id === "morningstar";
        diagonal(-16, 10, "howbd");
        grip(-16, -9);
        diagonal(0, 14, (v) =>
          v < 3
            ? "llygb"
            : v < 12
              ? wood
                ? id === "club"
                  ? "hhowwbb"
                  : "hhoowbwowbb"
                : "eiatittsats"
              : "iiaat",
        );
        if (wood) diagonal(6, 8, "laattss");
        else {
          diagonal(0, 3, "yllyyyg");
          diagonal(12, 14, "lllyggg");
          if (spiky) {
            for (const [x, y] of [
              [12, 4],
              [17, 1],
              [21, 5],
              [21, 11],
              [17, 13],
              [10, 8],
            ])
              line(15, 8, x, y, "e");
            oval(16, 7, 4, 4, "t");
            oval(15, 6, 3, 3, "a");
            stamp(13, 4, ".ei..", "ie.at", "..tt.", ".t..s");
          } else diagonal(5, 9, "aaiitflggtaa");
        }
        break;
      }
      case "hammer":
      case "warhammer":
      case "maul":
      case "pick": {
        const big = id === "maul",
          small = id === "hammer",
          pick = id === "pick";
        diagonal(small ? -14 : -18, 11, "howbb");
        grip(small ? -14 : -18, -8);
        if (pick) {
          diagonal(7, 11, "eiaataats");
          for (const d of [-1, 1])
            for (let u = 4; u <= 13; u++) {
              const v = 10 - Math.round((u - 4) ** 2 / 11);
              diagonal(v - (u > 10 ? 1 : 3), v, "i", d * u);
              diagonal(v - 1, v - 1, "t", d * u);
            }
        } else {
          const r = big ? 6 : small ? 3 : 4;
          diagonal(8 - r, 8 + r, (v) =>
            Math.abs(v - 8) === r
              ? "aaaaaaaaaaaaaaaaa"
              : big
                ? "iiaattststtaattss"
                : small
                  ? "aaiiattatss"
                  : "iittsssssiittts",
          );
          for (const side of [-1, 1]) {
            diagonal(
              8 - r,
              8 + r,
              big ? "iaatt" : "eia",
              side * (small ? 6 : big ? 9 : 8),
            );
            diagonal(9 - r, 7 + r, "y", side * (small ? 4 : big ? 6 : 5));
          }
          diagonal(7 - r, 9 + r, "lyygb");
          diagonal(7, 9, "ezn");
        }
        break;
      }
      case "staff":
      case "pike":
      case "trident":
      case "spear":
      case "dart":
      case "javelin":
      case "glaive":
      case "lance": {
        const staff = id === "staff",
          dart = id === "dart";
        diagonal(dart ? -12 : -19, 17, staff ? "hoowb" : "owb");
        grip(dart ? -12 : -17, dart ? -6 : -12);
        if (staff) {
          diagonal(-6, 0, (v) => (v % 3 === 0 ? "lyggb" : "mjjms"));
          diagonal(9, 11, "hlygg");
          diagonal(12, 15, "bhowwbb");
          diagonal(16, 18, "lflyy");
          diagonal(19, 20, "Ccm");
          stamp(15, 2, "...ll.", "..lCcl", ".yCcjl", "..yjlg", "..ghy.");
          star(15, 3);
        } else if (id === "trident") {
          diagonal(6, 9, "lyyyyyyyyyg");
          for (const u of [-5, 0, 5]) {
            diagonal(7, 14, "lyy", u);
            diagonal(14, 15, "eit", u);
            diagonal(16, u === 0 ? 19 : 17, "i", u);
          }
        } else {
          const neck =
            id === "glaive"
              ? 1
              : id === "lance"
                ? -7
                : id === "javelin"
                  ? 11
                  : 7;
          diagonal(neck - 2, neck, "lyyyg");
          diagonal(neck + 1, 19, (v) =>
            v > 16
              ? "eia"
              : id === "glaive"
                ? "eWiiaatss"
                : id === "lance" && v < 4
                  ? "ieaaatsss"
                  : v > 12 || id === "pike"
                    ? "eiats"
                    : "eiiatts",
          );
          if (id === "spear" || id === "glaive")
            stamp(13, 11, "Rxr", "RxRr", ".rRr", "..rRr", "....r");
        }
        break;
      }
      case "shortbow":
      case "longbow":
      case "handcrossbow":
      case "lightcrossbow":
      case "heavycrossbow": {
        const cross = id.includes("cross"),
          big = id === "longbow" || id === "heavycrossbow",
          small = id === "handcrossbow";
        const left = small ? 9 : big ? 3 : 6,
          right = 23 - left;
        if (cross) {
          line(left, 4, 12, 11, "a");
          line(12, 11, 19, right, "a");
        } else line(left, 4, 19, right, "i");
        diagonal(
          cross ? -17 : -12,
          18,
          cross ? (big ? "bhwowbd" : "howbd") : "h",
        );
        diagonal(15, 17, "eiaat");
        diagonal(18, 19, "iea");
        if (!cross) diagonal(-12, -7, (v) => (v % 3 === 0 ? "xRRRr" : "RrRrr"));
        else {
          grip(-16, -8);
          diagonal(-6, 8, "laats");
          diagonal(-5, -2, "fyyyg");
        }
        const center = cross ? 16 : 15;
        for (let n = left; n <= center; n++) {
          const t = (n - left) / (center - left);
          const ht =
            4 +
            Math.round((23 - center - 4) * t ** 3) -
            Math.round((cross ? 1 : 2) * Math.sin(t * Math.PI));
          const rim = big ? (cross ? "haat" : "lyw") : "how";
          for (let d = 0; d < rim.length; d++) {
            dot(n, ht + d, rim[d]);
            dot(23 - ht - d, 23 - n, rim[d]);
          }
        }
        diagonal(
          cross ? 5 : 3,
          cross ? 10 : 7,
          cross ? "glliatylg" : "gybbbyg",
        );
        stamp(left - 1, 3, "fl", "yg");
        stamp(18, right - 1, "fy", "lg");
        break;
      }
      case "sickle":
        grip(-16, -5);
        stamp(
          6,
          3,
          "..ieeeeee",
          "..aeiiiieii",
          "....taaaiiee",
          "........taiei",
          ".........taie",
          "..........tae",
          "..........tae",
          ".........taie",
          "........taai",
          "......taiie",
          "...ttaaiie",
          "..lyiiie",
          "..hgy",
        );
        break;
      case "flail":
        diagonal(-16, 10, "howbd");
        grip(-16, -8);
        for (const [x, y] of [
          [16, 7],
          [14, 5],
          [11, 4],
          [8, 5],
          [6, 7],
        ])
          stamp(x - 1, y - 1, ".ii", "a.t", "tt.");
        oval(6, 11, 4, 4, "s");
        oval(5, 10, 3, 3, "a");
        star(4, 9);
        stamp(2, 10, "e..iet", "..s..t..e", ".it.it");
        break;
      case "sling":
      case "whip": {
        const whip = id === "whip";
        for (let i = 0; i < 3; i++) {
          oval(12, 10, 8 - i, 7 - i, ["h", "o", "b"][i], true);
          line(18 - i, 14, 10 - i, 20, "o");
        }
        if (whip) {
          oval(12, 10, 4, 3, "h", true);
          line(9, 13, 16, 19, "w");
          grip(-18, -5);
        } else {
          stamp(4, 8, "iiaa..", "aiaat.", "taatt.", "stts..");
          rect(8, 18, 4, 3, "y");
        }
        break;
      }
      default:
        return false;
    }
    return true;
  }
  function breastplate() {
    const type = armor.indexOf(id);
    const [shadow, mid, light, flash] = [
      "bwoh",
      "bwoy",
      "dbwo",
      "bwho",
      "stai",
      "mjcC",
      "taie",
      "unai",
      "stai",
      "stai",
      "daie",
      "taie",
    ][type];
    const plate = [6, 7, 10, 11].includes(type);
    const collar = id === "hide",
      mail = ["chainshirt", "chain", "ring"].includes(id);
    const cap = id === "chain" || id === "scale" || plate;
    const skirt = type === 4 || type === 9 || type === 0;
    const edge = plate ? "y" : id === "scale" ? "l" : collar ? "h" : light;
    for (let y = 3; y <= 21; y++) {
      const shoulder = y <= 10;
      const width =
        y === 3
          ? 6
          : y <= 5
            ? 8
            : shoulder
              ? cap
                ? 10
                : 9
              : y < 14
                ? 6
                : y < 18
                  ? 5
                  : skirt
                    ? 7
                    : 6;
      for (let x = 12 - width; x <= 11 + width; x++) {
        const n = x < 12 ? 11 - x : x - 12;
        if (y <= 7 && n < 8 - y) continue;
        if (y > 19 && !skirt && (n < 2 || n > 4 || y === 21)) continue;
        let c = n === width - 1 ? shadow : n > 3 ? mid : x < 12 ? light : mid;
        if (mail || id === "scale") {
          const dx = (x + (y % 4 < 2 ? 2 : 0)) % 4;
          c =
            y % 2 === 0
              ? dx === 1 || dx === 2
                ? mid
                : shadow
              : dx === 0
                ? shadow
                : dx === 1
                  ? flash
                  : light;
          if (id === "ring")
            c = dx === 1 || dx === 2 ? (y % 2 ? "a" : "b") : y % 2 ? "d" : "o";
        } else if (type === 0) {
          if ((x + y) % 5 === 0 || (x - y) % 5 === 0) c = shadow;
        } else if (id === "splint") {
          c = [shadow, flash, mid][x % 3];
        } else if (plate) {
          const seam = 12 - Math.floor(n / 2);
          c =
            n === 0
              ? x === 11
                ? flash
                : mid
              : y === seam
                ? shadow
                : y === seam + 1
                  ? light
                  : n >= 4
                    ? mid
                    : light;
          if (n === 2 && x < 12 && y < seam) c = flash;
          if (y > seam + 1) c = x >= 12 ? shadow : mid;
        } else {
          if (n === 0) c = shadow;
          if (y > 13) c = n % 3 === 0 ? shadow : mid;
          if (type === 2 && x % 3 === 1 && y % 3 === 0) c = "i";
        }
        if (shoulder && n > 5) {
          if (!cap && y > 8) continue;
          c = y === 10 ? shadow : y === 9 ? edge : x < 12 ? light : mid;
          if (y === 6) c = flash;
          if (n === 6 && y > 5) c = shadow;
          if (id === "plate" && y === 8) c = "s";
        }
        if (y + n === 8) c = collar ? "f" : edge;
        if (y === 3) c = flash;
        if (y === 21) c = shadow;
        dot(x, y, c);
      }
    }
    stamp(9, 3, "dddddd", "dssssd", ".dddd.", "..dd..");
    if (type < 4) {
      line(5, 5, 14, 14, "d");
      line(6, 5, 15, 14, "b");
      line(7, 5, 16, 14, "o");
      stamp(8, 8, ".ll.", "lyhl", ".ly.");
    }
    if (cap) {
      for (const x of [4, 18]) stamp(x, 6, "fl", "yg");
    }
    if (collar)
      stamp(
        4,
        3,
        ".fffh.....hfff.",
        "hfhhhff..ffhhhhf",
        "h.hhhhhhfhhohh.h",
        "..hohhoohoohh..",
        "....hh.hho.h",
      );
    if (id === "plate" || id === "halfplate")
      stamp(9, 7, "llffll", ".llyy.", "..jy..", "..cc..", "..my..");
    rect(6, 15, 12, 3, "d");
    rect(6, 15, 11, 1, "w");
    stamp(9, 15, "flyly", "ldddg", "gyyyg");
    if (type === 1 || type === 2 || type === 3)
      stamp(14, 15, "ohww", "wywb", "bbbd");
    if (id === "chain" || id === "scale" || id === "ring")
      stamp(8, 3, "y......l", ".yl..ly.", "..ylly..", "...yy...");
    if (id === "scale") stamp(10, 16, ".cc.", "gllg", ".yy.", ".gg.");
  }
  function shield() {
    for (let y = 2; y <= 21; y++) {
      const w =
        y < 5
          ? 2 + (y - 2) * 3
          : y < 13
            ? 9
            : [8, 8, 7, 7, 6, 5, 4, 3, 1][y - 13];
      for (let x = 12 - w; x < 12 + w; x++) {
        const n = x < 12 ? 11 - x : x - 12;
        const side = x < 12;
        const c =
          n === w - 1 || y === 2 || (y === 5 && n > 5)
            ? side
              ? "l"
              : "g"
            : n >= w - 2 || y < 5 || (y === 6 && n > 3)
              ? side
                ? "y"
                : "o"
              : side
                ? "n"
                : "u";
        dot(x, y, c);
      }
    }
    line(11, 4, 11, 18, "z");
    line(12, 4, 12, 18, "s");
    stamp(
      6,
      6,
      ".....ll.....",
      "....lffg....",
      "...llyyyg...",
      "..llfccyyg..",
      "fflfcCCcyygg",
      ".lllcCjcggg.",
      "...yycjgg...",
      "....lyg.....",
      ".....y......",
      ".....y......",
    );
    for (const [x, y] of [
      [4, 6],
      [19, 6],
      [4, 12],
      [19, 12],
      [11, 20],
    ])
      dot(x, y, "f");
  }
  function bottle() {
    const n = potions.indexOf(id);
    const [deep, body, bright, glint] = [
      "rRxX",
      "rRxX",
      "rRxX",
      "rRxX",
      "mHGL",
      "vpqQ",
      "bwyl",
      "bwoh",
    ][n];
    const w = [6, 7, 8, 9, 6, 7, 6, 8][n];
    const neck = n === 4 || n === 6 ? 2 : 3;
    const water = n === 7;
    for (let y = 4; y <= 21; y++) {
      const width =
        y < 8
          ? neck
          : n === 4
            ? Math.min(8, Math.floor((y - 3) / 2))
            : n === 5
              ? (14 - Math.abs(14 - y)) >> 1
              : y < 12
                ? Math.min(w, neck + 1 + (y - 8) * 2)
                : y < 18
                  ? w
                  : w - [1, 1, 2, 4][y - 18];
      for (let x = 12 - width; x < 12 + width; x++) {
        const dx = x < 12 ? x + width - 12 : 11 + width - x;
        let c =
          y < 10
            ? "t"
            : y === 10
              ? glint
              : y > 18 || x > 15
                ? deep
                : x <= 9
                  ? bright
                  : body;
        if (y < 10 && x < 12) c = "a";
        if (y === 12 && x < 10) c = glint;
        if (water) c = x < 8 ? "o" : x < 13 ? "w" : "b";
        if (dx === 0 || y === 21) c = water ? "d" : x < 12 ? "i" : "a";
        if (dx === 1 && y >= 10) c = x < 12 ? glint : deep;
        if (dx === 2 && x < 11 && y > 10 && y < 15) c = "W";
        dot(x, y, c);
      }
    }
    stamp(9, 2, "hhowwb", "bwowwb", ".bbbd.");
    stamp(8, 5, "fiiiiiat", "asaaaatt");
    if (n === 4) stamp(10, 13, "..G.", ".lL.", "lll.", "flL.", "HLH.");
    else if (n === 5)
      stamp(
        9,
        11,
        "..ee..",
        "..zz..",
        ".izzn.",
        "ieeezn",
        ".zzz..",
        "..zn..",
        "..n...",
      );
    else if (n < 4) {
      stamp(9, 12, "..ff..", "..ff..", "ffffff", "ffffff", "..ff..", "..ff..");
      if (n > 0) stamp(8, 6, "fllyyygg", ".gggggb.");
      if (n >= 2) star(4, 6);
      if (n === 3) {
        star(18, 3);
        stamp(6, 18, "y..........g", ".lyyyyyyyyg.", "....gggg....");
      }
    } else if (n === 6)
      stamp(10, 11, "..y.", "..l.", ".yhy", "yyly", "yfly", ".yy.");
    else {
      line(8, 6, 3, 12, "l");
      line(3, 12, 8, 20, "y");
      line(8, 20, 16, 20, "y");
      stamp(10, 11, "..Z.", "..z.", ".izz", "iizzn", "izznu", "unnu");
    }
  }
  function pack() {
    const n = bags.indexOf(id);
    const [dark, mid, light, shine] =
      ["bwoh", "stai", "gwyl", "vpqQ", "smjc"][n] ?? "bwoh";
    rect(4, 6, 16, 14, dark);
    rect(5, 6, 13, 13, mid);
    rect(2, 12, 20, 7, dark);
    rect(2, 12, 3, 5, light);
    rect(19, 12, 3, 5, mid);
    rect(3, 4, 18, 6, mid);
    rect(4, 4, 16, 2, shine);
    rect(4, 6, 15, 3, light);
    rect(4, 9, 16, 2, dark);
    for (const x of [6, 15]) {
      rect(x, 4, 3, 16, "b");
      rect(x, 4, 1, 15, "h");
      stamp(x, 10, "fly", "ydg", "yyg");
    }
    if (n === 0) {
      stamp(
        2,
        2,
        ".iiCCCCCCCCCCCCCCii.",
        "iamjccccccccccccjcim",
        "ijjcjjjjjjjjjjjjcijm",
        "ijcjjjjjjjjjjjjjjmjm",
        ".jmmmmmmmmmmmmmmmjm.",
      );
      rect(6, 2, 2, 5, "w");
      rect(15, 2, 2, 5, "w");
    } else {
      rect(8, 2, 8, 1, shine);
      rect(7, 3, 2, 2, light);
      rect(15, 3, 2, 2, mid);
    }
    rect(8, 13, 8, 7, dark);
    rect(8, 13, 7, 5, light);
    rect(8, 14, 7, 1, shine);
    stamp(11, 15, "ly", "gg");
    if (n === 1) {
      line(3, 9, 9, 3, "y");
      stamp(6, 2, ".iiaaa", "tt.tts", "....ss");
      stamp(2, 13, "ywy", "yfy", "yhg", "ggg");
    }
    if (n === 2)
      stamp(9, 7, "..ff..", ".lyyl.", "flyylf", ".lyyl.", "..ll..", "..gg..");
    if (n === 3) {
      line(16, 12, 21, 3, "h");
      stamp(17, 2, "...ff", "..fff", ".ffhi", "iffi.", "ifi..", "ii...");
    }
    if (n === 4)
      stamp(
        9,
        6,
        ".aaii.",
        "at..at",
        "t....a",
        "lyyyyg",
        "yyddyg",
        "lyddyg",
        "yyddyg",
        "gggggg",
      );
  }
  function supply() {
    switch (id) {
      case "arrow":
      case "bolt": {
        const bolt = id === "bolt";
        for (const offset of [6, -6, 0]) {
          const end = offset === 0 ? 19 : 13;
          const tail = bolt ? end - 23 : -end;
          diagonal(tail, end, bolt ? "iab" : "how", offset);
          diagonal(end - (bolt ? 7 : 5), end - 3, "eaits", offset);
          diagonal(end - 2, end - 1, "eit", offset);
          diagonal(end, end, "i", offset);
          diagonal(
            tail,
            tail + 6,
            (v) =>
              bolt
                ? v % 3 === 0
                  ? "zincu"
                  : "znnuu"
                : v % 3 === 0
                  ? "fxwRr"
                  : "xRwrb",
            offset,
          );
          diagonal(tail - 1, tail + 3, "b", offset);
        }
        break;
      }
      case "torch":
        diagonal(-18, 10, "howbb");
        diagonal(0, 7, (v) => (v % 3 === 0 ? "aaiiatt" : "hoyogbw"));
        stamp(
          9,
          1,
          ".......x",
          "......xR",
          "....x.xR",
          "....xxRr..x",
          "...xRRoRr.xR",
          "..xRhooRRxRR",
          "..RohyoRRRoR",
          ".xRohlyyRooR",
          ".xohlllyyooR",
          ".RohlfflyyoR",
          "..oylffllor",
          "...oylloor",
          ".....oo.",
        );
        stamp(7, 4, "y..", ".x.");
        break;
      case "rations":
        oval(10, 12, 8, 6, "b");
        oval(10, 11, 8, 5, "o");
        oval(10, 10, 7, 4, "h");
        for (let x = 6; x < 16; x += 4) {
          line(x, 7, x - 2, 11, "w");
          line(x + 1, 7, x - 1, 11, "l");
        }
        stamp(
          10,
          10,
          ".......f...",
          "......fff..",
          ".....iffffi",
          "...brXfiif.",
          "..rxRXXi...",
          "..RXxRxr...",
          ".rRxxRRr...",
          ".rRRRRr....",
          ".rRrbr.....",
          "..bb.......",
        );
        break;
      case "rope":
        for (let i = 3; i >= 0; i--) {
          oval(10 + i, 10 + i, 7, 6, "w", true);
          oval(10 + i, 9 + i, 7, 6, "y", true);
        }
        for (let x = 4; x <= 17; x += 3) line(x, 7, x - 1, 9, "b");
        stamp(
          8,
          12,
          "bhobh",
          "bhobh",
          "bhobh",
          "bhobh",
          "bhobh",
          "bhobh",
          "..hooww",
          "....hooww",
          "....ww.ow",
        );
        break;
      case "kit":
        rect(8, 4, 8, 3, "g");
        rect(10, 5, 4, 2, "d");
        rect(3, 8, 18, 12, "r");
        rect(4, 7, 16, 12, "R");
        rect(4, 7, 16, 2, "x");
        rect(3, 12, 18, 1, "b");
        rect(8, 12, 8, 3, "e");
        rect(10, 10, 4, 7, "e");
        for (const x of [4, 18])
          stamp(
            x,
            8,
            "ly",
            "gg",
            ".b",
            "ly",
            "gg",
            ".b",
            ".b",
            ".b",
            "ly",
            "gg",
          );
        break;
      case "symbol":
        for (const d of [-1, 1]) {
          for (let i = 0; i < 9; i++)
            dot(12 + d * (8 - i), 3 + i, i % 2 === 0 ? "l" : "g");
        }
        for (let i = 0; i < 8; i++) {
          const r = (i * Math.PI) / 4;
          line(
            12,
            13,
            Math.round(12 + 8 * Math.cos(r)),
            Math.round(13 + 8 * Math.sin(r)),
            "y",
          );
        }
        oval(12, 13, 6, 6, "g");
        oval(12, 13, 5, 5, "l");
        oval(12, 13, 4, 4, "o");
        stamp(
          9,
          9,
          "...f...",
          "..lll..",
          ".flCll.",
          "llCccjl",
          "flcjmlg",
          ".ljmll.",
          "..llg..",
          "...y...",
        );
        star(5, 12);
        star(16, 6);
        break;
      case "tools":
        oval(9, 15, 6, 6, "g", true);
        oval(9, 14, 6, 6, "y", true);
        for (const [x, y] of [
          [5, 4],
          [12, 2],
          [20, 6],
        ]) {
          line(9, 15, x, y, "t");
          line(10, 15, x + 1, y, "i");
          stamp(x - 1, y, "iii", "a..", "a..");
        }
        stamp(6, 12, ".yyyy.", "llyyyg", "ywddyg", "ylddyg", ".yyyg.");
        diagonal(-3, 10, "g", 9);
        diagonal(9, 13, "lyyyg", 9);
        diagonal(10, 12, "d", 9);
        break;
      case "book":
        rect(4, 3, 16, 18, "v");
        rect(4, 17, 15, 3, "h");
        rect(5, 17, 13, 2, "f");
        rect(4, 3, 16, 14, "p");
        rect(4, 4, 3, 13, "v");
        rect(7, 4, 12, 12, "q");
        rect(8, 5, 10, 10, "v");
        for (const y of [5, 13]) stamp(4, y, "fly", "ygg");
        stamp(
          9,
          5,
          "....l....",
          "...lfl...",
          "..ylZly..",
          ".ylZzzly.",
          "flZzznnlg",
          ".ylznuly.",
          "..yluly..",
          "...lyg...",
          "....g....",
        );
        stamp(7, 17, "xRR", "xRR", "xRR", "xRR", "x.r");
        for (const y of [3, 15]) stamp(17, y, "fly", "yyg");
        break;
      case "focus":
        for (let y = 2; y <= 18; y++) {
          const w = Math.min(
            6,
            Math.round((y - 1) * 0.9),
            Math.floor((20 - y) * 0.7),
          );
          for (let x = 12 - w; x < 12 + w; x++) {
            dot(
              x,
              y,
              x < 13 - w
                ? "Z"
                : x > 10 + w
                  ? "v"
                  : x < 10
                    ? "z"
                    : x < 12
                      ? "Q"
                      : x < 15
                        ? "q"
                        : "p",
            );
          }
        }
        stamp(
          5,
          12,
          "l............y",
          "ly..........yg",
          ".ly........yg.",
          "..ly......yg..",
          "...lyy..yyg...",
          "....lllyyg....",
          ".....lyyg.....",
          ".....gggg.....",
          "...llyyyggg...",
        );
        star(7, 5);
        star(19, 8);
        star(11, 10);
        break;
      default:
        pack();
    }
  }
  if (armor.includes(id)) breastplate();
  else if (id === "shield") shield();
  else if (potions.includes(id)) bottle();
  else if (!weapon()) supply();
  return cells.map((c, index) => {
    if (c) return c;
    const x = index % 24;
    return cells[index - 24] ||
      cells[index + 24] ||
      (x > 0 && cells[index - 1]) ||
      (x < 23 && cells[index + 1])
      ? "k"
      : "";
  });
}

export function paintItem(
  ctx: CanvasRenderingContext2D,
  id: string,
  detail = false,
): void {
  const cells = raster(id);
  ctx.save();
  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 24;) {
      const color = cells[y * 24 + x];
      let end = x + 1;
      while (end < 24 && cells[y * 24 + end] === color) end++;
      if (color) {
        ctx.fillStyle = "#" + colors[color];
        ctx.fillRect(x, y, end - x, 1);
        // Half-cell bevels keep glass, gilding and bindings legible at 48 px.
        if (detail && color !== "k") {
          for (let j = x; j < end; j++) {
            const offset = y * 24 + j;
            if (cells[offset - 24] !== color) {
              ctx.fillStyle = "#fff6d54d";
              ctx.fillRect(j, y, 0.5, 0.5);
            }
            if (cells[offset + 24] !== color) {
              ctx.fillStyle = "#16082866";
              ctx.fillRect(j + 0.5, y + 0.5, 0.5, 0.5);
            }
          }
        }
      }
      x = end;
    }
  }
  ctx.restore();
}
