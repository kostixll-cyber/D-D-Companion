import { type Look } from "./portraitStyle";
import type { Item } from "./equipment";
import { emberPortrait } from "./emberPortrait";

export { pixelTools, drawNeckline } from "./pixelTools";

// One native pixel per cell, shared with the race badges.
let portraitLayer: HTMLCanvasElement | undefined;
export function paint(
  ctx: CanvasRenderingContext2D,
  look: Look,
  layer: "portrait" | "head" | "landscape" = "portrait",
  blink = false,
  equipment?: Item[],
) {
  const source = (portraitLayer ??= document.createElement("canvas"));
  if (source.width !== 28) source.width = source.height = 28;
  const art = source.getContext("2d")!;
  art.clearRect(0, 0, 28, 28);
  art.save();
  emberPortrait(art, look, layer, blink, equipment);
  art.restore();
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, 0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

export function renderPortrait(look: Look, size = 320, equipment?: Item[]) {
  const out = document.createElement("canvas");
  out.width = out.height = size;
  paint(out.getContext("2d")!, look, "portrait", false, equipment);
  return out;
}
