import { useState, useRef, useLayoutEffect } from "react";
import { animateArtifacts } from "./itemMagic";
import { drawIcon } from "./forgeArt";
import { paintItem } from "./itemSprites";
import { base } from "./equipment";
import {
  FlaskConical,
  Shirt,
  Swords,
  Shield,
  Package,
  Gem,
  Axe,
  Crown,
  KeyRound,
  Scroll,
  Flame,
  Feather,
  Shell,
  Skull,
  BookOpen,
  WandSparkles,
} from "lucide-react";
import type { Item } from "./equipment";
const symbols = {
  weapon: Swords,
  armor: Shield,
  potion: FlaskConical,
  supply: Package,
  gem: Gem,
  axe: Axe,
  crown: Crown,
  key: KeyRound,
  scroll: Scroll,
  fire: Flame,
  feather: Feather,
  shell: Shell,
  skull: Skull,
  book: BookOpen,
  wand: WandSparkles,
};
type Art = Partial<Omit<Item, "kind">> & {
  kind: Item["kind"] | "monster";
};
const builtIn = new Set(base.map((i) => i.id));
const examples = {
  weapon: "longsword",
  armor: "plate",
  supply: "explorer",
  potion: "healing",
};
function ItemSprite({
  id,
  item,
  size,
}: {
  id: string;
  item: Art;
  size: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    if (item.kind === "weapon" || item.kind === "armor") {
      const view: Item = {
        ...item,
        kind: item.kind,
        name: item.name || "",
        id: item.id || id,
        description: "",
      };
      drawIcon(ctx, view, size);
      ctx.restore();
      if (size >= 192)
        return animateArtifacts(
          ctx.canvas,
          [{ item: view, x: 32, y: 30 }],
          64,
          64,
          1.3,
        );
      return;
    } else {
      ctx.scale(size / 24, size / 24);
      paintItem(ctx, id, true);
    }
    ctx.restore();
  }, [
    id,
    size,
    item.kind,
    item.name,
    item.shield,
    item.rarity,
    item.dex,
    item.twoHanded,
    JSON.stringify(item.forge),
  ]);
  return (
    <canvas
      aria-hidden="true"
      ref={canvas}
      width={size}
      height={size}
      data-sprite={item.forge?.model ?? id}
    />
  );
}
export function Icon({
  item,
  inspect = false,
}: {
  item: Art;
  inspect?: boolean;
}) {
  const Symbol =
    symbols[item.icon as keyof typeof symbols] ??
    (item.kind === "monster"
      ? Skull
      : item.kind === "armor" && !item.shield
        ? Shirt
        : symbols[item.kind]);
  return (
    <span className={"itemIcon " + item.kind + (inspect ? " inspectItem" : "")}>
      {item.icon?.startsWith("data:image/") ? (
        <img src={item.icon} alt="" />
      ) : !item.icon && item.kind !== "monster" ? (
        <ItemSprite
          item={item}
          size={inspect ? 192 : 48}
          id={
            item.id && builtIn.has(item.id)
              ? item.id
              : item.shield
                ? "shield"
                : examples[item.kind]
          }
        />
      ) : (
        <Symbol />
      )}
    </span>
  );
}
export function ArtPicker({
  item,
  change,
}: {
  item: Art;
  change: (patch: Partial<Item>) => void;
}) {
  const [error, fail] = useState("");
  return (
    <details className="art">
      <summary>
        <Icon item={item} /> Иконка{" "}
        {item.kind === "monster" ? "монстра" : "предмета"}
      </summary>
      <div className="filters">
        {Object.entries(symbols).map(([id, S], i) => (
          <button
            type="button"
            aria-label={"Иконка " + (i + 1)}
            aria-pressed={id === (item.icon || item.kind)}
            key={id}
            onClick={() => change({ icon: id })}
          >
            <S />
          </button>
        ))}
      </div>
      <label>
        Загрузить PNG, JPEG или WebP
        <input
          type="file"
          accept="image/png,image/webp,image/jpeg"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            fail("");
            try {
              if (
                !["image/png", "image/jpeg", "image/webp"].includes(
                  file.type,
                ) ||
                file.size > 5242880
              )
                throw Error();
              const img = new Image(),
                url = URL.createObjectURL(file);
              try {
                img.src = url;
                await img.decode();
              } finally {
                URL.revokeObjectURL(url);
              }
              const canvas = document.createElement("canvas");
              canvas.width = canvas.height = 96;
              const ratio = 96 / Math.max(img.width, img.height);
              canvas
                .getContext("2d")!
                .drawImage(
                  img,
                  (96 - img.width * ratio) / 2,
                  (96 - img.height * ratio) / 2,
                  img.width * ratio,
                  img.height * ratio,
                );
              change({ icon: canvas.toDataURL("image/webp", 0.85) });
            } catch {
              fail("Выберите изображение до 5 МБ");
            }
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
