import type { Forge } from "./forge";

export interface Smith {
  f: Forge;
  grade: number;
  p: (c: string, ...points: number[]) => void;
  line: (c: string, stroke: number, ...points: number[]) => void;
  rect: (c: string, x: number, y: number, w: number, h: number) => void;
  oval: (
    c: string,
    x: number,
    y: number,
    w: number,
    h?: number,
    n?: number,
  ) => void;
  gem: (
    x: number,
    y: number,
    w: number,
    h?: number,
    c?: string[],
    n?: number,
  ) => void;
  band: (y: number, w: number, h?: number, c?: string[]) => void;
  handle: (
    top?: number,
    end?: number,
    w?: number,
    bottom?: number,
    shaft?: string[],
  ) => void;
  mark: (x: number, y: number, r: number) => void;
  tint: (c: string, mix: string, ratio: number) => string;
  m: string[];
  t: string[];
  a: string[];
  jewel: string[];
  ink: string;
  wood: string[];
  hide: string[];
  sides: number[];
  runeSite: (i: number, u: number) => [number, number, number];
}

// Burnished iron, pewter, tempered steel, black silver, moonsteel and blood iron.
export const fittings = [
  "201b26 38343d 625d60 918981 cfc4b7",
  "201d2c 3c3942 77757a b6afa6 e7e7e1",
  "171929 30304c 64698c a5b3cd e1f4ff",
  "141529 302537 68566a b99a96 f3d9ce",
  "131828 282c3d 515c70 a9babc f9fff1",
  "130f1f 342234 633446 c36565 ffa688",
].map((s) => s.split(" ").map((c) => "#" + c));
