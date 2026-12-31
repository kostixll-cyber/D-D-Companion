import { limits, charges, roman } from "./progression";
import { EquipmentBoard, gearDrag, heroState } from "./EquipmentBoard";
import { GearComparison } from "./GearComparison";
import { descriptionFor } from "./forge";
import { rarity, rarities } from "./rarity";
import { Features, Progress } from "./Progress";
import { SkillSheet } from "./Training";
import { proficiency, penalties, wearable } from "./equipment";
import { ItemPicker, ItemDialog } from "./ItemPicker";
import { classes, type Profile } from "./rules";
import { Spellbook } from "./Spellbook";
import { useEffect, useRef, useState } from "react";
import {
  Backpack,
  Coins,
  FlaskConical,
  Heart,
  Shield,
  Package,
  Hourglass,
  ArrowRight,
  Gift,
  Sparkles,
  Check,
} from "lucide-react";
import { type Room, fullName, type Member } from "./rooms";
import {
  coins,
  denominations,
  rates,
  isCoin,
  kinds,
  type Item,
} from "./equipment";
import { Portrait } from "./Sheet";
import { Effect } from "./Effect";
import "./inventory.css";

type Send = (
  action: string,
  data: Record<string, unknown>,
  after?: () => void,
) => Promise<void>;
type Props = {
  room: Room;
  uid: string;
  send: Send;
  updateProfile?: (p: Profile) => void;
};
import { Icon } from "./ItemArt";
function properties(i: Item) {
  return [
    i.source && i.kind === "weapon"
      ? [
          i.damage,
          { str: "Сила", dex: "Ловкость", best: "Сила или Ловкость" }[i.stat!],
          i.twoHanded ? "Двуручное" : "",
        ]
          .filter(Boolean)
          .join(" · ")
      : "",
    i.source && i.kind === "armor"
      ? (i.shield ? "Щит · +" : "КД ") +
        i.ac +
        (i.shield
          ? " КД"
          : i.dex === "none"
            ? ""
            : i.dex === "limited"
              ? " + ЛОВ (до +2)"
              : " + ЛОВ")
      : "",
    i.description,
  ]
    .filter(Boolean)
    .join(" · ");
}
const itemName = (room: Room, id: string) =>
  isCoin(id) ? coins[id] : room.catalog.find((i) => i.id === id)?.name;
