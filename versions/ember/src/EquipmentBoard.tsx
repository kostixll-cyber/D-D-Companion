import { useState, useEffect, useLayoutEffect, useRef } from "react";
import {
  Backpack,
  Check,
  Shield,
  Shirt,
  Swords,
  UserRound,
  ArrowUpRight,
} from "lucide-react";
import {
  base,
  starter,
  wearable,
  heroAttacks,
  proficiency,
  type Bag,
  type Item,
} from "./equipment";
import {
  signed,
  mod,
  races,
  defaultPhysique,
  type Character,
  type Profile,
} from "./rules";
import { trackDrag } from "./PlaceDrag";
import {
  defaults,
  readStyle,
  lookCode,
  embedStyle,
  type Look,
} from "./portraitStyle";
import { renderAvatar } from "./mannequin";
import { liveHero } from "./liveHero";
import { Icon } from "./ItemArt";
import { GearComparison } from "./GearComparison";
import { FantasyButton } from "./GearPreview";
import { descriptionFor } from "./forge";
import { rarity, rarities } from "./rarity";
import { api } from "./api";
import type { Listing, Room } from "./rooms";
import "./equipmentBoard.css";
import { heroState, type HeroState } from "./heroState";
export { heroState };

export function CharacterTabs({
  equipment,
  change,
}: {
  equipment: boolean;
  change: (show: boolean) => void;
}) {
  return (
    <div className="heroTabs" role="group" aria-label="Раздел персонажа">
      <button
        type="button"
        aria-pressed={!equipment}
        onClick={() => change(false)}
      >
        <UserRound />
        Персонаж
      </button>
      <button
        type="button"
        aria-pressed={equipment}
        onClick={() => change(true)}
      >
        <Shirt />
        Экипировка
      </button>
    </div>
  );
}

