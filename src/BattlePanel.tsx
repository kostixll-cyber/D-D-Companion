import { charges as slotsLeft, limits, roman } from "./progression";
import { splitDarts, immuneToSleep } from "./areaSpells";
import { Circles } from "./Spellbook";
import { MasterNote } from "./Gates";
import { local } from "./rooms";
import { SpellDetail } from "./Spellbook";
import { MonsterPowers } from "./MonsterPowers";
import {
  conditions,
  charges,
  runningStart,
  effectiveMode,
  closeAttack,
} from "./monsterActions";
import { BonusHint } from "./BonusHint";
import { BattleClock, outcomeName } from "./OutcomeEffect";
import { api } from "./api";
import { Play, Dices, SkipForward, Undo2 } from "lucide-react";
import { Icon } from "./ItemArt";
import { spellbook, spellStats } from "./magic";
import { advantage } from "./battle";
import { useState, useEffect, useRef } from "react";
import { Swords, BookOpen, Plus, Minus, X } from "lucide-react";
import { type Room, fullName } from "./rooms";
import type { Gate, Spec } from "./checks";
import { type Battle, type Monster, canAttack, state } from "./battle";
import { Gates, Missing, Location, unmet, autoLabel } from "./Gates";
import { DiceFields, sums } from "./DiceFields";
import { signed, stats } from "./rules";
import { Effect } from "./Effect";
import { Portrait } from "./Sheet";
import "./tablePlay.css";
type Props = {
  room: Room;
  uid: string;
  busy: boolean;
  edit: (b: Battle) => void;
  send: (
    action: string,
    params: Record<string, unknown>,
    after?: () => void,
  ) => Promise<void>;
};
type Playing = Props & {
  b: Battle;
  book: Monster[];
  favorites?: string[];
  compact?: boolean;
};
function Template({ m }: { m: Monster }) {
  return (
    <div className="statblock">
      <h3>
        <Icon item={{ kind: "monster", icon: m.icon }} /> {m.name} · ПО {m.cr}
      </h3>
      <p>
        {m.en && m.en + " · "}КД {m.ac} · {m.hp} ОЗ · {m.speed}
      </p>
      <div className="abilities">
        {m.stats.map((v, i) => (
          <span key={i}>
            {stats[i].slice(0, 3)} <b>{v}</b>
          </span>
        ))}
      </div>
      {m.skills.length > 0 && <p>{m.skills.join(" · ")}</p>}
      {m.attacks.map((a, i) => (
        <p key={i}>
          <b>{a.name}</b> {signed(a.bonus)} · {a.formula} {a.type}
        </p>
      ))}
      <details>
        <summary>Особенности и действия · SRD</summary>
        <p>{m.resist.join(", ")}</p>
        {m.features.map((f, i) => (
          <p key={i}>{f}</p>
        ))}
      </details>
    </div>
  );
}
export function Builder({
  room,
  send,
  close,
  initial,
  quick,
  initialNote,
  switchMode,
  b,
}: {
  room: Room;
  send: Props["send"];
  close: () => void;
  initial?: Spec;
  quick?: boolean;
  initialNote?: string;
  switchMode?: (mode: Spec["mode"]) => void;
  b?: Battle;
}) {
  const [note, setNote] = useState(
    (b && room.eventNotes?.[b.id]) ?? initialNote ?? "",
  );
  const picker = useRef<HTMLDialogElement>(null);
  const [base, load] = useState<Monster[]>([]);
  useEffect(() => {
    if (quick) return;
    fetch("/bestiary.json")
      .then((r) => r.json())
      .then(load)
      .catch(() => load([]));
  }, []);
  const book = [...room.customMonsters, ...base];
  const live = b?.phase === "active";
  const [revision] = useState(b?.revision);
  const [auto, automatic] = useState(!!(b?.auto ?? initial?.auto));
  const [exclude, excludeSet] = useState(
    live
      ? [
          ...new Set([
            ...(b.exclude ?? []),
            ...room.members
              .filter(
                (m) =>
                  local(m, b) &&
                  !b.fighters.some((f) => f.id === m.character.id),
              )
              .map((m) => m.character.id),
          ]),
        ]
      : (b?.exclude ?? []),
  );
  const [kept, keep] = useState(
    live ? b.fighters.filter((f) => f.monster) : [],
  );
  const [additions, set] = useState<string[]>(live ? [] : (b?.monsters ?? []));
  const monsters = [...kept.map((f) => f.monster!), ...additions];
  function adjust(id: string, delta: number) {
    if (delta > 0) {
      const originals = live
        ? b.fighters.filter(
            (f) => f.monster === id && !kept.some((k) => k.id === f.id),
          )
        : [];
      const restore = originals.slice(0, delta);
      keep([...kept, ...restore]);
      set([...additions, ...Array(delta - restore.length).fill(id)]);
    } else {
      const latest = additions.lastIndexOf(id);
      if (latest >= 0) set(additions.filter((_, i) => i !== latest));
      else {
        const last = kept.findLast((f) => f.monster === id);
        keep(kept.filter((f) => f !== last));
      }
    }
  }
  const [query, filter] = useState(""),
    [choice, choose] = useState("goblin"),
    [amount, count] = useState(1),
    [title, name] = useState(b?.title ?? initial?.title ?? ""),
    [gate, change] = useState<Gate>({
      location: b?.location ?? initial?.location,
      after: b?.after ?? initial?.after,
      outcome: b?.outcome ?? initial?.outcome,
      requires: b?.requires ?? initial?.requires,
      either: b?.either ?? initial?.either,
    }),
    [opening, openingSet] = useState<string>(b?.opening ?? "none");
  const matches = book.filter(
    (m) =>
      (m.name + " " + m.en)
        .toLowerCase()
        .includes(query.toLowerCase().trim().replaceAll("ё", "е")) ||
      m.name
        .toLowerCase()
        .replaceAll("ё", "е")
        .includes(query.toLowerCase().trim().replaceAll("ё", "е")),
  );
  const m = matches.find((x) => x.id === choice) ?? matches[0];
  return (
    <section className="battleEditor">
      {!quick && (
        <>
          <h2>
            <Swords />
            {b ? "Изменить бой" : "Новое событие"}
          </h2>
          {!b && (
            <label>
              Тип события
              <select
                name="mode"
                value="battle"
                onChange={(e) => switchMode?.(e.target.value as Spec["mode"])}
              >
                <option value="check">Проверка</option>

                <option value="story">Сюжетный выбор</option>
                <option value="battle">Бой</option>
              </select>
            </label>
          )}
          <label>
            Название боя
            <input
              maxLength={100}
              value={title}
              onChange={(e) => name(e.target.value)}
              placeholder="Засада на мосту"
            />
          </label>
          {live ? (
            <p>
              {gate.location || "Вне локации"} · Перемещение недоступно до
              окончания боя
            </p>
          ) : (
            <Location
              value={gate.location}
              change={(location) => change({ ...gate, location })}
            />
          )}
          <div className="encounterHead">
            <h3>Противники · {monsters.length} / 50</h3>
            <button
              type="button"
              className="secondary"
              disabled={monsters.length >= 50}
              onClick={() => {
                count(1);
                filter("");
                choose("goblin");
                picker.current?.showModal();
                picker.current?.scrollTo(0, 0);
              }}
            >
              <Plus />
              Добавить монстра
            </button>
          </div>
          {!monsters.length && (
            <p>Выберите противников из бестиария или подключённых наборов.</p>
          )}
          {[...new Set(monsters)].map((id) => {
            const enemy = book.find((x) => x.id === id);
            const instances = kept.filter((f) => f.monster === id);
            const title = enemy?.name ?? instances[0]?.name ?? "Противник";
            const qty = monsters.filter((x) => x === id).length;
            return (
              <div key={id} className="enemyRow">
                <Icon item={{ kind: "monster", icon: enemy?.icon }} />
                <div>
                  <b>{title}</b>
                  {enemy && (
                    <small>
                      КД {enemy.ac} · {enemy.hp} ОЗ · ПО {enemy.cr}
                    </small>
                  )}
                </div>
                <div
                  className="counter"
                  role="group"
                  aria-label={"Количество · " + title}
                >
                  <button
                    type="button"
                    aria-label={"Уменьшить · " + title}
                    onClick={() => adjust(id, -1)}
                  >
                    <Minus />
                  </button>
                  <output>{qty}</output>
                  <button
                    type="button"
                    aria-label={"Увеличить · " + title}
                    disabled={monsters.length >= 50}
                    onClick={() => adjust(id, 1)}
                  >
                    <Plus />
                  </button>
                </div>
                {instances.length > 0 && (
                  <details>
                    <summary>В бою · {instances.length}</summary>
                    {instances.map((f) => (
                      <div key={f.id} className="entry">
                        {f.name} · {f.hp}/{f.max} ОЗ
                        <button
                          type="button"
                          onClick={() => keep(kept.filter((x) => x !== f))}
                        >
                          Убрать
                        </button>
                      </div>
                    ))}
                  </details>
                )}
              </div>
            );
          })}
          <dialog
            className="monsterPicker"
            ref={picker}
            aria-label="Добавить монстра"
            onClick={(e) => {
              if (e.target === e.currentTarget) picker.current?.close();
            }}
          >
            <div className="pickerInner">
              <div className="encounterHead">
                <h2>
                  <BookOpen />
                  Бестиарий · {book.length}
                </h2>
                <button
                  type="button"
                  aria-label="Закрыть бестиарий"
                  onClick={() => picker.current?.close()}
                >
                  <X />
                </button>
              </div>
              <label>
                Найти противника
                <input
                  type="search"
                  value={query}
                  onChange={(e) => filter(e.target.value)}
                  placeholder="Гоблин, волк, dragon"
                />
              </label>
              {m ? (
                <>
                  <select
                    aria-label="Противник"
                    value={m.id}
                    onChange={(e) => choose(e.target.value)}
                  >
                    {matches.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name} · ПО {x.cr}
                      </option>
                    ))}
                  </select>
                  <Template m={m} />
                  <div className="row">
                    <label>
                      Количество
                      <input
                        name="count"
                        type="number"
                        min={1}
                        max={50 - monsters.length}
                        value={amount || ""}
                        onChange={(e) => count(Number(e.target.value))}
                      />
                    </label>
                    <button
                      disabled={
                        !Number.isInteger(amount) ||
                        amount < 1 ||
                        amount + monsters.length > 50
                      }
                      className="primary"
                      type="button"
                      onClick={() => {
                        adjust(m.id, amount);
                        picker.current?.close();
                      }}
                    >
                      <Plus />
                      Добавить в бой
                    </button>
                  </div>
                </>
              ) : (
                <p>Нет совпадений</p>
              )}
            </div>
          </dialog>
          <details className="gates">
            <summary>Участники боя</summary>
            {room.members
              .filter((m) => local(m, gate))
              .map((m) => (
                <label key={m.userId} className="pack-check">
                  <input
                    type="checkbox"
                    checked={!exclude.includes(m.character.id)}
                    onChange={(e) =>
                      excludeSet(
                        e.target.checked
                          ? exclude.filter((id) => id !== m.character.id)
                          : [...exclude, m.character.id],
                      )
                    }
                  />
                  {fullName(m.character)}
                </label>
              ))}
            <p>При запуске попадут только активные герои в сознании.</p>
          </details>
          <label>
            Преимущество на атаки в первом раунде
            <select
              value={opening}
              onChange={(e) => openingSet(e.target.value)}
            >
              <option value="none">Нет</option>
              <option value="heroes">У героев</option>
              <option value="monsters">У монстров</option>
              {!live && (
                <option value="outcome">По итогу предыдущей проверки</option>
              )}
            </select>
          </label>
          {opening === "outcome" && (
            <p>
              Укажите проверку со сложностью в условиях запуска. При успехе
              преимущество получают герои, при провале — противники.
            </p>
          )}
          <MasterNote value={note} change={setNote} />
        </>
      )}
      {!live && (
        <>
          <Gates
            expanded={quick}
            room={room}
            id={b?.id ?? ""}
            value={gate}
            battle
            toggle={automatic}
            change={(v) => {
              if (v.after === "") automatic(false);
              change({ ...gate, ...v });
            }}
            auto={auto}
          />
        </>
      )}
      {b && revision !== b.revision && (
        <p>Состояние боя изменилось. Откройте редактор заново.</p>
      )}
      <div className="row">
        <button
          className="primary"
          disabled={
            !title.trim() ||
            !monsters.length ||
            (!live && auto && !gate.after) ||
            revision !== b?.revision
          }
          onClick={() =>
            send(
              "battle",
              {
                op: b ? "edit" : "save",
                id: b?.id ?? crypto.randomUUID(),
                title,
                monsters,
                opening,
                ...gate,
                note,
                exclude,
                revision,
                keep: kept.map((f) => f.id),
                auto: !live && auto,
              },
              close,
            )
          }
        >
          {quick
            ? "Сохранить условия"
            : b
              ? "Сохранить изменения"
              : "Сохранить бой"}
        </button>
        <button onClick={close}>Закрыть</button>
      </div>
    </section>
  );
}
export function DraftBattle({ room, b, book, send, busy, edit }: Playing) {
  const [excluded, set] = useState<string[]>(b.exclude ?? []);
  const empty =
    !!b.location &&
    !room.members.some((m) => local(m, b) && m.active && !m.dead && m.hp);
  return (
    <div className="planBody">
      <p>
        {[...new Set(b.monsters)]
          .map(
            (id) =>
              (book.find((m) => m.id === id)?.name ?? "Противник") +
              " × " +
              b.monsters.filter((i) => i === id).length,
          )
          .join(" · ")}
      </p>
      {b.auto && (
        <p>
          Автозапуск · {autoLabel(b.outcome)} ·{" "}
          {
            [...room.challenges, ...room.battles].find((c) => c.id === b.after)
              ?.title
          }
        </p>
      )}
      <Missing value={b} room={room} />
      {b.requires &&
        !b.auto &&
        !b.announced &&
        !!unmet(room, b) &&
        (b.either || !unmet(room, { after: b.after, outcome: b.outcome })) && (
          <button
            className="secondary"
            onClick={() =>
              send("battle", { op: "announce", id: b.id, revision: b.revision })
            }
          >
            Открыть заранее
          </button>
        )}
      {b.announced && (
        <p>
          {b.onEntry
            ? "Бой начнётся при входе первого подходящего героя."
            : "Событие видно игрокам. Когда условие выполнено, начните бой."}
        </p>
      )}
      {empty && !b.announced && !b.auto && (
        <p>Нажмите «Начать», чтобы подготовить бой к входу героев.</p>
      )}
      <details className="partySelect">
        <summary>
          Участники ·{" "}
          {
            room.members.filter(
              (m) =>
                local(m, b) &&
                m.active &&
                !m.dead &&
                m.hp &&
                !excluded.includes(m.character.id),
            ).length
          }
        </summary>
        {room.members
          .filter((m) => local(m, b))
          .map((m) => (
            <label key={m.userId} className="pack-check">
              <input
                type="checkbox"
                disabled={!m.hp || m.dead || !m.active}
                checked={
                  !!m.hp &&
                  local(m, b) &&
                  m.active &&
                  !m.dead &&
                  !excluded.includes(m.character.id)
                }
                onChange={(e) =>
                  set(
                    e.target.checked
                      ? excluded.filter((x) => x !== m.character.id)
                      : [...excluded, m.character.id],
                  )
                }
              />
              {fullName(m.character)} · {m.hp} ОЗ {!m.active && " · неактивен"}
            </label>
          ))}
      </details>
      <div className="row">
        {!b.auto && (
          <button
            className="primary"
            disabled={
              busy ||
              (empty
                ? !!b.announced
                : !room.members.some(
                    (m) =>
                      local(m, b) &&
                      m.active &&
                      !m.dead &&
                      m.hp &&
                      !excluded.includes(m.character.id),
                  ))
            }
            onClick={() =>
              send("battle", {
                op: "start",
                id: b.id,
                revision: b.revision,
                exclude: excluded,
              })
            }
          >
            <Play />
            Начать
          </button>
        )}
        {b.announced ? (
          <button
            onClick={() =>
              send("battle", { op: "withdraw", id: b.id, revision: b.revision })
            }
          >
            Вернуть в планы
          </button>
        ) : (
          <button onClick={() => edit(b)}>Изменить бой</button>
        )}
        <button
          onClick={() =>
            send("battle", { op: "cancel", id: b.id, revision: b.revision })
          }
        >
          Отменить
        </button>
      </div>
    </div>
  );
}
function digital(e: React.FormEvent<HTMLFormElement>) {
  return (
    (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
    "digital"
  );
}
function Turn({ room, b, uid, send, book, favorites }: Playing) {
  const actor = b.fighters[b.index],
    master = room.role === "master",
    mine = actor.user === uid,
    control = actor.monster ? master : mine;
  const run = (op: string, data = {}) =>
    send("battle", { id: b.id, revision: b.revision, op, ...data });
  const req = b.request,
    targets = b.fighters.filter(
      (f) =>
        !f.dead &&
        !f.ethereal &&
        !actor.ethereal &&
        !!f.monster !== !!actor.monster,
    );
  const choices = actor.attacks
    .map((a, i) => ({ ...a, i }))
    .filter((a) => canAttack(b, a));
  const [aim, aimAt] = useState(targets[0]?.id),
    [weapon, chooseWeapon] = useState(choices[0]?.i);
  const [thrown, setThrown] = useState(false);
  const rush = charges[actor.monster ?? ""];
  const opening = advantage(b, actor) && !b.turnMode;
  const [mode, set] = useState(
    req?.mode ?? b.turnMode ?? (opening ? "adv" : "normal"),
  );
  const attackMode = req
    ? (req.mode ?? mode)
    : effectiveMode(
        b,
        actor,
        targets.find((t) => t.id === aim),
        mode,
        !thrown && closeAttack(actor.attacks[weapon]?.key),
      );
  const target = b.fighters.find(
    (f) => f.id === (b.pending?.target ?? req?.target),
  );
  const owner = room.members.find((m) => m.character.id === actor.id);
  const spells =
    owner && !actor.gear?.blocked && b.actions.includes("*")
      ? spellbook(owner.character, owner.bag).spells
      : [];
  const [circle, filterCircle] = useState<number>();
  const [key, pick] = useState(req?.spell ?? spells[0]?.id);
  const spell = spells.find((s) => s.id === key);
  const [up, useSlot] = useState(0);
  const slot =
    req?.circle ?? (spell?.level ? Math.max(up, circle ?? 0, spell.level) : 0);
  const casting =
    spell && owner ? spellStats(spell, owner.character, slot) : null;
  const nameOf = (id: string) => b.fighters.find((f) => f.id === id)?.name;
  const distribution =
    b.pending?.darts ?? (req?.spell === "missile" ? req.targets : undefined);
  const area =
    b.pending?.sleep ?? (req?.spell === "sleep" ? req.targets : undefined);
  const potions = b.actions.includes("*")
    ? room.catalog.filter((i) => i.usable && owner?.bag.items[i.id])
    : [];
  const [spellTarget, targetSpell] = useState<string>();
  const [item, select] = useState(potions[0]?.id);
  const selected = room.catalog.find((i) => i.id === (req?.item ?? item));
  const [action, chooseAction] = useState(
    req?.op ??
      (choices.length && targets.length
        ? "attack"
        : spells.length
          ? "cast"
          : "use"),
  );
  const spellTargets =
    spell && mine && action === "cast"
      ? b.fighters.filter(
          (t) =>
            !t.dead &&
            !t.ethereal &&
            (spell.id === "armor"
              ? !!t.user
              : spell.kind === "manual" ||
                !!t.user === (spell.kind === "heal")),
        )
      : [];
  const chosenTarget =
    spellTargets.find((t) => t.id === spellTarget) ?? spellTargets[0];
  const castingMode =
    spell?.kind === "attack" && action === "cast"
      ? (req?.mode ?? effectiveMode(b, actor, chosenTarget, mode, false, false))
      : undefined;
  const shownMode = action === "attack" ? attackMode : castingMode;
  const [generated, fill] = useState({ key: 0, values: [] as number[] });
  const [rolling, setRolling] = useState(false);
  const [issue, warn] = useState("");
  const generate = (formula: string) => (
    <>
      <button
        type="button"
        className="rollPreview"
        disabled={rolling}
        onClick={async () => {
          setRolling(true);
          warn("");
          try {
            const data = await api<{ values: number[] }>("rooms", {
              roomId: room.id,
              action: "previewRoll",
              formula,
            });
            fill({ key: generated.key + 1, values: data.values });
          } catch (e) {
            warn((e as Error).message);
          } finally {
            setRolling(false);
          }
        }}
      >
        <Dices />
        Сгенерировать бросок
      </button>
      {issue && <p role="alert">{issue}</p>}
    </>
  );
  const currentMonster = book.find((m) => m.id === actor.monster);
  const hint = (
    <BonusHint
      monster={currentMonster}
      level={owner?.character.level}
      full={actor.hp === actor.max}
      isMonster={!!actor.monster}
    />
  );
  return (
    <>
      {mine && !req && !b.pending && b.surge && !b.actions.length && (
        <button onClick={() => run("surge")}>
          Всплеск действий · ещё одно действие
        </button>
      )}
      {mine && !req && !b.pending && b.cunning && (
        <details>
          <summary>Хитрое действие</summary>
          <div className="row">
            <button onClick={() => run("cunning", { power: "dash" })}>
              Рывок
            </button>
            <button onClick={() => run("cunning", { power: "disengage" })}>
              Отход
            </button>
            <button
              onClick={() => {
                if (
                  confirm(
                    "Мастер подтвердил успешную Скрытность от противников?",
                  )
                )
                  run("cunning", { power: "hide", confirmed: true });
              }}
            >
              Засада
            </button>
          </div>
        </details>
      )}
      {distribution && (
        <p>
          {splitDarts(distribution)
            .map((x) => nameOf(x.id) + " × " + x.count + " (" + x.count + "к4)")
            .join(" · ")}
        </p>
      )}
      {area && <p>Область сна · {area.map(nameOf).join(", ")}</p>}
      {control &&
        !!actor.hp &&
        !req &&
        !b.pending &&
        b.actions.includes("*") &&
        b.fighters
          .filter((f) => f.sleep)
          .map((f) => (
            <button key={f.id} onClick={() => run("wake", { target: f.id })}>
              Разбудить · {f.name} (действие)
            </button>
          ))}
      {master && (
        <>
          <h3>Ход · {actor.name}</h3>
          <p>
            Атаки · {b.actions.length}{" "}
            {b.bonus && <> · Бонусное действие {hint}</>}
          </p>
        </>
      )}
      {master &&
        actor.user &&
        actor.hp > 0 &&
        !b.pending &&
        b.actions.length > 0 && (
          <label>
            Бросок атаки игрока
            <select
              value={mode}
              onChange={(e) => run("mode", { mode: e.target.value })}
            >
              <option value="normal">Обычный</option>
              <option value="adv">С преимуществом</option>
              <option value="dis">С помехой</option>
            </select>
          </label>
        )}
      {mine &&
        !!actor.hp &&
        !!b.actions.length &&
        shownMode &&
        shownMode !== "normal" &&
        !b.pending && (
          <p>
            {shownMode === "adv" ? "С преимуществом" : "С помехой"} · 2к20
            {shownMode === "dis" &&
              (actor.prone
                ? " · вы лежите"
                : action === "attack" && actor.gear?.attack
                  ? " · снаряжение"
                  : "")}
          </p>
        )}
      {mine &&
        actor.hp > 0 &&
        !req &&
        !b.pending &&
        b.actions.length > 0 &&
        [
          choices.length && targets.length,
          spells.length,
          potions.length,
        ].filter(Boolean).length > 1 && (
          <div className="combatActions">
            {choices.length > 0 && targets.length > 0 && (
              <button
                aria-pressed={action === "attack"}
                onClick={() => chooseAction("attack")}
              >
                Атака
              </button>
            )}
            {spells.length > 0 && (
              <button
                aria-pressed={action === "cast"}
                onClick={() => chooseAction("cast")}
              >
                Магия
              </button>
            )}
            {potions.length > 0 && (
              <button
                aria-pressed={action === "use"}
                onClick={() => chooseAction("use")}
              >
                Предмет
              </button>
            )}
          </div>
        )}
      {mine &&
        !!favorites?.length &&
        !!actor.hp &&
        !req &&
        !b.pending &&
        action === "cast" && (
          <div className="pinnedSpells">
            {spells
              .filter((s) => favorites.includes("spell-" + s.id))
              .map((s) => (
                <button
                  type="button"
                  key={s.id}
                  aria-pressed={s.id === key}
                  onClick={() => {
                    pick(s.id);
                    filterCircle(undefined);
                    useSlot(0);
                  }}
                >
                  ★ {s.name}
                </button>
              ))}
          </div>
        )}
      {currentMonster && master && (
        <details>
          <summary>Карточка противника</summary>
          <Template m={currentMonster} />
        </details>
      )}
      {mine && actor.gear?.blocked && (
        <p>Магия недоступна · нет владения доспехом или щитом.</p>
      )}
      {mine && actor.prone && !!actor.hp && !req && !b.pending && (
        <button onClick={() => run("stand")}>Встать · половина скорости</button>
      )}
      {actor.dead || actor.stable ? (
        <p>Пропуск хода</p>
      ) : !actor.hp ? (
        <>
          {master ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run("death", {
                  roll: Number(new FormData(e.currentTarget).get("death")),
                });
              }}
            >
              <label>
                Спасбросок от смерти · к20
                <input
                  key={generated.key}
                  defaultValue={generated.values[0]}
                  type="number"
                  name="death"
                  min={1}
                  max={20}
                  required
                />
              </label>
              {generate("1к20")}
              <button>Записать спасбросок</button>
            </form>
          ) : (
            <button className="primary" onClick={() => run("resolve")}>
              <Dices />
              Спасбросок от смерти · к20
            </button>
          )}
        </>
      ) : b.pending ? (
        <>
          <p>
            {b.pending.sleep
              ? "Запас ОЗ"
              : b.pending.heal
                ? "Лечение"
                : b.pending.critical
                  ? "Критическое попадание"
                  : "Попадание"}{" "}
            {!area && !distribution && " · " + target?.name} ·{" "}
            {b.pending.formula}
          </p>
          {mine && (
            <button className="primary" onClick={() => run("resolve")}>
              <Dices />
              {b.pending.sleep
                ? "Бросить кости сна"
                : b.pending.heal
                  ? "Рассчитать лечение"
                  : "Рассчитать урон"}
            </button>
          )}
          {master && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run("damage", { rolls: sums(e.currentTarget) });
              }}
            >
              {b.pending.formula.includes("к") && (
                <>
                  <DiceFields
                    key={generated.key}
                    generated={generated.values}
                    labels={
                      b.pending.darts
                        ? splitDarts(b.pending.darts).map(
                            (t) => nameOf(t.id) ?? "",
                          )
                        : undefined
                    }
                    formula={b.pending.formula}
                  />
                  {generate(b.pending.formula)}
                </>
              )}
              <button className="primary">
                {b.pending.sleep
                  ? "Применить сон"
                  : b.pending.heal
                    ? "Вылечить"
                    : "Нанести урон"}
              </button>
            </form>
          )}
        </>
      ) : (
        <>
          {req && (
            <p>
              {master ? "Выбор игрока" : "Бросок в браузере или за столом"} ·{" "}
              {req.op === "cast"
                ? spell?.name
                : req.op === "attack"
                  ? actor.attacks[req.attack!]?.name
                  : req.op === "bonus"
                    ? "Второе дыхание"
                    : selected?.name}{" "}
              {target && "→ " + target.name}
            </p>
          )}
          {mine && req && (
            <button className="primary" onClick={() => run("resolve")}>
              <Dices />
              Выполнить в браузере
            </button>
          )}
          {spell &&
            owner &&
            casting &&
            b.actions.includes("*") &&
            ((mine && !req && action === "cast") ||
              (req?.op === "cast" && master)) && (
              <form
                className="cast"
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  if (
                    mine &&
                    spell.id === "sleep" &&
                    !data.has("spellTarget")
                  ) {
                    warn("Выберите хотя бы одно существо в области сна");
                    return;
                  }
                  if (master)
                    run("cast", {
                      rolls: data.getAll("magicHit").map(Number),
                      roll: Number(data.get("save")),
                    });
                  else
                    run("request", {
                      digital: digital(e),
                      actionType: "cast",
                      spell: key,
                      circle: slot,
                      target: data.get("spellTarget"),
                      targets: data.getAll("spellTarget"),
                      mode,
                    });
                }}
              >
                {mine && (
                  <Circles
                    owner={owner}
                    level={circle}
                    choose={(n) => {
                      filterCircle(n);
                      useSlot(0);
                      if (n !== undefined) {
                        const first =
                          spells.find((s) => s.level === n) ??
                          spells.find((s) => s.level > 0 && s.level < n);
                        if (first) pick(first.id);
                        else filterCircle(undefined);
                      }
                    }}
                  />
                )}
                {mine && (
                  <label>
                    Заклинание
                    <select
                      name="spell"
                      value={key}
                      onChange={(e) => {
                        pick(e.target.value);
                        useSlot(0);
                      }}
                    >
                      {spells
                        .filter(
                          (s) =>
                            circle === undefined ||
                            circle === s.level ||
                            (s.level > 0 && s.level < circle),
                        )
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ·{" "}
                            {s.level ? roman[s.level] + " круг" : "заговор"}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                {mine &&
                  !!spell.level &&
                  limits(owner.character).length > 1 && (
                    <label>
                      Ячейка для применения
                      <select
                        value={slot}
                        onChange={(e) => {
                          filterCircle(undefined);
                          useSlot(+e.target.value);
                        }}
                      >
                        {limits(owner.character)
                          .map((_, i) => i + 1)
                          .filter((n) => n >= spell.level)
                          .map((n) => (
                            <option
                              key={n}
                              value={n}
                              disabled={!slotsLeft(owner.bag, n)}
                            >
                              {roman[n]} круг · {slotsLeft(owner.bag, n)}{" "}
                              осталось
                            </option>
                          ))}
                      </select>
                    </label>
                  )}
                <p>
                  {spell.desc} {casting.formula}{" "}
                  {spell.kind === "attack"
                    ? " · к20" + signed(casting.bonus)
                    : spell.kind === "save"
                      ? " · Сл " + casting.dc
                      : ""}
                </p>
                <SpellDetail s={spell} h={owner.character} />
                {mine && spell.id === "missile" ? (
                  <div className="dartGrid">
                    {Array.from({ length: slot + 2 }, (_, i) => (
                      <label key={i}>
                        Дротик {i + 1}
                        <select name="spellTarget" required>
                          {targets.map((f) => (
                            <option value={f.id} key={f.id}>
                              {f.name} · {f.hp} ОЗ
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                ) : mine && spell.id === "sleep" ? (
                  <fieldset>
                    <legend>Существа в области</legend>
                    {issue && <p role="alert">{issue}</p>}
                    {b.fighters
                      .filter((f) => !f.dead && f.hp && !f.ethereal)
                      .map((f) => {
                        const immune = immuneToSleep(
                          f,
                          room.members.find((m) => m.character.id === f.id)
                            ?.character.race,
                        );
                        return (
                          <label className="pack-check" key={f.id}>
                            <input
                              type="checkbox"
                              name="spellTarget"
                              value={f.id}
                              disabled={immune || !!f.sleep}
                            />
                            {f.name} · {f.hp} ОЗ{" "}
                            {immune ? "· иммунитет" : f.sleep ? "· спит" : ""}
                          </label>
                        );
                      })}
                  </fieldset>
                ) : (
                  mine && (
                    <label>
                      Цель заклинания
                      <select
                        name="spellTarget"
                        required
                        value={chosenTarget?.id ?? ""}
                        onChange={(e) => targetSpell(e.target.value)}
                      >
                        {spellTargets.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )
                )}
                {spell.kind === "attack" &&
                  (mine
                    ? null
                    : Array.from(
                        { length: mode === "normal" ? 1 : 2 },
                        (_, i) => (
                          <label key={i}>
                            Атака к20{" "}
                            {mode === "adv"
                              ? "с преимуществом"
                              : mode === "dis"
                                ? "с помехой"
                                : ""}
                            <input
                              required
                              type="number"
                              key={generated.key}
                              defaultValue={generated.values[i]}
                              name="magicHit"
                              min={1}
                              max={20}
                            />
                          </label>
                        ),
                      ))}
                {master && spell.kind === "save" && (
                  <label>
                    Спасбросок цели · к20 без бонуса
                    <input
                      type="number"
                      key={generated.key}
                      defaultValue={generated.values[0]}
                      name="save"
                      min={1}
                      max={20}
                      required
                    />
                  </label>
                )}
                {spell.kind === "manual" &&
                  spell.id !== "sleep" &&
                  spell.id !== "armor" && (
                    <p>Эффект разыгрывается за столом.</p>
                  )}
                {master && spell.kind === "save" && generate("1к20")}
                {master &&
                  spell.kind === "attack" &&
                  generate(mode === "normal" ? "1к20" : "1к20+1к20")}
                {mine && (
                  <button
                    className="primary"
                    value="digital"
                    disabled={!!spell.level && !slotsLeft(owner.bag, slot)}
                  >
                    <Dices />
                    Применить в браузере
                  </button>
                )}
                <button
                  className={mine ? "physical" : ""}
                  disabled={!!spell.level && !slotsLeft(owner.bag, slot)}
                >
                  {master ? "Применить заклинание" : "Заклинание за столом"}
                </button>
              </form>
            )}
          {((!req && control && (master || action === "attack")) ||
            (req?.op === "attack" && master)) &&
            !!choices.length &&
            !!targets.length && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  if (master)
                    run("attack", {
                      attack: Number(data.get("attack")),
                      charge: data.has("charge"),
                      save: data.get("strSave")
                        ? Number(data.get("strSave"))
                        : undefined,
                      secondSave: data.get("secondSave")
                        ? Number(data.get("secondSave"))
                        : undefined,
                      thrown: data.has("thrown"),
                      target: data.get("target"),
                      mode,
                      rolls: data.getAll("d20").map(Number),
                    });
                  else
                    run("request", {
                      digital: digital(e),
                      actionType: "attack",
                      sneak: data.has("sneak"),
                      target: data.get("target"),
                      attack: Number(data.get("attack")),
                      mode,
                    });
                }}
              >
                {!req && (
                  <>
                    {mine &&
                      owner?.character.classId === "rogue" &&
                      attackMode === "normal" &&
                      room.catalog.some(
                        (i) =>
                          i.id === actor.attacks[weapon]?.key &&
                          ["best", "dex"].includes(i.stat ?? ""),
                      ) && (
                        <label className="pack-check">
                          <input type="checkbox" name="sneak" />
                          Скрытая атака · у цели в 5 фт. есть другой
                          боеспособный враг
                        </label>
                      )}
                    <label>
                      Атака
                      <select
                        name="attack"
                        value={weapon}
                        onChange={(e) => {
                          setThrown(false);
                          chooseWeapon(Number(e.target.value));
                          fill({ key: generated.key + 1, values: [] });
                        }}
                      >
                        {choices.map((a) => (
                          <option key={a.i} value={a.i}>
                            {a.name} {signed(a.bonus)} · {a.formula}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Цель
                      <select
                        name="target"
                        value={aim}
                        onChange={(e) => {
                          aimAt(e.target.value);
                          fill({ key: generated.key + 1, values: [] });
                        }}
                      >
                        {targets.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name} · КД {f.ac}
                          </option>
                        ))}
                      </select>
                    </label>
                    {master &&
                      rush &&
                      actor.attacks[weapon]?.key === rush[1] && (
                        <>
                          <label className="pack-check">
                            <input type="checkbox" name="charge" />
                            Разбег по прямой к цели от{" "}
                            {runningStart(actor.monster!)} фт.
                          </label>
                          <label>
                            Спасбросок Силы при натиске · СЛ {rush[0]}
                            <input
                              name="strSave"
                              type="number"
                              min={1}
                              max={20}
                              placeholder="к20 · бросит сервер"
                            />
                          </label>
                          {targets.find((t) => t.id === aim)?.gear?.blocked && (
                            <label>
                              Второй спасбросок · помеха
                              <input
                                name="secondSave"
                                type="number"
                                min={1}
                                max={20}
                                placeholder="к20 · бросит сервер"
                              />
                            </label>
                          )}
                        </>
                      )}
                    {master &&
                      actor.monster === "gnoll" &&
                      actor.attacks[weapon]?.key === "Spear" && (
                        <label className="pack-check">
                          <input
                            type="checkbox"
                            name="thrown"
                            checked={thrown}
                            onChange={(e) => setThrown(e.target.checked)}
                          />
                          Метнуть копьё
                        </label>
                      )}
                    {master && (
                      <label>
                        Бросок
                        <select
                          disabled={opening}
                          value={mode}
                          onChange={(e) => {
                            set(e.target.value);
                            fill({ key: generated.key + 1, values: [] });
                          }}
                        >
                          <option value="normal">Обычный</option>
                          <option value="adv">С преимуществом</option>
                          <option value="dis">С помехой</option>
                        </select>
                      </label>
                    )}
                  </>
                )}
                {master && (
                  <div key={attackMode} className="pair">
                    {Array.from(
                      { length: attackMode === "normal" ? 1 : 2 },
                      (_, i) => (
                        <label key={i}>
                          к20{" "}
                          {attackMode === "normal"
                            ? ""
                            : attackMode === "adv"
                              ? "· преимущество"
                              : "· помеха"}
                          <input
                            key={generated.key}
                            defaultValue={generated.values[i]}
                            name="d20"
                            type="number"
                            min={1}
                            max={20}
                            required
                          />
                        </label>
                      ),
                    )}
                  </div>
                )}
                {master ? (
                  generate(attackMode === "normal" ? "1к20" : "1к20+1к20")
                ) : (
                  <button value="digital" className="primary">
                    <Dices />
                    Бросить на попадание
                  </button>
                )}
                <button
                  title={
                    master
                      ? undefined
                      : "Бросок за столом, результат запишет мастер"
                  }
                  className={master ? "primary" : "physical"}
                >
                  {master ? "Проверить попадание" : "Атака за столом"}
                </button>
              </form>
            )}
          {action === "use" &&
            mine &&
            !req &&
            b.actions.includes("*") &&
            potions.length > 0 && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run("request", {
                    digital: digital(e),
                    actionType: "use",
                    item,
                    target: new FormData(e.currentTarget).get("to"),
                  });
                }}
              >
                <label>
                  Предмет
                  <select value={item} onChange={(e) => select(e.target.value)}>
                    {potions.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Применить к
                  <select name="to" defaultValue={actor.id}>
                    {b.fighters
                      .filter(
                        (f) =>
                          f.user &&
                          !f.dead &&
                          (selected?.kind === "potion" || f.id === actor.id),
                      )
                      .map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                  </select>
                </label>
                <button value="digital" className="primary">
                  <Dices />
                  Применить в браузере
                </button>
                <button className="physical">Предмет за столом</button>
              </form>
            )}
          {master && req && (req.op === "bonus" || req.op === "use") && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(req.op, {
                  roll: Number(new FormData(e.currentTarget).get("roll")),
                });
              }}
            >
              {req.op === "bonus" ? (
                <label>
                  Второе дыхание · к10
                  <input
                    key={generated.key}
                    defaultValue={generated.values[0]}
                    required
                    name="roll"
                    type="number"
                    min={1}
                    max={10}
                  />
                </label>
              ) : selected?.dice ? (
                <label>
                  Сумма {selected.dice}к4
                  <input
                    key={generated.key}
                    defaultValue={generated.values[0]}
                    name="roll"
                    required
                    type="number"
                    min={selected.dice}
                    max={4 * selected.dice}
                  />
                </label>
              ) : null}
              {req.op === "bonus"
                ? generate("1к10")
                : selected?.dice
                  ? generate(selected.dice + "к4")
                  : null}
              <button>Применить эффект</button>
            </form>
          )}
          {control && !req && (
            <details open={master || !b.actions.length}>
              <summary>Другие действия</summary>
              {b.bonus && (
                <div className="bonusLabel">
                  {mine ? "Второе дыхание" : "Бонусное действие"} {hint}
                </div>
              )}
              {master && actor.monster && currentMonster && (
                <MonsterPowers b={b} m={currentMonster} run={run} />
              )}
              <div className="row">
                {b.bonus && mine && (
                  <button
                    onClick={() =>
                      run("request", { actionType: "bonus", digital: true })
                    }
                  >
                    <Dices />
                    Бросить к10 в браузере
                  </button>
                )}
                {b.bonus && mine && (
                  <button
                    onClick={() => run("request", { actionType: "bonus" })}
                  >
                    Бросок за столом
                  </button>
                )}
                {!!b.actions.length && (
                  <button onClick={() => run("manual")}>
                    Действие за столом
                  </button>
                )}
              </div>
            </details>
          )}
          {req && (master || mine) && (
            <button onClick={() => run("withdraw")}>Отозвать действие</button>
          )}
        </>
      )}
      {mine && !!actor.hp && !b.pending && (
        <button className="finishTurn" onClick={() => run("end")}>
          Завершить ход
        </button>
      )}
    </>
  );
}
export function nextFighter(b: Battle, members: Room["members"]) {
  for (let n = 1; n <= b.fighters.length; n++) {
    const f = b.fighters[(b.index + n) % b.fighters.length];
    if (
      !f.dead &&
      !f.stable &&
      !f.sleep &&
      (f.monster || members.some((m) => m.active && m.character.id === f.id))
    )
      return f;
  }
}