function useClock() {
  const [time, tick] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  return time;
}
export function Exchanges({ room, send }: Props) {
  const now = useClock();
  const [skew] = useState(() => room.serverTime - Date.now());
  return (
    <>
      {room.trades.map((t) => {
        const from = room.members.find((m) => m.character.id === t.fromHero);
        const to = room.members.find((m) => m.character.id === t.toHero);
        const left = Math.max(0, Math.ceil((t.expires - now - skew) / 1000));
        if (!left) return null;
        return (
          <section className="exchange" key={t.id} role="status">
            <div className="row">
              <Hourglass />
              <b>
                {from && to
                  ? fullName(from.character) + " → " + fullName(to.character)
                  : "Состав партии изменился"}
              </b>
              <span>
                {itemName(room, t.item)} × {t.qty}
              </span>
              <strong>{left} с</strong>
              {room.role === "master" ? (
                <>
                  <button
                    className="primary"
                    disabled={!from || !to || from.active === to.active}
                    onClick={() =>
                      send("economy", {
                        id: crypto.randomUUID(),
                        op: "accept",
                        tradeId: t.id,
                      })
                    }
                  >
                    Подтвердить
                  </button>
                  <button
                    onClick={() =>
                      send("economy", {
                        id: crypto.randomUUID(),
                        op: "decline",
                        tradeId: t.id,
                      })
                    }
                  >
                    Отклонить
                  </button>
                </>
              ) : (
                <span>Ожидаем решения мастера</span>
              )}
            </div>
            <progress value={left} max={20} />
          </section>
        );
      })}
    </>
  );
}
function Antitoxin({ until }: { until: number }) {
  const left = until - useClock();
  return left > 0 ? (
    <p className="on">
      Противоядие · преимущество против яда ещё {Math.ceil(left / 60000)} мин.
    </p>
  ) : null;
}
function Money({
  member,
  select,
  selected,
}: {
  member: Member;
  select: (id: string) => void;
  selected: string;
}) {
  const total = denominations.reduce(
    (n, c) => n + member.wallet[c] * rates[c],
    0,
  );
  return (
    <section>
      <h2>
        <Coins />
        Кошелёк
      </h2>
      <div className="money">
        {denominations.map((c) => (
          <button
            key={c}
            data-coin={c}
            title={coins[c]}
            aria-label={coins[c] + " " + member.wallet[c]}
            aria-pressed={selected === c}
            onClick={() => select(c)}
          >
            <span className={"coin " + c}>{coins[c].slice(0, 1)}</span>
            <b key={member.wallet[c]}>{member.wallet[c]}</b>
          </button>
        ))}
      </div>
      <p>В пересчёте на медные · {total.toLocaleString("ru")}</p>
    </section>
  );
}
export function Inventory(props: Props & { fixed?: Member }) {
  const { room, uid } = props;
  const master = room.role === "master";
  const [selected, select] = useState("");
  const owners = room.members.filter(
    (m) => master || m.userId === uid || !m.active,
  );
  const owner =
    props.fixed ??
    owners.find((m) => m.userId === selected) ??
    owners.find((m) => m.userId === uid) ??
    owners[0];
  if (!owner)
    return <section>Пригласите первого героя для выдачи снаряжения.</section>;
  return (
    <div className="inventory">
      {!props.fixed && (master || owners.length > 1) && (
        <label>
          {master ? "Инвентарь героя" : "Чей инвентарь показать"}
          <select
            name="inventoryOwner"
            value={owner.userId}
            onChange={(e) => select(e.target.value)}
          >
            {owners.map((m) => (
              <option key={m.userId} value={m.userId}>
                {fullName(m.character)}
                {m.active ? "" : " · Неактивен"}
              </option>
            ))}
          </select>
        </label>
      )}
      <BackpackView {...props} key={owner.character.id} owner={owner} />
    </div>
  );
}
function BackpackView({
  room,
  uid,
  send,
  owner,
  updateProfile,
}: Props & { owner: Member }) {
  const nowMaster = room.role === "master",
    mine = owner.userId === uid;
  const actor = room.members.find((m) => m.userId === uid);
  const { bag, character: h } = owner;
  const [feedback, report] = useState(""),
    [modal, showModal] = useState<string | null>(null);
  const chosen = modal ?? "";
  const [category, group] = useState("all");
  const backpack = useRef<HTMLElement>(null);
  const retry = useRef({ key: "", id: "" });
  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => report(""), 4000);
    return () => clearTimeout(t);
  }, [feedback]);
  const effects = penalties(h, bag, room.catalog);
  const active = !!actor?.active;
  const wear = mine
    ? (item: Item, worn: boolean) =>
        act(
          worn ? "unequip" : "equip",
          { item: item.id },
          worn ? "Снаряжение снято" : "Снаряжение надето",
        )
    : undefined;

  const available = room.catalog.filter(
    (i) => bag.items[i.id] && (i.kind === category || category === "all"),
  );
  const select = (id: string) => {
    report("");
    showModal(id);
  };
  function act(op: string, b: Record<string, unknown>, note: string) {
    const data = { op, actorId: actor?.character.id, ...b };
    const key = JSON.stringify(data);
    if (retry.current.key !== key)
      retry.current = { key, id: crypto.randomUUID() };
    report("");
    void send("economy", { ...data, id: retry.current.id }, () => {
      retry.current.key = "";
      report(note);
    });
  }

  return (
    <>
      {feedback && (
        <div className="receipt" role="status">
          <Check />
          {feedback}
        </div>
      )}
      <div className="pile">
        <section>
          <div className="row identity">
            <Portrait race={h.race} photo={h.photo} />
            <div>
              <b>{fullName(h)}</b>
              <div className="summary">
                <Effect hp={owner.hp} />
                <Heart />
                {owner.hp} / {h.hp}
                <Shield />
                КД {h.ac}
              </div>
            </div>
          </div>
          {limits(h).map((max, i) => {
            const n = i + 1,
              left = charges(bag, n);
            return (
              <div className="row" key={n}>
                <Sparkles />
                Ячейки {roman[n]} · {left} / {max}
                {nowMaster && (
                  <button
                    disabled={left >= max}
                    onClick={() =>
                      act(
                        "restoreSlot",
                        { circle: n, userId: owner.userId, characterId: h.id },
                        "Ячейка восстановлена",
                      )
                    }
                  >
                    Вернуть ячейку
                  </button>
                )}
                {mine && (
                  <button
                    disabled={
                      !active ||
                      effects.blocked ||
                      left === 0 ||
                      room.battles.some((b) => b.phase === "active")
                    }
                    onClick={() =>
                      act("spendSlot", { circle: n }, "Ячейка израсходована")
                    }
                  >
                    Потратить ячейку
                  </button>
                )}
              </div>
            );
          })}
          <p>
            Скорость {effects.speed} фт.{" "}
            {effects.blocked &&
              " · Нет владения бронёй или щитом. Магия недоступна, помеха на броски Силы и Ловкости."}
            {effects.stealth && " · Помеха на Скрытность"}
            {effects.attack && " · Помеха на атаки оружием"}
          </p>
          {bag.mageArmor && (
            <p>Доспехи мага · до отдыха · действуют без брони</p>
          )}
          <Features h={h} />
          {(mine || nowMaster) && (
            <Progress key={h.level} m={owner} master={nowMaster} send={send} />
          )}{" "}
          <SkillSheet hero={h} />
          <Spellbook
            castArmor={() =>
              act("spendSlot", { spell: "armor" }, "Доспехи мага наложены")
            }
            owner={owner}
            mine={mine}
            busy={room.battles.some((b) => b.phase === "active")}
            save={(args) => act("prepare", args, "Магия подготовлена")}
          />
          {bag.antitoxinUntil && <Antitoxin until={bag.antitoxinUntil} />}
          <EquipmentBoard
            updateProfile={mine ? updateProfile : undefined}
            state={heroState(owner, room)}
            hero={h}
            bag={bag}
            catalog={room.catalog}
            select={select}
            equip={wear}
            openBag={() => {
              group("all");
              backpack.current?.focus();
            }}
          />
        </section>
        {nowMaster && (
          <button className="primary issueItem" onClick={() => showModal("")}>
            <Gift />
            Выдать предмет
          </button>
        )}
        <Money member={owner} selected={chosen} select={select} />
        <section className="gearBackpack" ref={backpack} tabIndex={-1}>
          <h2>
            <Backpack />
            Рюкзак
          </h2>
          <div className="filters">
            {Object.entries({ all: "Всё", ...kinds }).map(([key, title]) => (
              <button
                key={key}
                aria-pressed={category === key}
                onClick={() => group(key)}
              >
                {title}
              </button>
            ))}
          </div>
          {available.map((i) => (
            <button
              className="loot"
              key={i.id}
              data-item={i.id}
              {...gearDrag(
                i,
                false,
                bag.equipped.includes(i.id) ? undefined : wear,
              )}
              data-rarity={rarity(i)}
              aria-pressed={chosen === i.id}
              onClick={() => select(i.id)}
            >
              <Icon item={i} />
              <span>
                {i.name}
                <small>
                  <span className="rarityName">{rarities[rarity(i)]}</span> ·{" "}
                  {bag.equipped.includes(i.id)
                    ? "Экипировано"
                    : (i.source ?? kinds[i.kind])}
                </small>
              </span>
              <b key={bag.items[i.id]}>× {bag.items[i.id]}</b>
            </button>
          ))}
          {!available.length && <p>В этой категории пока пусто.</p>}
        </section>
        {modal !== null && (
          <InventoryItem
            room={room}
            owner={owner}
            uid={uid}
            initial={modal}
            act={act}
            close={() => showModal(null)}
          />
        )}
      </div>
    </>
  );
}
function Recipients({
  members,
  selected,
  pick,
}: {
  members: Member[];
  selected: string;
  pick: (id: string) => void;
}) {
  return (
    <div className="placeParty recipients">
      {members.map(({ character: h, active, userId }) => (
        <button
          type="button"
          key={h.id}
          data-recipient={userId}
          aria-pressed={selected === userId}
          onClick={() => pick(userId)}
        >
          <Portrait race={h.race} photo={h.photo} />
          <span>
            {fullName(h)}
            <small>
              {classes[h.classId].name} · {active ? "Активен" : "Неактивен"}
            </small>
          </span>
        </button>
      ))}
    </div>
  );
}

