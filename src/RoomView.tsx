import { available, inviteUrl } from "./connection";
import { xp } from "./progression";
import {
  EquipmentBoard,
  heroState,
  CatalogEquipment,
  CharacterTabs,
  characterCampaigns,
  preferredCampaign,
} from "./EquipmentBoard";
import { Progress } from "./Progress";
import { locationKey } from "./rooms";
import { Places } from "./Places";
import { LegacyTraining } from "./Training";
import { AvatarButton, CharacterActions } from "./CharacterActions";
import { BattleClock, useOutcomes } from "./OutcomeEffect";
import { Rest } from "./Rest";
import { LootToast } from "./LootToast";
import { Sessions } from "./Sessions";
import { Backpack } from "lucide-react";
import { DiceFields, sums } from "./DiceFields";
import { dice } from "./dice";
import { Checks, History } from "./ChecksPanel";
import { deferred } from "./deferred";
const Packs = deferred(() => import("./Packs").then((m) => m.Packs));
import type { Pack } from "./equipment";
import { Inventory, Exchanges } from "./Inventory";
import { useState, useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { QRCodeSVG } from "qrcode.react";
import {
  Crown,
  Lock,
  Globe,
  Copy,
  QrCode,
  Heart,
  Swords,
  HeartPulse,
  ScrollText,
  Users,
  ChevronRight,
  Shield,
  DoorOpen,
  Plus,
  UserRound,
  ArrowLeft,
  Check,
  X,
} from "lucide-react";
import { fullName, uuid, type Room, type Listing } from "./rooms";
import { type Profile, type Character, classes, races } from "./rules";
import { RaceIcon } from "./RaceIcon";
import { api } from "./api";
import { Effect } from "./Effect";
import { Portrait, Summary } from "./Sheet";
import "./rooms.css";
const TablePlay = deferred(() =>
  import("./TablePlay").then((m) => m.TablePlay),
);
const Adventure = deferred(() =>
  import("./Adventure").then((m) => m.Adventure),
);
const DeskTools = deferred(() =>
  import("./DeskTools").then((m) => m.DeskTools),
);

const captions = {
  master: "Мастер",
  active: "В игре",
  inactive: "Неактивен",
  pending: "Ожидает решения",
  guest: "Открыта",
  revoked: "Доступ отозван",
  rejected: "Заявка отклонена",
};
const link = (id: string) =>
  inviteUrl("#room=" + id);
const describe = (h: Character) =>
  races[h.race].name + " · " + classes[h.classId].name + " · Ур.\u00a0" + h.level;
function Hero({ h, onClick }: { h: Character; onClick: () => void }) {
  return (
    <button className="card" onClick={onClick}>
      <Portrait race={h.race} photo={h.photo} />
      <div>
        <b>{fullName(h)}</b>
        <p>
          {h.photo && <RaceIcon race={h.race} className="raceBadge" />}
          {describe(h)}
        </p>
      </div>
      <ChevronRight />
    </button>
  );
}
function Invite({ room }: { room: Room }) {
  const [copied, mark] = useState(""),
    [qr, toggle] = useState(false);
  const copy = async (s: string) => {
    try {
      await navigator.clipboard.writeText(s);
      mark(s);
    } catch {
      prompt("Скопируйте приглашение", s);
    }
  };
  return (
    <section>
      <h2>
        <QrCode />
        Приглашение
      </h2>
      <code>{room.id}</code>
      <div className="row">
        <button onClick={() => copy(room.id)}>
          {copied === room.id ? <Check /> : <Copy />}Код
        </button>
        <button onClick={() => copy(link(room.id))}>
          {copied === link(room.id) ? <Check /> : <Copy />}Ссылка
        </button>
        <button aria-expanded={qr} onClick={() => toggle(!qr)}>
          QR
        </button>
      </div>
      {qr && (
        <div className="qr">
          <QRCodeSVG size={192} marginSize={4} value={link(room.id)} />
          {["127.0.0.1", "localhost"].includes(location.hostname) && (
            <p>Локальная ссылка работает только на этом компьютере.</p>
          )}
        </div>
      )}
    </section>
  );
}
function Privacy({
  value,
  choose,
}: {
  value: boolean;
  choose: (v: boolean) => void;
}) {
  return (
    <>
      <div className="row access">
        {[true, false].map((v) => (
          <button
            type="button"
            key={String(v)}
            aria-pressed={value === v}
            onClick={() => choose(v)}
          >
            {v ? <Lock /> : <Globe />}
            {v ? "Приватная" : "Публичная"}
          </button>
        ))}
      </div>
      <p>
        {value
          ? "Вход по приглашению после подтверждения мастера."
          : "Видна в каталоге. Вход без согласования."}
      </p>
    </>
  );
}

export function Rooms({
  profile,
  updateProfile,
  newHero,
}: {
  profile: Profile;
  updateProfile: (profile: Profile) => void;
  newHero: () => void;
}) {
  const { characters, user } = profile;
  function updateAppearance(p: Profile) {
    updateProfile(p);
    void refresh();
  }
  const [initial] = useState(location.hash);
  const fromInvite = initial.startsWith("#room=");
  const equipment = initial.startsWith("#equipment=");
  const [equippedMember, viewEquipment] = useState("");
  const [selected, select] = useState(
    equipment
      ? initial.slice(11)
      : initial.startsWith("#catalog=")
        ? initial.slice(9)
        : "",
  );
  const [room, set] = useState<Room>(),
    [rooms, list] = useState<Listing[]>();
  const [privateRoom, privacy] = useState(true),
    [code, type] = useState("");
  const [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [online, connected] = useState(false);
  const [bagFor, openBag] = useState(""),
    [formula, formulaSet] = useState(""),
    [manual, toggle] = useState(false);
  const [page, show] = useState("overview"),
    [focus, inspect] = useState(""),
    [sign, mode] = useState(0),
    [switchId, swap] = useState("");
  const command = useRef(""),
    lock = useRef(false),
    mounted = useRef(true);
  const seq = useRef(0),
    current = useRef(fromInvite ? initial.slice(6) : "");
  const panel = useRef("");
  const tabsRef = useRef<HTMLDivElement>(null);
  const [lastRead, markRead] = useState("");
  const [npcTab, openNpcs] = useState(false);
  const chosen = characters.find((h) => h.id === selected);
  const gm = initial === "#master" || initial === "#rooms";
  const [packs, loadPacks] = useState<Pack[]>([]);
  useEffect(() => {
    if (gm || room?.role === "master")
      api<{ sets: Pack[] }>("sets")
        .then((data) => loadPacks(data.sets))
        .catch(report);
  }, [gm, room?.role, room?.packs?.length]);
  function clearNetworkError() {
    fail((previous) => (previous === "Нет связи с сервером" ? "" : previous));
  }
  function report(e: any) {
    if (!mounted.current) return;
    if (e.status === 401) {
      location.reload();
      return;
    }
    fail(
      e instanceof TypeError || !available()
        ? "Нет связи с сервером"
        : e.message,
    );
  }
  const outcomes = useOutcomes(user.id);
  function update(data: Room) {
    if (!mounted.current) return;
    outcomes.snapshot(data);
    current.current = data.id;
    set(data);
    history.replaceState(null, "", "#room=" + data.id);
  }
  const needsRefresh = useRef(false);
  const reading = useRef(false);
  async function refresh() {
    if (!available()) return;
    if (lock.current || reading.current) {
      needsRefresh.current = true;
      return;
    }
    reading.current = true;
    const n = ++seq.current;
    try {
      if (!current.current) {
        const data = await api<{ rooms: Listing[] }>("rooms");
        if (n === seq.current && mounted.current) {
          list(data.rooms);
          clearNetworkError();
        }
        return;
      }
      const result = await api<Room>("rooms", {
        roomId: current.current,
        action: "read",
        panel: panel.current,
      });
      if (n !== seq.current || !mounted.current) return;
      clearNetworkError();
      update(result);
    } catch (e) {
      if (n === seq.current && (e as any).status === 404 && current.current) {
        location.hash = "rooms";
        return;
      }
      if (n === seq.current) report(e);
    } finally {
      reading.current = false;
      // Collapse a burst of party notifications into one trailing snapshot.
      if (needsRefresh.current && !lock.current && mounted.current) {
        needsRefresh.current = false;
        void refresh();
      }
    }
  }
  async function send(
    action: string,
    params: Record<string, unknown> = {},
    after?: () => void,
  ) {
    if (lock.current) return;
    if (!available()) {
      fail("Нет связи с сервером");
      return;
    }
    lock.current = true;
    wait(true);
    fail("");
    seq.current++;
    try {
      const result = await api<Room>("rooms", {
        action,
        roomId: current.current,
        panel: panel.current,
        ...params,
      });
      if (!mounted.current) return;
      if (action === "deleteRoom") {
        needsRefresh.current = true;
        return;
      }
      if (action === "leave") {
        location.hash = "rooms";
        return;
      }
      update(result);
      outcomes.rolled(result, action, params);
      if (
        action === "read" &&
        result.status === "inactive" &&
        result.characterId === selected
      ) {
        update(await api<Room>("rooms", { action: "join", roomId: result.id }));
      }
      after?.();
      if (
        (panel.current === "journal" && !result.journal) ||
        (panel.current === "tools" && !result.desk?.messages)
      )
        needsRefresh.current = true;
    } catch (e) {
      report(e);
    } finally {
      lock.current = false;
      wait(false);
      if (needsRefresh.current && mounted.current) {
        needsRefresh.current = false;
        void refresh();
      }
    }
  }
  useEffect(() => {
    mounted.current = true;
    const socket = io("/rooms", { transports: ["websocket"], forceNew: true });
    const sync = () => {
      if (!available()) return;
      if (!socket.connected) socket.connect();
      void refresh();
    };
    socket
      .on("connect", () => {
        connected(true);
        sync();
      })
      .on("refresh", () => refresh())
      .on("catalog", () => {
        if (!current.current) void refresh();
      })
      .on("disconnect", () => connected(false))
      .on("connect_error", () => connected(false));
    const onVisibility = () => {
      if (!document.hidden) sync();
    };
    const offline = () => {
      seq.current++;
      socket.disconnect();
      connected(false);
    };
    window.addEventListener("offline", offline);
    window.addEventListener("online", sync);
    window.addEventListener("pageshow", onVisibility);
    document.addEventListener("visibilitychange", onVisibility);
    let retries = 0;
    const timer = setInterval(() => {
      if (
        !document.hidden &&
        (!current.current || !socket.connected || ++retries % 3 === 0)
      )
        sync();
    }, 10000);
    void refresh();
    return () => {
      mounted.current = false;
      seq.current++;
      clearInterval(timer);
      socket.disconnect();
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", sync);
      window.removeEventListener("pageshow", onVisibility);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  const returning = useRef(fromInvite);
  useEffect(() => {
    if (!room || !returning.current) return;
    returning.current = false;
    if (room.status === "inactive") void send("join");
  }, [room]);
  useEffect(() => {
    if (!room || room.status !== "active") return;
    const beat = () => {
      if (!available() || !mounted.current) return;
      api<{ active: boolean }>("rooms", {
        action: "heartbeat",
        roomId: room.id,
      })
        .then((result) => {
          if (!result.active && mounted.current) void refresh();
        })
        .catch(report);
    };
    beat();
    const t = setInterval(beat, 10000);
    return () => clearInterval(t);
  }, [room?.id, room?.status]);
  function open(id: string) {
    if (!uuid.test(id)) {
      fail("Введите UUID комнаты или ссылку на неё");
      return;
    }
    location.hash = "room=" + id;
  }
  const back = () => {
    location.hash = "rooms";
  };
  function cards(values: Listing[]) {
    return values.map((v) => (
      <div key={v.id}>
        <button className="card" onClick={() => open(v.id)}>
          {v.private ? <Lock /> : <Globe />}
          <div>
            <b>{v.name}</b>
            <p>
              {captions[v.status]}
              {v.private ? " · Приватная" : " · Публичная"}
            </p>
          </div>
          <ChevronRight />
        </button>
        {v.role === "master" && (
          <button
            className="danger"
            onClick={() => {
              if (
                window.confirm(
                  "Удалить комнату «" +
                    v.name +
                    "» навсегда? Сценарий, история и инвентари этой партии будут удалены. Персонажи и их кошельки сохранятся.",
                )
              )
                void send("deleteRoom", { roomId: v.id, confirm: v.name });
            }}
          >
            Удалить комнату
          </button>
        )}
      </div>
    ));
  }
  const master = room?.role === "master";
  const inside =
    room && (master || room.status === "active" || room.status === "inactive");
  const member = room?.members.find((m) => m.userId === focus);
  const focusedBag = master && member && bagFor === member.character.id;
  const mine = room?.members.find((m) => m.userId === user.id);
  const mailKey = "md:seen:" + user.id + ":" + room?.id;
  const latest = room?.desk?.latest;
  useEffect(() => {
    if (!latest) return;
    try {
      if (page === "tools" && room?.desk?.messages) {
        markRead(latest);
        localStorage.setItem(mailKey, latest);
      } else markRead(localStorage.getItem(mailKey) ?? "");
    } catch {
      /* Private mode may block browser storage. */
    }
  }, [latest, page, mailKey, room?.desk?.messages]);
  const other = characters.filter((h) => h.id !== mine?.character.id);
  function changeTab(p: string) {
    if (
      ["journal", "tools", "npcs", "table"].includes(p) &&
      window.innerWidth < 760
    )
      requestAnimationFrame(() =>
        tabsRef.current?.scrollIntoView({ block: "start" }),
      );
    openNpcs(p === "npcs");
    if (p === "npcs") p = "journal";
    panel.current = p === "journal" || p === "tools" ? p : "";
    if (panel.current) void refresh();
    show(p);
    openBag("");
    inspect("");
    mode(0);
    fail("");
  }
  const roster = room && (
    <section>
      <h2>
        <Users />
        Участники партии <small>{room.members.length}</small>
      </h2>
      {!room.members.length && (
        <p>В партии пока никого нет. Поделитесь приглашением с игроками.</p>
      )}
      {room.members.map((m) => (
        <button
          key={m.character.id}
          className="hero"
          onClick={() => {
            viewEquipment("");
            inspect(m.userId);
            mode(0);
          }}
        >
          <Effect hp={m.hp} />
          <span
            className={
              "partyFace" +
              (m.dead || !m.hp
                ? " fallen"
                : m.hp * 2 <= m.character.hp
                  ? " wounded"
                  : "") +
              (room.desk?.conditions?.[m.character.id]?.includes("Отравлен")
                ? " poisoned"
                : "")
            }
          >
            <Portrait race={m.character.race} photo={m.character.photo} />
          </span>
          <span className="name">
            {fullName(m.character)}
            <small>
              {classes[m.character.classId].name} ·{" "}
              <span className={m.active ? "on" : ""}>
                {m.dead ? "Погиб" : m.active ? "В игре" : "Неактивен"}
              </span>
              {room.desk?.conditions?.[m.character.id]?.map(
                (label) => " · " + label,
              )}
            </small>
          </span>
          <span
            className="health"
            style={{
              color: m.hp / m.character.hp < 0.5 ? "#f6b765" : "#59d6ac",
            }}
          >
            <span>
              <Heart fill="currentColor" />
              <span data-testid="room-hp">
                {m.hp} / {m.character.hp}
              </span>
            </span>
            <progress max={m.character.hp} value={m.hp} />
          </span>
          <span className="ac">
            <Shield />
            {m.character.ac}
          </span>
          <ChevronRight />
        </button>
      ))}
    </section>
  );
  const journal = room && (
    <section>
      <h2>
        <ScrollText />
        Лента действий
      </h2>
      {room.events.map((e) => (
        <div className="entry" key={e.id}>
          <span>{e.text}</span>
          <time title={new Date(e.at).toLocaleDateString("ru")}>
            {new Date(e.at).toLocaleTimeString("ru", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </time>
        </div>
      ))}
    </section>
  );
  const swapBox = room && mine && other.length > 0 && (
    <section>
      <h2>
        <UserRound />
        Смена героя
      </h2>
      {room.pendingCharacterId ? (
        <>
          <p>Мастер рассматривает заявку на смену героя.</p>
          <button onClick={() => send("cancel")}>Отменить заявку</button>
        </>
      ) : (
        <>
          <select
            aria-label="Новый герой"
            value={switchId}
            onChange={(e) => swap(e.target.value)}
          >
            <option value="">Выберите персонажа</option>
            {other.map((h) => (
              <option key={h.id} value={h.id}>
                {fullName(h)}
              </option>
            ))}
          </select>
          <button
            disabled={!switchId}
            onClick={() =>
              send("join", { characterId: switchId }, () => swap(""))
            }
          >
            Запросить смену у мастера
          </button>
        </>
      )}
    </section>
  );
  return (
    <div className="rooms">
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy}>
        {!room ? (
          fromInvite ? (
            <section>
              <button onClick={back}>
                <ArrowLeft />К персонажам
              </button>
              {!error && <p>Открываем приглашение…</p>}
            </section>
          ) : gm ? (
            <>
              <div className="banner">
                <strong>КАМПАНИИ</strong>
                <h1>Комнаты</h1>
              </div>
              <div className="room-grid">
                <div className="pile">
                  <section>
                    <h2>
                      <DoorOpen />
                      Мои комнаты
                    </h2>
                    {rooms && cards(rooms.filter((r) => r.role !== "public"))}
                    {rooms && !rooms.some((r) => r.role !== "public") && (
                      <p>Здесь появятся ваши кампании.</p>
                    )}
                  </section>
                  <section>
                    <h2>
                      <Globe />
                      Публичные комнаты
                    </h2>
                    {rooms && cards(rooms.filter((r) => r.role === "public"))}
                    {rooms && !rooms.some((r) => r.role === "public") && (
                      <p>Нет открытых кампаний.</p>
                    )}
                  </section>
                  <Packs
                    canForge={!!rooms?.some((r) => r.role === "master")}
                    packs={packs}
                    update={loadPacks}
                  />
                </div>
                <div className="pile">
                  {" "}
                  <section>
                    <h2>
                      <QrCode />
                      По приглашению
                    </h2>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        open(code.trim().split("#room=").pop()!.trim());
                      }}
                    >
                      <label>
                        Код комнаты или ссылка
                        <input
                          required
                          value={code}
                          onChange={(e) => type(e.target.value)}
                          placeholder="UUID комнаты"
                        />
                      </label>
                      <button className="primary">Открыть комнату</button>
                    </form>
                  </section>
                  <section>
                    <h2>
                      <Plus />
                      Новая комната
                    </h2>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void send("create", {
                          name: new FormData(e.currentTarget).get("roomName"),
                          private: privateRoom,
                          setIds: new FormData(e.currentTarget).getAll(
                            "packId",
                          ),
                        });
                      }}
                    >
                      <label>
                        Название
                        <input
                          name="roomName"
                          placeholder="Например, Зимнее проклятие"
                          maxLength={70}
                          required
                        />
                      </label>
                      <Privacy value={privateRoom} choose={privacy} />
                      {packs.length > 0 && (
                        <>
                          <h3>Дополнительные наборы</h3>
                          {packs.map((p) => (
                            <label key={p.id} className="pack-check">
                              <input
                                name="packId"
                                type="checkbox"
                                value={p.id}
                              />
                              {p.name} · v{p.version}
                            </label>
                          ))}
                        </>
                      )}
                      <button className="primary">Создать комнату</button>
                    </form>
                  </section>
                </div>
              </div>
            </>
          ) : chosen ? (
            <>
              <div className="banner">
                <strong>{describe(chosen)}</strong>
                <h1>{fullName(chosen)}</h1>
              </div>
              <section>
                <CharacterTabs
                  equipment={equipment}
                  change={(on) =>
                    (location.hash =
                      (on ? "equipment=" : "catalog=") + chosen.id)
                  }
                />
                {equipment ? (
                  <CatalogEquipment
                    key={chosen.id}
                    hero={chosen}
                    rooms={rooms}
                    uid={user.id}
                    update={updateProfile}
                  />
                ) : (
                  <>
                    <CharacterActions
                      hero={chosen}
                      update={updateProfile}
                      campaignId={preferredCampaign(characterCampaigns(chosen, rooms))?.id}
                    />
                    <h2>Лист персонажа</h2>
                    {!chosen.training && (
                      <LegacyTraining
                        key={chosen.id}
                        hero={chosen}
                        update={updateProfile}
                      />
                    )}
                    <Summary hero={chosen} />
                  </>
                )}
                <button onClick={() => (location.hash = "home")}>
                  <ArrowLeft />К персонажам
                </button>
              </section>
            </>
          ) : (
            <p>Персонаж не найден</p>
          )
        ) : (
          <>
            <div className="banner">
              <strong>
                {room.private ? "ПРИВАТНАЯ" : "ПУБЛИЧНАЯ"} КОМНАТА
              </strong>
              <h1>{room.name}</h1>
              <div className="row">
                {master ? (
                  <>
                    <Crown />
                    Мастер
                  </>
                ) : (
                  <>
                    <Users />
                    {captions[room.status]}
                  </>
                )}
                <span className={online ? "on" : ""}>
                  {online ? "В сети" : "Нет связи"}
                </span>
              </div>
            </div>
            {!inside ? (
              <section className="join">
                {room.status === "revoked" ? (
                  <h2>Мастер отозвал доступ</h2>
                ) : room.status === "pending" ? (
                  <>
                    <h2>Заявка отправлена</h2>
                    <p>Комната откроется после подтверждения мастера.</p>
                    <button onClick={() => send("cancel")}>
                      Отменить заявку
                    </button>
                  </>
                ) : chosen ? (
                  <>
                    <h2>{fullName(chosen)}</h2>
                    <p>{describe(chosen)}</p>
                    <button
                      className="primary"
                      onClick={() => send("join", { characterId: chosen.id })}
                    >
                      {room.private ? "Подать заявку" : "Войти в комнату"}
                    </button>
                    <button onClick={() => select("")}>
                      Выбрать другого героя
                    </button>
                  </>
                ) : (
                  <>
                    <h2>Выберите персонажа</h2>
                    {characters.map((h) => (
                      <Hero key={h.id} h={h} onClick={() => select(h.id)} />
                    ))}
                    {characters.length < 20 && (
                      <button className="primary" onClick={newHero}>
                        <Plus />
                        {profile.draft
                          ? "Продолжить создание"
                          : "Создать персонажа"}
                      </button>
                    )}
                  </>
                )}
                <button onClick={back}>
                  <ArrowLeft />
                  Назад
                </button>
              </section>
            ) : (
              <>
                <div
                  className="row subtabs"
                  ref={tabsRef}
                  role="group"
                  aria-label="Разделы комнаты"
                >
                  {[
                    ["overview", "Обзор"],
                    ...(master ? [] : [["table", "За столом"]]),
                    ["party", "Участники"],
                    ["inventory", "Инвентарь"],
                    ["checks", "События"],
                    ["journal", "Журнал"],
                    ["tools", master ? "Инструменты" : "Связь"],
                    ["log", "История событий"],
                  ].map(([key, label]) => {
                    return (
                      <button
                        key={key}
                        aria-pressed={page === key}
                        onClick={() => changeTab(key)}
                      >
                        {label}
                        {key === "tools" && latest && latest !== lastRead && (
                          <span className="mailDot" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                  {!master &&
                    (room.status === "inactive" ||
                      !["table", "tools", "journal"].includes(page)) &&
                    (room.status === "inactive" ? (
                      <button className="primary" onClick={() => send("join")}>
                        Вернуться в игру
                      </button>
                    ) : (
                      <button onClick={() => send("leave")}>
                        <DoorOpen />
                        Покинуть комнату
                      </button>
                    ))}
                </div>
                {page !== "tools" &&
                  ((!master && latest && latest !== lastRead) ||
                    (!master &&
                      room.desk?.poll &&
                      !room.desk.poll.closed &&
                      room.desk.poll.mine === undefined)) && (
                    <button
                      className="activeChallenge"
                      onClick={() => changeTab("tools")}
                    >
                      {latest && latest !== lastRead
                        ? "Новое сообщение от мастера"
                        : "Голосование · " + room.desk?.poll?.question}
                      <ChevronRight />
                    </button>
                  )}
                {room.potions.map((p) => {
                  const item = room.catalog.find((i) => i.id === p.item)!;
                  const label = (id: string) => {
                    const m = room.members.find((m) => m.character.id === id);
                    return m ? fullName(m.character) : "Недоступен";
                  };
                  return (
                    <section key={p.id}>
                      <b>
                        {item.name} · {label(p.actor)} → {label(p.target)}
                      </b>
                      {master ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            send("potion", {
                              op: "apply",
                              id: p.id,
                              roll: Number(
                                new FormData(e.currentTarget).get("roll"),
                              ),
                            });
                          }}
                        >
                          <label>
                            Сумма {item.dice}к4 без бонуса
                            <input
                              type="number"
                              name="roll"
                              required
                              min={item.dice}
                              max={item.dice! * 4}
                            />
                          </label>
                          <button>Подтвердить лечение</button>
                        </form>
                      ) : (
                        <p>Ожидание броска мастера</p>
                      )}
                      <button
                        onClick={() =>
                          send("potion", { op: "cancel", id: p.id })
                        }
                      >
                        Отменить лечение
                      </button>
                    </section>
                  );
                })}
                {room.trades.length > 0 && (
                  <Exchanges room={room} uid={user.id} send={send} />
                )}
                {master && room.requests.length > 0 && (
                  <section className="requests">
                    <h2>Заявки · {room.requests.length}</h2>
                    {room.requests.map((a) => (
                      <div className="row application" key={a.userId}>
                        <Portrait
                          race={a.character.race}
                          photo={a.character.photo}
                        />
                        <div>
                          {fullName(a.character)}
                          <p>
                            {a.login} ·{" "}
                            {room.members.some((m) => m.userId === a.userId)
                              ? "Смена героя"
                              : describe(a.character)}
                          </p>
                        </div>
                        <button
                          className="primary"
                          onClick={() =>
                            send("approve", {
                              userId: a.userId,
                              characterId: a.character.id,
                            })
                          }
                        >
                          Подтвердить
                        </button>
                        <button
                          onClick={() =>
                            send("reject", {
                              userId: a.userId,
                              characterId: a.character.id,
                            })
                          }
                        >
                          Отклонить
                        </button>
                      </div>
                    ))}
                  </section>
                )}
                {outcomes.effect}
                {(page === "checks" ||
                  (page === "overview" && !focusedBag)) && (
                  <Places room={room} uid={user.id} send={send} />
                )}
                {room.restVote && page !== "overview" && (
                  <button
                    className="activeChallenge"
                    onClick={() => changeTab("overview")}
                  >
                    Короткий отдых · За {room.restVote.agree.length} из{" "}
                    {room.members.filter((m) => m.active).length} · К
                    голосованию
                  </button>
                )}
                {mine &&
                  page !== "inventory" &&
                  mine.character.level < 20 &&
                  (mine.character.xp ?? 0) >= xp[mine.character.level] && (
                    <button
                      className="activeChallenge"
                      onClick={() => changeTab("inventory")}
                    >
                      Повысить уровень · {fullName(mine.character)}
                    </button>
                  )}
                <LootToast room={room} uid={user.id} />
                {page !== "checks" &&
                  page !== "table" &&
                  room.battles
                    .filter((b) => b.phase === "active" || b.announced)
                    .map((b) => (
                      <button
                        key={b.id}
                        className="activeChallenge"
                        onClick={() => changeTab("checks")}
                      >
                        {b.endsAt ? (
                          <BattleClock
                            battle={b}
                            serverTime={room.serverTime}
                          />
                        ) : b.announced ? (
                          "Ожидает начала · " + b.title
                        ) : (
                          <>
                            Идёт бой · {b.title} · Раунд {b.round} · Ходит{" "}
                            {b.fighters[b.index].name}
                          </>
                        )}
                        <ChevronRight />
                      </button>
                    ))}
                {page !== "checks" &&
                  room.challenges
                    .filter(
                      (c) =>
                        c.phase === "active" &&
                        !room.battles.some(
                          (b) =>
                            b.phase === "active" &&
                            locationKey(b.location) === locationKey(c.location),
                        ),
                    )
                    .map((c) => (
                      <button
                        key={c.id}
                        className="activeChallenge"
                        onClick={() => {
                          changeTab("checks");
                          requestAnimationFrame(() =>
                            document
                              .getElementById("scene-" + c.id)
                              ?.scrollIntoView({ block: "start" }),
                          );
                        }}
                      >
                        {c.mode === "story"
                          ? "Решение партии"
                          : "Идёт проверка"}{" "}
                        · {c.title}
                        {c.location && " · " + c.location}
                        <ChevronRight />
                      </button>
                    ))}
                {page === "table" ? (
                  <TablePlay
                    room={room}
                    uid={user.id}
                    go={changeTab}
                    send={send}
                  />
                ) : page === "journal" ? (
                  room.journal ? (
                    <Adventure
                      room={room}
                      uid={user.id}
                      go={changeTab}
                      send={send}
                      initialTab={npcTab ? "npcs" : undefined}
                    />
                  ) : (
                    <p role="status">Загружаем журнал…</p>
                  )
                ) : page === "tools" ? (
                  <DeskTools room={room} go={changeTab} send={send} />
                ) : page === "checks" ? (
                  <Checks room={room} uid={user.id} send={send} />
                ) : focusedBag ? (
                  <>
                    <button className="secondary" onClick={() => openBag("")}>
                      <ArrowLeft />К карточке · {fullName(member.character)}
                    </button>
                    <Inventory
                      fixed={member}
                      updateProfile={updateAppearance}
                      room={room}
                      uid={user.id}
                      send={send}
                    />
                  </>
                ) : page === "inventory" ? (
                  <Inventory
                    room={room}
                    uid={user.id}
                    send={send}
                    updateProfile={updateAppearance}
                  />
                ) : page === "log" ? (
                  <div className="room-grid checks">
                    <History room={room} uid={user.id} send={send} />
                    <div className="pile">
                      <Sessions room={room} send={send} />
                      {journal}
                    </div>
                  </div>
                ) : (
                  <div className="room-grid">
                    <div className="pile">
                      {page === "overview" && (
                        <Rest
                          uid={user.id}
                          key={
                            room.day +
                            "-" +
                            room.rests +
                            "-" +
                            room.restVote?.id
                          }
                          room={room}
                          send={send}
                        />
                      )}
                      {roster}
                    </div>
                    <div className="pile">
                      {member ? (
                        <section className="details">
                          <button
                            className="more"
                            aria-label="Закрыть"
                            onClick={() => inspect("")}
                          >
                            <X />
                          </button>
                          <Portrait
                            race={member.character.race}
                            photo={member.character.photo}
                          />
                          <h2>{fullName(member.character)}</h2>
                          <p>{describe(member.character)}</p>
                          <CharacterTabs
                            equipment={equippedMember === member.character.id}
                            change={(on) =>
                              viewEquipment(on ? member.character.id : "")
                            }
                          />
                          {equippedMember === member.character.id ? (
                            <EquipmentBoard
                              key={member.character.id}
                              updateProfile={
                                member.userId === user.id
                                  ? updateAppearance
                                  : undefined
                              }
                              hero={member.character}
                              state={heroState(member, room)}
                              bag={member.bag}
                              catalog={room.catalog}
                              busy={busy}
                              equip={
                                member.userId === user.id
                                  ? (item, worn) =>
                                      void send("economy", {
                                        id: crypto.randomUUID(),
                                        actorId: member.character.id,
                                        op: worn ? "unequip" : "equip",
                                        item: item.id,
                                      })
                                  : undefined
                              }
                            />
                          ) : (
                            <>
                              {member.userId === user.id && (
                                <AvatarButton
                                  key={member.character.id}
                                  hero={member.character}
                                  worn={room.catalog.filter((item) =>
                                    member.bag.equipped.includes(item.id),
                                  )}
                                  update={updateAppearance}
                                />
                              )}
                              {(master || member.userId === user.id) && (
                                <Progress
                                  key={
                                    member.character.id + member.character.level
                                  }
                                  m={member}
                                  master={master}
                                  send={send}
                                />
                              )}
                              {master && (
                                <>
                                  <div className="row">
                                    {(page === "party" ||
                                      page === "overview") && (
                                      <button
                                        onClick={() =>
                                          openBag(member.character.id)
                                        }
                                      >
                                        <Backpack />
                                        Инвентарь
                                      </button>
                                    )}
                                    {[-1, 1].map((n) => (
                                      <button
                                        key={n}
                                        onClick={() => {
                                          mode(n);
                                          toggle(false);
                                          formulaSet("");
                                          command.current = crypto.randomUUID();
                                        }}
                                      >
                                        {n < 0 ? (
                                          <>
                                            <Swords />
                                            Нанести урон
                                          </>
                                        ) : (
                                          <>
                                            <HeartPulse />
                                            Лечение
                                          </>
                                        )}
                                      </button>
                                    ))}
                                  </div>
                                  {sign !== 0 && (
                                    <form
                                      key={sign}
                                      onSubmit={(e) => {
                                        e.preventDefault();
                                        void send(
                                          "hp",
                                          {
                                            id: command.current,
                                            userId: member.userId,
                                            characterId: member.character.id,
                                            ...(manual
                                              ? {
                                                  formula,
                                                  sign,
                                                  rolls: sums(e.currentTarget),
                                                }
                                              : {
                                                  delta:
                                                    sign *
                                                    Number(
                                                      new FormData(
                                                        e.currentTarget,
                                                      ).get("amount"),
                                                    ),
                                                }),
                                          },
                                          () => mode(0),
                                        );
                                      }}
                                    >
                                      <label className="pack-check">
                                        <input
                                          type="checkbox"
                                          checked={manual}
                                          onChange={(e) => {
                                            toggle(e.target.checked);
                                            command.current =
                                              crypto.randomUUID();
                                          }}
                                        />
                                        По формуле
                                      </label>
                                      {manual ? (
                                        <div
                                          onChange={() =>
                                            (command.current =
                                              crypto.randomUUID())
                                          }
                                        >
                                          <label>
                                            Формула
                                            <input
                                              list="weapons"
                                              required
                                              placeholder="2к6+1к4+4"
                                              value={formula}
                                              onChange={(e) =>
                                                formulaSet(e.target.value)
                                              }
                                            />
                                          </label>
                                          <datalist id="weapons">
                                            {room.catalog
                                              .filter((i) => i.damage)
                                              .map((i) => (
                                                <option
                                                  key={i.id}
                                                  value={i.damage}
                                                >
                                                  {i.name}
                                                </option>
                                              ))}
                                          </datalist>
                                          <DiceFields
                                            formula={formula}
                                            key={formula}
                                          />
                                        </div>
                                      ) : (
                                        <label>
                                          {sign < 0 ? "Урон" : "Лечение"}
                                          <input
                                            name="amount"
                                            type="number"
                                            min={1}
                                            max={999}
                                            required
                                            autoFocus
                                            inputMode="numeric"
                                            onChange={() =>
                                              (command.current =
                                                crypto.randomUUID())
                                            }
                                          />
                                        </label>
                                      )}
                                      <button
                                        className="primary"
                                        disabled={
                                          !online || (manual && !dice(formula))
                                        }
                                      >
                                        Применить
                                      </button>
                                    </form>
                                  )}
                                </>
                              )}
                              <Summary
                                hero={{ ...member.character, hp: member.hp }}
                              />
                            </>
                          )}
                          {master && (
                            <button
                              className="danger"
                              onClick={() => {
                                if (confirm("Отозвать доступ игрока?"))
                                  void send(
                                    "revoke",
                                    { userId: member.userId },
                                    () => inspect(""),
                                  );
                              }}
                            >
                              Отозвать доступ
                            </button>
                          )}
                        </section>
                      ) : page === "party" ? (
                        <section>
                          <h2>Лист персонажа</h2>
                          <p>Выберите участника в списке.</p>
                        </section>
                      ) : null}
                      {master && page === "overview" && (
                        <>
                          <Invite room={room} />
                          <section>
                            <h2>
                              <Backpack />
                              Наборы комнаты
                            </h2>
                            {room.packs.map((p) => (
                              <p key={p.id}>
                                {p.name} · версия {p.version}
                              </p>
                            ))}
                            {packs
                              .filter(
                                (p) => !room.packs.some((s) => s.id === p.id),
                              )
                              .map((p) => (
                                <div key={p.id} className="entry">
                                  <span>{p.name}</span>
                                  <button
                                    onClick={() =>
                                      send("attach", { setId: p.id })
                                    }
                                  >
                                    Подключить набор
                                  </button>
                                </div>
                              ))}
                            {!packs.length && (
                              <p>Создайте набор в разделе «Комнаты».</p>
                            )}
                          </section>
                          <section>
                            <h2>
                              <Lock />
                              Доступ
                            </h2>
                            <Privacy
                              value={room.private}
                              choose={(v) => {
                                if (
                                  v !== room.private &&
                                  (v ||
                                    confirm(
                                      "Открыть комнату для всех игроков?",
                                    ))
                                )
                                  void send("privacy", { private: v });
                              }}
                            />
                            {room.revoked.map((u) => (
                              <button
                                key={u.userId}
                                onClick={() =>
                                  send("restore", { userId: u.userId })
                                }
                              >
                                Разрешить вход · {u.login}
                              </button>
                            ))}
                          </section>
                        </>
                      )}
                      {!master && swapBox}
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </fieldset>
    </div>
  );
}