export function LiveBattle(props: Playing) {
  const { room, b, uid, send } = props,
    master = room.role === "master";
  const [confirm, ask] = useState("");
  const [queueOpen, showQueue] = useState(false);
  const run = (op: string, data = {}) =>
    send("battle", { op, id: b.id, revision: b.revision, ...data });
  const actor = b.fighters[b.index];
  const me = b.fighters.find((f) => f.user === uid);
  const next = !master && !b.endsAt && nextFighter(b, room.members);
  function fighterPortrait(id: string) {
    const hero = room.members.find((m) => m.character.id === id)?.character;
    return hero && <Portrait race={hero.race} photo={hero.photo} />;
  }
  const cards = (props.compact && !master && !queueOpen ? [] : b.fighters).map(
    (f, i) => (
      <div
        className={
          "unit " +
          (f.monster ? "foe " : "ally ") +
          (!b.endsAt && i === b.index ? "turn" : "")
        }
        key={f.id}
      >
        {b.fx?.target === f.id && (
          <i
            aria-hidden
            key={b.revision}
            className={"strikeFx " + b.fx.kind + " " + (b.fx.spell ?? "")}
          />
        )}
        <Effect hp={f.hp} />
        <span title={f.die + signed(f.dex)}>{f.initiative}</span>
        <div>
          <strong>
            {f.monster ? (
              <Icon item={{ kind: "monster", icon: f.icon }} />
            ) : (
              fighterPortrait(f.id)
            )}{" "}
            {f.name}
          </strong>
          <small>
            {f.monster ? "Противник" : "Союзник"} · {state(f)} {conditions(f)}{" "}
            {f.user && !room.members.find((m) => m.userId === f.user)?.active
              ? " · Неактивен"
              : ""}
          </small>
          <progress max={f.max} value={f.hp} />
        </div>
        <div>
          {f.hp}/{f.max}
          <small>КД {f.ac}</small>
        </div>
        {master && !b.endsAt && i === b.index && (
          <button
            className="endTurn"
            title="Закончить ход"
            onClick={() => run("end")}
          >
            <SkipForward />
            Закончить ход
          </button>
        )}
        {master && (
          <details>
            <summary>Действия</summary>
            {!b.endsAt && f.reaction && !!f.hp && f.monster && (
              <button onClick={() => run("reaction", { target: f.id })}>
                Реакция
              </button>
            )}
            {!!f.hiddenFrom?.length && (
              <button onClick={() => run("reveal", { target: f.id })}>
                Обнаружен
              </button>
            )}
            <div className="row">
              {[-1, 1].map((n) => (
                <button
                  key={n}
                  disabled={!!b.endsAt || !!b.pending || !b.fighters[i + n]}
                  onClick={() => run("move", { target: f.id, direction: n })}
                >
                  {n < 0 ? "Выше" : "Ниже"}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run("adjust", {
                  target: f.id,
                  delta: Number(new FormData(e.currentTarget).get("delta")),
                });
                e.currentTarget.reset();
              }}
            >
              <label>
                Коррекция ОЗ ±
                <input
                  required
                  type="number"
                  min={-999}
                  max={999}
                  name="delta"
                />
              </label>
              <button>Изменить ОЗ</button>
            </form>
          </details>
        )}
      </div>
    ),
  );
  if (!master)
    return (
      <section className="combat playerTurn">
        <div className="turnHeading">
          <span>Раунд {b.round}</span>
          <span>{b.title}</span>
        </div>
        {b.endsAt ? (
          <BattleClock battle={b} serverTime={room.serverTime} />
        ) : (
          <h2>
            {actor.monster
              ? actor.icon && (
                  <Icon item={{ kind: "monster", icon: actor.icon }} />
                )
              : fighterPortrait(actor.id)}
            {me === actor ? "Ваш ход" : "Ходит " + actor.name}
          </h2>
        )}
        {next && (
          <div className="nextFighter">
            Далее · {next === me ? "вы" : next.name}
          </div>
        )}
        {!props.compact && me && (
          <div className="nextFighter">
            {me.hp}/{me.max} ОЗ · КД {me.ac} {state(me)} {conditions(me)}
          </div>
        )}
        {!b.endsAt && me && (
          <div className="turnBudget">
            {me === actor && !!me.hp && (
              <>
                <span className={b.actions.length ? "on" : ""}>
                  {b.actions.includes("*")
                    ? "Действие ✓"
                    : b.actions.length
                      ? "Атаки × " + b.actions.length
                      : "Действие —"}
                </span>
                <span className={b.bonus || b.cunning ? "on" : ""}>
                  Бонус {b.bonus || b.cunning ? "✓" : "—"}
                </span>
              </>
            )}
            <button
              type="button"
              disabled={!me.reaction || !me.hp || !!me.sleep}
              title="Отметить потраченную реакцию"
              onClick={() => run("reaction", { target: me.id })}
            >
              {me.reaction && me.hp && !me.sleep ? "Реакция ✓" : "Реакция —"}
            </button>
          </div>
        )}
        {b.last && !b.last.startsWith("Начало боя · ") && (
          <p className="combatResult">{b.last}</p>
        )}
        {b.endsAt ? null : me === actor ? (
          <Turn {...props} key={"turn-" + b.id + "-" + b.revision} />
        ) : (
          <p>{me ? "Ожидайте своего хода" : "Вы наблюдаете за боем"}</p>
        )}
        {!!room.events.length && (
          <details>
            <summary>Последние события комнаты</summary>
            {room.events.slice(0, 6).map((e) => (
              <p key={e.id}>{e.text}</p>
            ))}
          </details>
        )}
        {props.compact ? (
          <details onToggle={(e) => showQueue(e.currentTarget.open)}>
            <summary>Очередь ходов · {b.fighters.length}</summary>
            {cards}
          </details>
        ) : (
          <>
            <h3>Очередь ходов</h3>
            {cards}
          </>
        )}
      </section>
    );
  return (
    <section className="combat">
      <h2>
        <Swords />
        {b.title}
      </h2>
      <p>Раунд {b.round}</p>
      {b.endsAt && (
        <>
          <BattleClock battle={b} serverTime={room.serverTime} />
          <button className="primary" onClick={() => run("finish")}>
            Завершить бой сейчас
          </button>
        </>
      )}
      {b.round === 1 && ["heroes", "monsters"].includes(b.opening ?? "") && (
        <p>
          Преимущество на атаки ·{" "}
          {b.opening === "heroes" ? "герои" : "противники"}
        </p>
      )}
      {cards}
      {b.last && !b.last.startsWith("Начало боя · ") && (
        <p className="combatResult">{b.undoLabel ?? b.last}</p>
      )}
      {b.undoLabel && (
        <button className="undoStep" onClick={() => run("undo")}>
          <Undo2 />
          Отменить последнее действие
        </button>
      )}
      {!b.endsAt && <Turn {...props} key={"turn-" + b.id + b.revision} />}
      {master && (
        <div className={confirm === "cancel" ? "row cancelActions" : "row"}>
          {confirm ? (
            <>
              <p>
                {confirm === "cancel"
                  ? "Отменить бой и вернуть потраченные ресурсы?"
                  : "Завершить бой и сохранить последствия?"}
              </p>
              {confirm === "cancel" ? (
                <>
                  <button
                    className="danger"
                    onClick={() => {
                      if (
                        window.confirm(
                          "Удалить бой «" +
                            b.title +
                            "» навсегда? Вернуть его в планы будет нельзя.",
                        )
                      )
                        run("delete");
                    }}
                  >
                    Удалить навсегда
                  </button>
                  <button className="backToPlans" onClick={() => run("reset")}>
                    Вернуть в планы
                  </button>
                </>
              ) : b.endsAt ? (
                <button onClick={() => run("finish")}>Подтвердить</button>
              ) : (
                <>
                  <button
                    onClick={() => run("finish", { resolution: "victory" })}
                  >
                    Победа
                  </button>
                  <button
                    onClick={() => run("finish", { resolution: "defeat" })}
                  >
                    Поражение
                  </button>
                  <button onClick={() => run("finish")}>Без исхода</button>
                </>
              )}
              <button onClick={() => ask("")}>Назад</button>
            </>
          ) : (
            <>
              <button
                disabled={!!b.pending || !!b.request}
                onClick={() => props.edit(b)}
              >
                Изменить бой
              </button>
              {!b.endsAt && (
                <button onClick={() => ask("finish")}>Завершить бой</button>
              )}
              <button onClick={() => ask("cancel")}>Отменить бой</button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
export function useBook(room: Room) {
  const master = room.role === "master";
  const [book, set] = useState<Monster[]>([]),
    [error, fail] = useState(false);
  useEffect(() => {
    if (master)
      fetch("/bestiary.json")
        .then((r) => r.json())
        .then(set)
        .catch(() => fail(true));
  }, [master]);
  return { book: [...room.customMonsters, ...book], error };
}
export function PastBattle({ b }: { b: Battle }) {
  return (
    <section>
      <small>Бой · {b.location || "Вне локации"}</small>
      <h3>{b.title}</h3>
      <p>{b.phase === "done" ? outcomeName(b.resolution) : "Отменён"}</p>
      <p>Раундов · {b.round}</p>
      {b.fighters.map((f) => (
        <p key={f.id}>
          {f.name} · {f.hp}/{f.max} ОЗ {state(f)}
        </p>
      ))}
    </section>
  );
}