type ItemMode = "catalog" | "view" | "grant" | "remove" | "transfer";
function InventoryItem({
  uid,
  room,
  owner,
  initial,
  close,
  act,
}: {
  room: Room;
  owner: Member;
  uid: string;
  initial: string;
  close: () => void;
  act: (op: string, data: Record<string, unknown>, note: string) => void;
}) {
  const [step, go] = useState<ItemMode>(initial ? "view" : "catalog"),
    [asset, pick] = useState(initial),
    [recipient, choose] = useState("");
  const h = owner.character,
    bag = owner.bag;
  const held = isCoin(asset) ? owner.wallet[asset] : (bag.items[asset] ?? 0);
  const waived = !!bag.waivers?.includes(asset);
  const item = room.catalog.find((i) => i.id === asset);
  const others = room.members.filter((m) => m.userId !== owner.userId);
  const master = room.role === "master",
    mine = owner.userId === uid,
    take = !master && !mine;
  const active = !!room.members.find((m) => m.userId === uid)?.active;
  const to = take ? owner : others.find((m) => m.character.id === recipient);
  const equipped = bag.equipped.includes(asset);
  const [throwAt, aim] = useState(uid);
  const quantity = useRef<HTMLInputElement>(null);
  const battle = room.battles.find((b) => b.phase === "active");
  const perform: typeof act = (...args) => {
    act(...args);
    close();
  };
  const name = itemName(room, asset);
  const action = {
    grant: "Выдать",
    remove: "Изъять",
    transfer: take
      ? isCoin(asset)
        ? "Запросить монеты"
        : "Запросить предмет"
      : "Передать",
    view: "Предмет",
    catalog: "Выдать предмет",
  }[step];
  const title =
    step === "catalog"
      ? action
      : step === "view"
        ? "Инвентарь · " + fullName(h)
        : action + " · " + fullName(h);
  return (
    <ItemDialog title={title} close={close}>
      {step === "catalog" ? (
        <ItemPicker
          withCoins
          catalog={room.catalog}
          pick={(id) => {
            pick(id);
            go("grant");
          }}
        />
      ) : (!item && !isCoin(asset)) || (!master && !isCoin(asset) && !held) ? (
        <p>Предмет больше недоступен.</p>
      ) : (
        <>
          <div className="itemInfo" data-rarity={item && rarity(item)}>
            <h3>
              {item ? <Icon item={item} inspect /> : <Coins />}
              {name}
            </h3>
            {item?.forge && <small>{descriptionFor(item)}</small>}
            <p>
              {item
                ? properties(item)
                : "Кошелёк общий для всех кампаний героя."}
            </p>
            {item && (
              <small>
                <span className="rarityName">{rarities[rarity(item)]}</span> ·{" "}
                {item.source ?? "Базовый каталог · 5e"}
              </small>
            )}
            <p>
              У героя · {held}
              {bag.equipped.includes(asset) ? " · Экипировано" : ""}
            </p>
            {item && ["weapon", "armor"].includes(item.kind) && (
              <p>{proficiency(h, bag, item).info}</p>
            )}
            {step === "view" &&
              item &&
              ["weapon", "armor"].includes(item.kind) && (
                <GearComparison
                  hero={h}
                  bag={bag}
                  catalog={room.catalog}
                  item={item}
                />
              )}
          </div>
          {step === "view" && !master ? (
            <div className="playerItem">
              {item &&
                mine &&
                (active || wearable(item)) &&
                (wearable(item) ? (
                  <>
                    <button
                      className="primary"
                      onClick={() =>
                        perform(
                          equipped ? "unequip" : "equip",
                          { item: asset },
                          equipped ? "Снаряжение снято" : "Снаряжение надето",
                        )
                      }
                    >
                      {equipped ? "Снять" : "Экипировать"}
                    </button>
                  </>
                ) : !item.usable ? (
                  <p>Хранится в рюкзаке. Можно передать.</p>
                ) : battle ? (
                  <p>В бою применяйте вещи из карточки хода.</p>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const target = room.members.find(
                        (m) => m.userId === throwAt,
                      );
                      perform(
                        "use",
                        {
                          item: asset,
                          userId: throwAt,
                          characterId: target?.character.id,
                        },
                        (item.dice
                          ? "Запрос отправлен мастеру"
                          : throwAt === uid
                            ? "Применено"
                            : "Бросок союзнику") +
                          " · " +
                          name,
                      );
                    }}
                  >
                    {item.kind === "potion" && (
                      <label>
                        Применить к
                        <select
                          value={throwAt}
                          onChange={(e) => aim(e.target.value)}
                        >
                          {room.members
                            .filter((m) => m.active)
                            .map((m) => (
                              <option key={m.userId} value={m.userId}>
                                {m.userId === uid
                                  ? "Себе"
                                  : fullName(m.character)}
                              </option>
                            ))}
                        </select>
                      </label>
                    )}
                    {item.dice && <p>Мастер введёт сумму {item.dice}к4.</p>}
                    <button className="primary">
                      {throwAt === uid ? "Применить" : "Бросить союзнику"}
                    </button>
                  </form>
                ))}

              {active && !!held && (take || others.length > 0) && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => go("transfer")}
                >
                  {take ? "Запросить у мастера" : "Передать"}
                  <ArrowRight />
                </button>
              )}
            </div>
          ) : step === "view" ? (
            <>
              {item && ["weapon", "armor"].includes(item.kind) && (
                <button
                  type="button"
                  onClick={() => {
                    act(
                      "waiver",
                      {
                        userId: owner.userId,
                        characterId: h.id,
                        item: asset,
                        enabled: !waived,
                      },
                      waived
                        ? "Ограничения восстановлены"
                        : "Ограничения сняты",
                    );
                    close();
                  }}
                >
                  {waived ? "Вернуть ограничения" : "Снять ограничения"}
                </button>
              )}
              <div className="row">
                <button className="primary" onClick={() => go("grant")}>
                  <Gift />
                  Выдать
                </button>
                <button disabled={!held} onClick={() => go("remove")}>
                  Изъять
                </button>
                <button
                  disabled={!held || !others.length}
                  onClick={() => go("transfer")}
                >
                  Передать
                  <ArrowRight />
                </button>
              </div>
            </>
          ) : (
            <form
              key={step + asset}
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget),
                  qty = Number(form.get("quantity"));
                if (step === "transfer") {
                  if (!to || !confirmTransfer(waived)) return;
                  act(
                    step,
                    {
                      ...(master
                        ? { fromUserId: owner.userId, fromCharacterId: h.id }
                        : { take, battleRevision: battle?.revision }),
                      userId: to.userId,
                      characterId: to.character.id,
                      item: asset,
                      qty,
                      resetConfirmed: waived,
                    },
                    !master && !to.active
                      ? "Запрос отправлен мастеру"
                      : "Передано · " +
                          name +
                          " × " +
                          qty +
                          " → " +
                          fullName(to.character),
                  );
                } else
                  act(
                    step,
                    {
                      userId: owner.userId,
                      characterId: h.id,
                      item: asset,
                      qty,
                      reason: form.get("reason"),
                    },
                    (step === "grant" ? "Выдано" : "Изъято") +
                      " · " +
                      name +
                      " × " +
                      qty,
                  );
                close();
              }}
            >
              {step === "grant" && (
                <button type="button" onClick={() => go("catalog")}>
                  Другой предмет
                </button>
              )}
              {step === "transfer" &&
                !master &&
                item?.kind === "potion" &&
                battle && (
                  <p>Передача зелья расходует действие текущего хода.</p>
                )}
              {step === "transfer" && !take && (
                <>
                  <h3>Кому</h3>
                  <Recipients
                    members={others}
                    selected={to?.userId ?? ""}
                    pick={(id) =>
                      choose(others.find((m) => m.userId === id)!.character.id)
                    }
                  />
                </>
              )}
              <label>
                Количество
                <input
                  name="quantity"
                  ref={quantity}
                  inputMode="numeric"
                  required
                  min={1}
                  max={step === "grant" ? 1000000 : Math.min(held, 1000000)}
                  type="number"
                  defaultValue="1"
                />
              </label>
              {step === "transfer" && isCoin(asset) && held > 1 && (
                <div className="row coinShortcuts">
                  {[1, 5, 10]
                    .filter((n) => n < held)
                    .map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => (quantity.current!.value = String(n))}
                      >
                        {n}
                      </button>
                    ))}
                  {held <= 1000000 && (
                    <button
                      type="button"
                      onClick={() => (quantity.current!.value = String(held))}
                    >
                      Все · {held}
                    </button>
                  )}
                </div>
              )}
              {!master && to && !to.active && (
                <p>У мастера будет 20 секунд на подтверждение.</p>
              )}
              {step !== "transfer" && (
                <label>
                  Причина (необязательно)
                  <input
                    name="reason"
                    maxLength={140}
                    placeholder="Например, награда за разведку"
                  />
                </label>
              )}
              <div className="row">
                <button
                  className="primary"
                  disabled={
                    step === "transfer" &&
                    (!to ||
                      held < 1 ||
                      (!master && (!active || room.trades.length > 0)))
                  }
                >
                  {action}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    initial && initial === asset ? go("view") : go("catalog")
                  }
                >
                  Назад
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </ItemDialog>
  );
}
function confirmTransfer(waived: boolean) {
  return (
    !waived ||
    window.confirm(
      "Разрешение мастера не передаётся вместе с предметом. У получателя будут действовать его правила экипировки. Передать?",
    )
  );
}
