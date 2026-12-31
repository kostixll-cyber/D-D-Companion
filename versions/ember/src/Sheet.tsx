import { Features } from "./Progress";
import { SkillSheet } from "./Training";
import { Castle, Heart, Shield } from "lucide-react";
import { type Choices, stats, mod, signed, sheet } from "./rules";
import { RaceIcon } from "./RaceIcon";
import { useEffect, useState } from "react";
import { readStyle } from "./portraitStyle";
import { renderPortrait } from "./pixelPortrait";

// Old JPEGs may contain the full figure. Repaint from their style without
// changing the stored photo, including when viewing another player's token.
function SavedPortrait({
  race,
  photo,
}: {
  race: Choices["race"];
  photo: string;
}) {
  const src = "/api/portrait/" + photo;
  const [image, setImage] = useState<{ url: string; pixel: boolean }>();
  useEffect(() => {
    const request = new AbortController();
    let url: string | undefined;
    async function load() {
      const response = await fetch(src, {
        signal: request.signal,
        cache: "no-store",
      });
      if (!response.ok) return;
      const blob = await response.blob();
      const look = readStyle(
        new Uint8Array(await blob.slice(0, 64).arrayBuffer()),
      );
      if (request.signal.aborted) return;
      url = look ? renderPortrait(look).toDataURL() : URL.createObjectURL(blob);
      setImage({ url, pixel: !!look });
    }
    void load().catch(() => {
      /* Keep the race badge on network errors. */
    });
    return () => {
      request.abort();
      if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
    };
  }, [src]);
  return image ? (
    <img
      className="avatar"
      alt="Фото персонажа"
      src={src}
      srcSet={image.url + " 1x"}
      style={{ imageRendering: image.pixel ? "pixelated" : "auto" }}
    />
  ) : (
    <RaceIcon race={race} className="avatar" />
  );
}

export function Portrait({
  race,
  photo,
}: {
  race: Choices["race"];
  photo?: string;
}) {
  if (photo) return <SavedPortrait key={photo} race={race} photo={photo} />;
  return <RaceIcon race={race} className="avatar" />;
}
export function DemoLink() {
  if (import.meta.env.VITE_DISABLE_DEMO === "1") return null;
  return (
    <a href="#demo">
      <Castle />
      Демокампания
    </a>
  );
}
export function Summary({ hero }: { hero: ReturnType<typeof sheet> }) {
  return (
    <>
      <div className="summary">
        <Heart /> {hero.hp} ОЗ <Shield /> КД {hero.ac}
      </div>
      <div className="numbers">
        {stats.map((s, i) => (
          <div key={s}>
            {s.slice(0, 3).toUpperCase()} <b>{hero.values[i]}</b>{" "}
            {signed(mod(hero.values[i]))}
          </div>
        ))}
      </div>
      {"id" in hero && <Features h={hero as import("./rules").Character} />}{" "}
      <SkillSheet hero={hero} />
      <h3>Основные атаки</h3>
      {hero.attacks.map((a) => (
        <p key={a}>{a}</p>
      ))}
      {hero.items.includes("Щит") &&
        hero.items.some((i) => /лук|арбалет/.test(i)) && (
          <p>Для стрельбы снимите щит (−2 КД).</p>
        )}
    </>
  );
}