export function EquippedHero({
  hero,
  worn,
  state,
}: {
  hero: Character;
  worn: Item[];
  state?: HeroState;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [style, setStyle] = useState<Look | null>(null);
  const [fallback, note] = useState("");
  const hideKey = "hideHeadgear:" + hero.id;
  const [hide, toggle] = useState(() => {
    try {
      return localStorage.getItem(hideKey) === "1";
    } catch {
      return false;
    }
  });
  const [now, tick] = useState(Date.now);
  const until = state?.until ?? 0;
  useEffect(() => {
    const left = until - Date.now();
    if (left <= 0) return;
    const t = setTimeout(() => tick(Date.now()), left + 10);
    return () => clearTimeout(t);
  }, [until]);
  const protectedNow = until > Math.max(now, Date.now());
  useEffect(() => {
    if (!hero.photo) return;
    const c = new AbortController();
    fetch("/api/portrait/" + hero.photo, {
      signal: c.signal,
      cache: "no-store",
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const look = readStyle(new Uint8Array(await r.arrayBuffer()), hero);
        if (c.signal.aborted) return;
        setStyle(look);
        if (!look) note("Для фото показана базовая фигура героя.");
      })
      .catch(() => {
        if (!c.signal.aborted)
          note("Не удалось загрузить образ. Показана базовая фигура.");
      });
    return () => c.abort();
  }, [hero.photo, hero.id]);
  const body = defaults(hero);
  const look = style
    ? { ...style, sex: body.sex, build: body.build, fantasy: body.fantasy }
    : body;
  // A socket update recreates arrays even when the visible gear is identical.
  const outfit = JSON.stringify(
    worn.map((i) => [
      i.id,
      i.kind,
      i.shield,
      i.dex,
      i.twoHanded,
      rarity(i),
      i.forge,
      i.name,
    ]),
  );
  useLayoutEffect(() => {
    return liveHero(
      ref.current!,
      hide ? { ...look, head: 0 } : look,
      worn,
      state,
      protectedNow,
      true,
    );
  }, [lookCode(look), hide, outfit, JSON.stringify(state), protectedNow]);
  return (
    <div
      className="gearFigure wornHero"
      data-dead={state?.dead}
      data-hidden={state?.hidden}
      data-poison={state?.poisoned}
    >
      <canvas
        width={336}
        height={336}
        ref={ref}
        role="img"
        aria-label={[
          races[hero.race].name,
          hero.physique?.sex === "female"
            ? "Женский персонаж"
            : "Мужской персонаж",
          hero.physique?.fantasy ? "с усиленными пропорциями" : "",
          worn.map((i) => i.name).join(", ") || "Без снаряжения",
        ]
          .filter(Boolean)
          .join(" · ")}
      />
      {state?.labels && <small>{state.labels}</small>}
      {protectedNow && <small>Противоядие</small>}
      {look.head !== 0 && (
        <button
          type="button"
          className="hideHead"
          aria-pressed={hide}
          title="Только внешний вид на этом устройстве"
          onClick={() => {
            toggle(!hide);
            try {
              localStorage.setItem(hideKey, hide ? "0" : "1");
            } catch {
              /* only this session */
            }
          }}
        >
          {hide ? "Показать" : "Скрыть"}{" "}
          {look.head === 3 ? "шлем" : "головной убор"}
        </button>
      )}
      {fallback && <small>{fallback}</small>}
    </div>
  );
}

type BoardProps = {
  updateProfile?: (profile: Profile) => void;
  state?: HeroState;
  hero: Character;
  bag: Bag;
  catalog: Item[];
  select?: (id: string) => void;
  openBag?: () => void;
  equip?: (item: Item, worn: boolean) => void;
  busy?: boolean;
};
function FantasySwitch({
  hero,
  update,
  disabled,
}: {
  hero: Character;
  update: (profile: Profile) => void;
  disabled?: boolean;
}) {
  const [saving, wait] = useState(false);
  const [error, fail] = useState("");
  const current = hero.physique ?? defaultPhysique;
  async function toggle() {
    if (saving || disabled) return;
    wait(true);
    fail("");
    try {
      const physique = { ...current, fantasy: !current.fantasy };
      // Only a studio JPEG contains a reversible look. Leave uploaded photos intact.
      let photo: string | undefined;
      if (hero.photo) {
        const r = await fetch("/api/portrait/" + hero.photo, {
          cache: "no-store",
        });
        if (!r.ok)
          throw Error("Не удалось загрузить портрет. Попробуйте ещё раз.");
        const saved = readStyle(new Uint8Array(await r.arrayBuffer()), hero);
        if (saved) {
          const look = { ...saved, frame: 0, fantasy: Number(physique.fantasy) };
          photo = embedStyle(
            renderAvatar(look).toDataURL("image/jpeg", 0.93).split(",")[1],
            look,
          );
        }
      }
      update(
        await api<Profile>("character", {
          id: hero.id,
          physique,
          ...(photo ? { op: "photo", photo } : { op: "physique" }),
        }),
      );
    } catch (e) {
      fail(
        e instanceof TypeError
          ? "Нет связи. Повторите сохранение."
          : (e as Error).message,
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="gearFantasy">
      <FantasyButton
        active={current.fantasy}
        disabled={saving || disabled}
        toggle={toggle}
      />
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export function gearDrag(
  item: Item | undefined,
  worn: boolean,
  wear: BoardProps["equip"],
) {
  if (!wear || !item || !wearable(item)) return {};
  const slot = item.kind === "weapon" ? 0 : item.shield ? 2 : 1;
  return {
    "data-gear-drag": true,
    onDragStart: (e: React.DragEvent) => e.preventDefault(),
    onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
      const board =
        e.currentTarget.closest(".inventory") ??
        e.currentTarget.closest(".equipmentBoard");
      if (!board) return;
      if (
        e.pointerType === "touch" &&
        e.currentTarget.matches(".loot") &&
        !(e.target as Element).closest(".itemIcon")
      )
        return;
      trackDrag(
        e,
        worn
          ? ".gearPos3, .lootGrid, .bagHeading, .gearBackpack"
          : ".wornHero, .gearPos" + slot,
        (dest) => {
          if (board.contains(dest)) wear(item, worn);
        },
      );
    },
  };
}
export function EquipmentBoard({
  updateProfile,
  state,
  hero,
  bag,
  catalog,
  select,
  openBag,
  equip,
  busy,
}: BoardProps) {
  const [picked, pick] = useState("");
  const grid = useRef<HTMLDivElement>(null);
  const items = catalog.filter((i) => bag.items[i.id] > 0);
  const worn = items.filter((i) => bag.equipped.includes(i.id));
  const weapon = worn.find((i) => i.kind === "weapon");
  const armor = worn.find((i) => i.kind === "armor" && !i.shield);
  const shield = worn.find((i) => i.shield);
  const attack = heroAttacks(hero, bag, catalog)[0];
  const dex = mod(hero.values[1]);
  const applied =
    armor?.dex === "none"
      ? 0
      : armor?.dex === "limited"
        ? Math.min(2, dex)
        : dex;
  const slots = [
    {
      label: "Оружие",
      item: weapon,
      glyph: Swords,
      empty: "Без оружия",
      effect:
        "к20" +
        signed(attack.bonus) +
        " · " +
        attack.formula +
        " урона" +
        (weapon?.twoHanded ? " · Двуручное" : ""),
    },
    {
      label: "Доспех",
      item: armor,
      glyph: Shirt,
      empty: bag.mageArmor ? "Доспехи мага" : "Без брони",
      effect:
        (armor?.ac ?? (bag.mageArmor ? 13 : 10)) +
        " КД · " +
        (armor?.dex === "none"
          ? "Без Ловкости"
          : "Ловкость " + signed(applied)),
    },
    {
      label: "Щит",
      item: shield,
      glyph: Shield,
      empty: weapon?.twoHanded ? "Руки заняты" : "Свободная рука",
      effect: shield ? "+" + shield.ac + " КД" : "",
    },
  ];
  const current =
    items.find((i) => i.id === picked) ?? weapon ?? armor ?? shield ?? items[0];
  const equipped = current && worn.includes(current);
  const detail = slots.find((s) => s.item === current);
  const canEquip = current && wearable(current);
  const drop =
    equip && !busy
      ? (item: Item, worn: boolean) => {
          pick(item.id);
          equip(item, worn);
        }
      : undefined;
  const choose = select ?? pick;
  return (
    <div className="loadout equipmentBoard">
      <div className="gearTitle">
        <span>
          <Shield />
          КД {hero.ac}
        </span>
        <span>
          <Swords />
          к20{signed(attack.bonus)} · {attack.formula}
        </span>
      </div>
      <div className="dollStage">
        <div className="dollAura" aria-hidden="true" />
        <EquippedHero
          key={hero.id + hero.photo}
          hero={hero}
          worn={worn}
          state={state}
        />
        {slots.map(({ label, item, glyph: Glyph, empty, effect }, index) => (
          <button
            key={label}
            type="button"
            className={"gearSlot gearPos" + index}
            {...gearDrag(item, true, drop)}
            data-rarity={item && rarity(item)}
            disabled={!item}
            title={(item?.name ?? empty) + " " + effect}
            aria-pressed={!!item && !select && current === item}
            onClick={() => item && choose(item.id)}
          >
            <small>{label}</small>
            {item ? (
              <Icon item={item} />
            ) : (
              <span className="itemIcon">
                <Glyph />
              </span>
            )}
            <b>{item?.name ?? empty}</b>
            <span className="slotEffect">{effect}</span>
          </button>
        ))}
        <button
          type="button"
          className="gearSlot gearPos3"
          aria-label="Перейти к вещам"
          onClick={openBag ?? (() => grid.current?.focus())}
        >
          <small>Рюкзак</small>
          <Icon item={{ id: "explorer", kind: "supply" }} />
          <b>Все вещи · {items.length}</b>
        </button>
      </div>
      {updateProfile && (
        <FantasySwitch
          key={hero.id}
          hero={hero}
          update={updateProfile}
          disabled={busy}
        />
      )}
      {equip && (
        <p className="gearHint">
          Перетащите вещь на героя, чтобы надеть, или из ячейки в рюкзак, чтобы
          снять. Можно и нажать на вещь.
        </p>
      )}
      {!select && (
        <>
          <div className="bagHeading">
            <Backpack />
            Все вещи <span>{items.length}</span>
          </div>
          <div
            className="lootGrid"
            ref={grid}
            tabIndex={-1}
            role="group"
            aria-label="Вещи героя"
          >
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                data-loot={item.id}
                {...gearDrag(
                  item,
                  false,
                  worn.includes(item) ? undefined : drop,
                )}
                data-rarity={rarity(item)}
                title={item.name + " · " + rarities[rarity(item)]}
                aria-label={
                  item.name +
                  " ×" +
                  bag.items[item.id] +
                  (worn.includes(item) ? " · Экипировано" : "")
                }
                aria-pressed={item === current}
                onClick={() => pick(item.id)}
              >
                <Icon item={item} />
                {worn.includes(item) && <Check className="lootWorn" />}
                {bag.items[item.id] > 1 && <b>×{bag.items[item.id]}</b>}
              </button>
            ))}
          </div>
          {current ? (
            <div
              className="lootInfo"
              aria-live="polite"
              data-rarity={rarity(current)}
            >
              <div>
                <Icon item={current} inspect />
                <span>
                  <b>{current.name}</b> ×{bag.items[current.id]}
                  {current.forge && <small>{descriptionFor(current)}</small>}
                  <small>
                    <span className="rarityName">
                      {rarities[rarity(current)]}
                    </span>{" "}
                    · {equipped ? "Экипировано" : "В рюкзаке"}
                    {equipped && detail ? " · " + detail.effect : ""}
                  </small>
                </span>
              </div>
              <p>{current.description}</p>
              {canEquip && (
                <small>{proficiency(hero, bag, current).info}</small>
              )}
              {canEquip && (
                <GearComparison
                  hero={hero}
                  bag={bag}
                  catalog={catalog}
                  item={current}
                />
              )}
              {equip && canEquip && (
                <button
                  type="button"
                  className="primary"
                  disabled={busy}
                  onClick={() => equip(current, equipped)}
                >
                  {equipped ? "Снять" : "Экипировать"}
                </button>
              )}
            </div>
          ) : (
            <p>Рюкзак пуст.</p>
          )}
        </>
      )}
    </div>
  );
}

export function characterCampaigns(hero: Character, rooms?: Listing[]) {
  return rooms?.filter(
    (r) =>
      r.characterId === hero.id &&
      (r.status === "active" || r.status === "inactive"),
  );
}

export function preferredCampaign(campaigns?: Listing[]) {
  return campaigns?.find((r) => r.status === "active") ?? campaigns?.[0];
}

// Each room owns a separate bag. Reading a sheet must never join a session.
export function CatalogEquipment({
  hero,
  rooms,
  uid,
  update,
}: {
  hero: Character;
  rooms?: Listing[];
  uid: string;
  update: (profile: Profile) => void;
}) {
  const campaigns = characterCampaigns(hero, rooms);
  const [selected, choose] = useState("");
  const campaign =
    selected === "personal"
      ? undefined
      : (campaigns?.find((r) => r.id === selected) ??
        preferredCampaign(campaigns));
  if (!rooms) return <p role="status">Загружаем снаряжение…</p>;
  return (
    <>
      <div className="bagSource">
        {campaigns?.length ? (
          <label>
            Снаряжение
            <select
              value={campaign?.id ?? "personal"}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="personal">Вне комнаты</option>
              {campaigns.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <b>Вне комнаты</b>
        )}
        {campaign ? (
          <a href={"#room=" + campaign.id}>
            В комнату <ArrowUpRight />
          </a>
        ) : (
          <span>
            С этим снаряжением герой начнёт новую кампанию. У каждой комнаты
            свой рюкзак.
          </span>
        )}
      </div>
      {campaign ? (
        <RoomEquipment
          key={campaign.id}
          update={update}
          campaign={campaign}
          hero={hero}
          uid={uid}
        />
      ) : (
        <PersonalEquipment hero={hero} update={update} />
      )}
    </>
  );
}

function PersonalEquipment({
  hero,
  update,
}: {
  hero: Character;
  update: (profile: Profile) => void;
}) {
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  async function wear(item: Item, worn: boolean) {
    if (busy) return;
    wait(true);
    fail("");
    try {
      update(
        await api<Profile>("character", {
          id: hero.id,
          op: worn ? "unequip" : "equip",
          item: item.id,
        }),
      );
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <EquipmentBoard
        updateProfile={update}
        hero={hero}
        bag={starter(hero)}
        catalog={base}
        equip={wear}
        busy={busy}
      />
    </>
  );
}

function RoomEquipment({
  update,
  campaign,
  hero,
  uid,
}: {
  update: (profile: Profile) => void;
  campaign: Listing;
  hero: Character;
  uid: string;
}) {
  const [room, setRoom] = useState<Room>();
  const [error, fail] = useState("");
  const [actionError, report] = useState("");
  const [busy, wait] = useState(false);
  const seq = useRef(0);
  useEffect(() => {
    if (busy) return;
    const request = ++seq.current;
    api<Room>("rooms", { roomId: campaign.id, action: "read" })
      .then((data) => {
        if (request === seq.current) {
          setRoom(data);
          fail("");
        }
      })
      .catch(() => {
        if (request === seq.current) {
          setRoom(undefined);
          fail("Снаряжение комнаты недоступно.");
        }
      });
    return () => {
      seq.current++;
    };
  }, [campaign, busy]);
  const owner = room?.members.find(
    (m) => m.userId === uid && m.character.id === hero.id,
  );
  async function wear(item: Item, worn: boolean) {
    if (busy) return;
    seq.current++;
    wait(true);
    report("");
    try {
      const data = await api<Room>("rooms", {
        roomId: campaign.id,
        action: "economy",
        actorId: hero.id,
        op: worn ? "unequip" : "equip",
        item: item.id,
        id: crypto.randomUUID(),
      });
      setRoom(data);
    } catch (e) {
      report((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {actionError && <p role="alert">{actionError}</p>}
      {owner ? (
        <EquipmentBoard
          updateProfile={update}
          hero={{
            ...owner.character,
            photo: hero.photo,
            physique: hero.physique,
          }}
          bag={owner.bag}
          state={heroState(owner, room!)}
          catalog={room!.catalog}
          busy={busy}
          equip={wear}
        />
      ) : (
        !error && (
          <p role="status">
            {room
              ? "Герой больше не участвует в этой комнате."
              : "Загружаем вещи…"}
          </p>
        )
      )}
      {owner && !owner.active && (
        <p className="bagSource">
          Снаряжение этой комнаты можно менять без входа в игру.
        </p>
      )}
    </>
  );
}
