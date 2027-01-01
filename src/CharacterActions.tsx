import { useRef, useState } from "react";
import { Camera, Trash2, Palette } from "lucide-react";
import type { Item } from "./equipment";
import { PortraitStudio } from "./studioEntry";
import type { Character } from "./rules";
import { fullName } from "./rooms";
import { Portrait } from "./Sheet";
import { api } from "./api";
import type { Profile } from "./rules";
import "./characterActions.css";

async function crop(file: File) {
  if (
    file.size > 20 * 1024 * 1024 ||
    !/^image\/(png|jpeg|webp|heic|heif)$/i.test(file.type)
  )
    throw Error();
  const img = new Image(),
    src = URL.createObjectURL(file);
  try {
    img.src = src;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 320;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#221d32";
    ctx.fillRect(0, 0, 320, 320);
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    ctx.drawImage(
      img,
      (img.naturalWidth - side) / 2,
      (img.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      320,
      320,
    );
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(src);
  }
}
export function AvatarButton({
  hero,
  update,
  disabled,
  campaignId,
  worn,
}: {
  hero: Character;
  update: (p: Profile) => void;
  disabled?: boolean;
  campaignId?: string;
  worn?: Item[];
}) {
  const [editing, edit] = useState(false);
  return (
    <>
      <button
        type="button"
        className="pixelOpen"
        disabled={disabled}
        onClick={() => edit(true)}
      >
        <Palette />
        Внешний вид персонажа
      </button>
      {editing && (
        <PortraitStudio
          key={hero.id}
          hero={hero}
          campaignId={campaignId}
          worn={worn}
          update={update}
          close={() => edit(false)}
        />
      )}
    </>
  );
}
export function CharacterActions({
  hero,
  update,
  campaignId,
}: {
  hero: Character;
  update: (p: Profile) => void;
  campaignId?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, set] = useState<string>(),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  async function save(remove = false) {
    if (
      remove &&
      !window.confirm(
        "Удалить персонажа «" +
          fullName(hero) +
          "»? Он исчезнет из всех комнат. Предметы, полученные в каждой партии, перейдут одному из её игроков. Стартовый комплект и деньги будут удалены навсегда.",
      )
    )
      return;
    wait(true);
    fail("");
    try {
      const profile = await api("character", {
        id: hero.id,
        ...(remove
          ? { op: "delete", confirm: true }
          : { op: "photo", photo: preview?.split(",")[1] ?? null }),
      });
      update(profile);
      set(undefined);
      if (remove) location.hash = "home";
    } catch (e) {
      fail(
        e instanceof TypeError ? "Нет связи с сервером" : (e as Error).message,
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="heroSettings">
      <div className="portraitActions">
        {preview ? (
          <img className="avatar" alt="Предпросмотр фото" src={preview} />
        ) : (
          <Portrait race={hero.race} photo={hero.photo} />
        )}
        <input
          ref={input}
          type="file"
          aria-label="Фото персонажа"
          hidden
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            e.target.value = "";
            fail("");
            wait(true);
            try {
              set(await crop(file));
            } catch {
              fail(
                "Не удалось открыть фото. Выберите JPEG, PNG или WebP до 20 МБ.",
              );
            } finally {
              wait(false);
            }
          }}
        />
        <div>
          {!preview && (
            <AvatarButton
              hero={hero}
              campaignId={campaignId}
              disabled={busy}
              update={(p) => {
                fail("");
                update(p);
              }}
            />
          )}
          <button disabled={busy} onClick={() => input.current?.click()}>
            <Camera />
            Изменить фото
          </button>
          {preview ? (
            <>
              <button
                disabled={busy}
                className="primary"
                onClick={() => save()}
              >
                Сохранить фото
              </button>
              <button disabled={busy} onClick={() => set(undefined)}>
                Отмена
              </button>
            </>
          ) : (
            hero.photo && (
              <button disabled={busy} onClick={() => save()}>
                Вернуть стандартное фото
              </button>
            )
          )}
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <button className="deleteHero" disabled={busy} onClick={() => save(true)}>
        <Trash2 />
        Удалить персонажа
      </button>
    </div>
  );
}
