import type { Item } from "./equipment";
import { rarity } from "./rarity";
import { artifactFx } from "./artifactFx";

export type Mount = { x: number; y: number; item: Item };

// A single clock for visible, animated canvases. No work for background tabs,
// reduced motion, item grids or a closed editor.
const active = new Set<() => void>();
let clock: number | undefined;
export function watchMotion(
  canvas: HTMLCanvasElement,
  draw: (frame: number) => void,
  onPause: () => void,
) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false,
    stopped = false,
    frame = 0;
  const tick = () => draw(++frame);
  function sync() {
    if (!stopped && visible && !document.hidden && !reduced.matches) {
      active.add(tick);
      clock ??= window.setInterval(() => {
        for (const render of active) render();
      }, 125);
    } else {
      if (active.delete(tick) && !stopped) {
        frame = 0;
        onPause();
      }
      if (!active.size) {
        window.clearInterval(clock);
        clock = undefined;
      }
    }
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(canvas);
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", sync);
  return () => {
    stopped = true;
    observer.disconnect();
    document.removeEventListener("visibilitychange", sync);
    reduced.removeEventListener("change", sync);
    sync();
  };
}

export function animateArtifacts(
  canvas: HTMLCanvasElement,
  mounts: Mount[],
  width: number,
  height: number,
  scale = 1,
) {
  const artifacts = mounts
    .filter((m) => rarity(m.item) === "artifact")
    .map(({ item, x, y }) => ({
      x,
      y,
      draw: artifactFx(item, scale, width, height),
    }));
  if (!artifacts.length) return;
  const ctx = canvas.getContext("2d")!;
  const still = document.createElement("canvas");
  still.width = canvas.width;
  still.height = canvas.height;
  still.getContext("2d")!.drawImage(canvas, 0, 0);
  const reset = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(still, 0, 0);
  };
  return watchMotion(
    canvas,
    (t) => {
      reset();
      for (const { draw, x, y } of artifacts) draw(ctx, x, y, t);
    },
    reset,
  );
}
