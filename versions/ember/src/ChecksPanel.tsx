import { coins, isCoin } from "./equipment";
import {deferred} from "./deferred";
const ScenarioFiles=deferred(()=>import("./ScenarioFiles").then(m=>m.ScenarioFiles))
import { trackDrag, MoveScene } from "./PlaceDrag";
import { CampaignMap } from "./CampaignMap";
import { LocationControls, Party, PlaceForm } from "./Places";
import { parentOf, separator } from "./rooms";
import { MasterNote } from "./Gates";
import { local } from "./rooms";
import { skills, skillIds, testLabel, threats, type Skill } from "./skills";
import { explain } from "./checks";
import { Rewards } from "./Rewards";
import { ItemSelect } from "./Catalog";
import { amount, spends } from "./checks";
import {
  failedOutcome,
  autoLabel,
  Gates,
  Missing,
  Location,
  unmet,
} from "./Gates";
import {
  DraftBattle,
  LiveBattle,
  useBook,
  PastBattle,
  Builder,
} from "./BattlePanel";
import type { Battle } from "./battle";
import { locationKey } from "./rooms";
import {
  MapPin,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  GripVertical,
  Swords,
  Search,
  Waypoints,
  BookOpen,
  Eye,
} from "lucide-react";
import { useRef, useState } from "react";
import {
  Dices,
  Plus,
  Trash2,
  Play,
  ScrollText,
  Undo2,
  Check,
  Gift,
} from "lucide-react";
import { dice } from "./dice";
import { DiceFields, sums } from "./DiceFields";
import {
  partyResult,
  type Challenge,
  type Spec,
  earned,
  winner,
} from "./checks";
import { fullName, type Room } from "./rooms";
import { stats, signed } from "./rules";
import { Icon } from "./ItemArt";
import "./checks.css";
import "./events.css";
type Props = {
  room: Room;
  uid: string;
  send: (
    action: string,
    params: Record<string, unknown>,
    after?: () => void,
  ) => Promise<void>;
};
const defaults: Spec = {
  title: "",
  description: "",
  formula: "1к20",
  stat: 4,
  dc: null,
  private: false,
  targets: [],
  mode: "check",
  tiers: [],
};
const modes = {
  story: "Сюжетный выбор",
  check: "Проверка",
  group: "Проверка",
  individual: "Проверка",
};
function Editor({
  room,
  send,
  draft,
  quick,
  place,
  close,
}: Props & {
  draft?: Challenge;
  quick?: boolean;
  place?: string;
  close: () => void;
}) {
  const [id] = useState(() => draft?.id ?? crypto.randomUUID());
  const [note, setNote] = useState(room.eventNotes?.[id] ?? "");
  const [legacyGroup, setLegacyGroup] = useState(
    draft?.tool && draft.requires !== draft.tool ? draft.requires : undefined,
  );
  function draftRewards(key: "success" | "failure") {
    if (!draft) return;
    const branch = draft[key];
    const legacy = draft.tiers.filter(
      (t) => key === "success" || t.threshold < (draft.dc ?? 1),
    );
    if (!branch && !legacy.length) return;
    return {
      text: "",
      hp: 0,
      ...branch,
      items: [...(branch?.items ?? []), ...legacy].map((t) => ({
        ...t,
        threshold: Math.min(20, Math.max(1, t.threshold || 1)),
      })),
    };
  }
  const [s, update] = useState<Spec>(
    draft
      ? {
          ...draft,
          tiers: [],
          dc: draft.dc ?? (draft.tiers.length ? 1 : null),
          success: draftRewards("success"),
          failure: draftRewards("failure"),
          ...(!draft.consumable &&
          (draft.success?.consume || draft.failure?.consume)
            ? {
                success: draftRewards("success") ?? {
                  text: "",
                  hp: 0,
                  consume: false,
                  items: [],
                },
                failure: draftRewards("failure") ?? {
                  text: "",
                  hp: 0,
                  consume: false,
                  items: [],
                },
              }
            : {}),
          requires: draft.tool || draft.requires,
          tool: undefined,
          consumable:
            draft.consumable ??
            !!(draft.success?.consume || draft.failure?.consume),
          mode: draft.mode === "story" ? "story" : "check",
        }
      : { ...defaults, location: place },
  );
  const [battle, chooseBattle] = useState(false);
  const [dirty, mark] = useState(!draft);
  function patch(v: Partial<Spec>) {
    mark(true);
    update({ ...s, ...v });
  }
  const conditions = (
    <Gates
      expanded={quick}
      auto={s.auto}
      toggle={(auto) => patch({ auto })}
      room={room}
      id={id}
      value={s}
      change={(v) => {
        if (v.requires !== undefined)
          patch({
            ...v,
            tool: undefined,
            consumable: false,
            quantity: 1,
            success: s.success && { ...s.success, consume: undefined },
            failure: s.failure && { ...s.failure, consume: undefined },
          });
        else patch(v.after === "" ? { ...v, auto: false } : v);
      }}
    >
      {s.mode !== "story" && s.requires && (
        <>
          <label className="pack-check">
            <input
              type="checkbox"
              checked={!!s.consumable}
              onChange={(e) =>
                patch({
                  consumable: e.target.checked,
                  either: false,
                  quantity: s.quantity ?? 1,
                  success: s.success && {
                    ...s.success,
                    consume: undefined,
                  },
                  failure: s.failure && {
                    ...s.failure,
                    consume: undefined,
                  },
                })
              }
            />
            Расходуемый
          </label>
          {s.consumable && (
            <label>
              Количество
              <input
                name="requiredQty"
                type="number"
                min={1}
                max={999}
                required
                value={s.quantity === 0 ? "" : (s.quantity ?? 1)}
                onChange={(e) => patch({ quantity: Number(e.target.value) })}
              />
            </label>
          )}
          <p>
            {s.consumable
              ? "Каждому участнику нужно указанное количество. По умолчанию оно списывается при любом исходе."
              : "Для попытки нужна одна вещь в рюкзаке героя. Она останется у него."}
          </p>
        </>
      )}
      {legacyGroup && (
        <ItemSelect
          optional
          label="Дополнительное условие группы"
          catalog={room.catalog}
          value={legacyGroup}
          onChange={(id) => {
            setLegacyGroup(id);
            mark(true);
          }}
        />
      )}
    </Gates>
  );
  if (battle)
    return (
      <Builder
        room={room}
        send={send}
        close={close}
        initial={s}
        initialNote={note}
        switchMode={(mode) => {
          patch({ mode });
          chooseBattle(false);
        }}
      />
    );
  return (
    <section>
      {!quick && (
        <h2>
          <Dices />
          {draft ? "Черновик" : "Новое событие"}
        </h2>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(
            "check",
            {
              op: "save",
              note,
              revision: draft?.revision,
              id,
              spec:
                legacyGroup && s.requires
                  ? { ...s, requires: legacyGroup, tool: s.requires }
                  : s,
            },
            close,
          );
        }}
      >
        {!quick && (
          <>
            <label>
              Тип события
              <select
                name="mode"
                value={s.mode}
                onChange={(e) =>
                  e.target.value === "battle"
                    ? chooseBattle(true)
                    : patch({ mode: e.target.value as Spec["mode"] })
                }
              >
                {!draft && <option value="battle">Бой</option>}
                {Object.entries(modes)
                  .filter(([v]) => v !== "individual" && v !== "group")
                  .map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Название
              <input
                name="title"
                value={s.title}
                onChange={(e) => patch({ title: e.target.value })}
                required
                maxLength={100}
                placeholder="Обыск лаборатории"
              />
            </label>
            <Location
              value={s.location}
              change={(location) => patch({ location })}
            />

            <label>
              Описание и последствия
              <textarea
                rows={2}
                maxLength={1000}
                value={s.description}
                onChange={(e) => patch({ description: e.target.value })}
              />
            </label>
            <MasterNote
              value={note}
              change={(v) => {
                mark(true);
                setNote(v);
              }}
            />
          </>
        )}
        {(quick || s.mode === "story") && conditions}

        {!quick && (
          <>
            {s.mode === "story" ? (
              <label>
                Варианты решения · по одному в строке
                <textarea
                  rows={4}
                  required
                  placeholder={"Остаться в лесу\nИдти в город"}
                  value={s.options?.join("\n") ?? ""}
                  onChange={(e) =>
                    patch({ options: e.target.value.split("\n") })
                  }
                />
              </label>
            ) : (
              <>
                <label>
                  Вид проверки
                  <select
                    name="testType"
                    value={
                      s.save
                        ? "save"
                        : s.skill === "tools"
                          ? "tools"
                          : s.skill
                            ? "skill"
                            : "ability"
                    }
                    onChange={(e) => {
                      const kind = e.target.value;
                      const id =
                        kind === "skill"
                          ? (skillIds.find((k) => skills[k][1] === s.stat) ??
                            "perception")
                          : undefined;
                      patch({
                        save: kind === "save",
                        threat: undefined,
                        skill: kind === "tools" ? "tools" : id,
                        stat: id
                          ? skills[id][1]
                          : kind === "tools"
                            ? 1
                            : s.stat,
                        stonework: false,
                        stealth: false,
                      });
                    }}
                  >
                    <option value="ability">Характеристика</option>
                    <option value="skill">Навык</option>
                    <option value="save">Спасбросок</option>
                    <option value="tools">Воровские инструменты</option>
                  </select>
                </label>
                {s.save && (
                  <label>
                    Против чего спасбросок
                    <select
                      name="threat"
                      value={s.threat ?? ""}
                      onChange={(e) =>
                        patch({
                          threat: (e.target.value ||
                            undefined) as Spec["threat"],
                        })
                      }
                    >
                      <option value="">Обычный спасбросок</option>
                      {Object.entries(threats).map(([id, name]) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                    </select>
                    {s.threat && (
                      <small>
                        Преимущества от расы и противоядия учитываются для
                        каждого героя отдельно.
                      </small>
                    )}
                  </label>
                )}
                {s.skill === "tools" && (
                  <p>
                    Владение инструментами учитывается в броске. Если нужен сам
                    предмет, выберите его в условиях запуска.
                  </p>
                )}
                {s.skill === "history" && (
                  <label className="pack-check">
                    <input
                      type="checkbox"
                      checked={!!s.stonework}
                      onChange={(e) => patch({ stonework: e.target.checked })}
                    />
                    Происхождение каменной кладки · знание камня дварфов
                  </label>
                )}
                <div className="pair">
                  {s.skill && s.skill !== "tools" ? (
                    <label>
                      Навык
                      <select
                        name="skill"
                        value={s.skill}
                        onChange={(e) => {
                          const skill = e.target.value as Skill;
                          patch({
                            skill,
                            stat: skills[skill][1],
                            stonework: false,
                          });
                        }}
                      >
                        {stats.map((name, i) => {
                          const ids = skillIds.filter(
                            (id) => skills[id][1] === i,
                          );
                          return ids.length ? (
                            <optgroup key={i} label={name}>
                              {ids.map((id) => (
                                <option value={id} key={id}>
                                  {skills[id][0]} · {name.slice(0, 3)}
                                </option>
                              ))}
                            </optgroup>
                          ) : null;
                        })}
                      </select>
                    </label>
                  ) : (
                    <label>
                      Характеристика
                      <select
                        name="stat"
                        value={s.stat}
                        onChange={(e) =>
                          patch({ stat: Number(e.target.value) })
                        }
                      >
                        {stats.map((name, i) => (
                          <option key={name} value={i}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    Сложность
                    <input
                      type="number"
                      min={-999}
                      max={999}
                      name="dc"
                      placeholder="Необязательно"
                      value={s.dc ?? ""}
                      onChange={(e) =>
                        patch({
                          dc: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                    />
                  </label>
                </div>
                <label>
                  Формула броска
                  <input
                    name="formula"
                    value={s.formula}
                    onChange={(e) => patch({ formula: e.target.value })}
                  />
                </label>
                <label className="pack-check">
                  <input
                    type="checkbox"
                    checked={!!s.advantage}
                    onChange={(e) =>
                      patch({
                        advantage: e.target.checked,
                        disadvantage: false,
                      })
                    }
                  />
                  С преимуществом · лучший из двух бросков
                </label>
                <label className="pack-check">
                  <input
                    type="checkbox"
                    checked={!!s.disadvantage}
                    onChange={(e) =>
                      patch({
                        disadvantage: e.target.checked,
                        advantage: false,
                      })
                    }
                  />
                  С помехой · худший из двух бросков
                </label>
                {!s.save && !s.skill && s.stat === 1 && (
                  <label className="pack-check">
                    <input
                      type="checkbox"
                      checked={!!s.stealth}
                      onChange={(e) => patch({ stealth: e.target.checked })}
                    />
                    Скрытность · учитывать шум доспехов
                  </label>
                )}
                <p>
                  {dice(s.formula)
                    ? s.skill === "stealth"
                      ? "Помеха от шумного доспеха учитывается автоматически."
                      : s.skill || s.save
                        ? "Применятся модификатор характеристики и бонус за владение, если он есть."
                        : "К результату добавится модификатор героя."
                    : "Пример формулы — 2к6+1к4+4"}
                </p>
                <div className="row">
                  {[false, true].map((v) => (
                    <button
                      type="button"
                      key={String(v)}
                      aria-pressed={s.private === v}
                      onClick={() => patch({ private: v })}
                    >
                      {v ? "Частная" : "Общая"}
                    </button>
                  ))}
                </div>
                {s.private ? (
                  <p>
                    {s.requires
                      ? "Героя можно назначить после запуска, когда у него появится нужный предмет."
                      : "Перед запуском выберите одного героя по решению за столом."}
                    Остальные увидят проверку.
                  </p>
                ) : (
                  <p>
                    Все активные герои на момент запуска. Для сюжетных условий
                    достаточно успеха половины участников.
                  </p>
                )}

                {!!draft?.tiers.length && (
                  <p>
                    После сохранения общие находки будут выдаваться каждому
                    герою по его результату. Проверьте сложность и списки
                    предметов в обоих исходах.
                  </p>
                )}
                {conditions}
                {(["success", "failure"] as const).map((key) => {
                  const branch = s[key] ?? { text: "", hp: 0, items: [] };
                  const update = (v: Partial<typeof branch>) =>
                    patch({ [key]: { ...branch, ...v } });
                  return (
                    <details key={key} className="gates">
                      <summary>
                        {key === "success" ? "При успехе" : "При провале"}
                      </summary>
                      <p>
                        Укажите сложность проверки. Текст и изменение ОЗ
                        применяются к каждому герою с этим исходом. Предметы
                        выдаются каждому герою с этим исходом.
                      </p>
                      <label className="pack-check">
                        <input
                          type="checkbox"
                          checked={branch.ends !== false}
                          onChange={(e) => update({ ends: e.target.checked })}
                        />
                        Завершает событие
                      </label>
                      {s.requires && s.consumable && s.dc !== null && (
                        <label className="pack-check">
                          <input
                            type="checkbox"
                            checked={branch.consume !== false}
                            onChange={(e) =>
                              update({ consume: e.target.checked })
                            }
                          />
                          Потратить предмет ·{" "}
                          {room.catalog.find((i) => i.id === s.requires)?.name}{" "}
                          × {amount(s)}
                        </label>
                      )}
                      {branch.ends === false && (
                        <p>
                          После подтверждения применятся последствия и откроется
                          следующая попытка.
                        </p>
                      )}
                      <label>
                        Текст после попытки
                        <textarea
                          maxLength={2000}
                          value={branch.text}
                          onChange={(e) => update({ text: e.target.value })}
                        />
                      </label>
                      <label>
                        Изменение ОЗ · минус для урона
                        <input
                          type="number"
                          min={-999}
                          max={999}
                          defaultValue={branch.hp}
                          onChange={(e) =>
                            update({ hp: Number(e.target.value) })
                          }
                        />
                      </label>
                      <h4>Предметы · {branch.items.length}</h4>
                      <p>
                        Герой получает все предметы этого исхода, если его итог
                        с модификаторами не ниже их порога.
                      </p>
                      <Rewards
                        catalog={room.catalog}
                        items={branch.items}
                        change={(items) => update({ items })}
                      />
                    </details>
                  );
                })}
              </>
            )}
          </>
        )}
        <div className="row foot">
          <button
            className="primary"
            disabled={
              (s.mode !== "story" && !dice(s.formula)) ||
              !!(s.auto && !s.after) ||
              !dirty
            }
          >
            {quick ? "Сохранить условия" : "Сохранить черновик"}
          </button>
          <button type="button" onClick={close}>
            Закрыть
          </button>
        </div>
      </form>
    </section>
  );
}
function ready(room: Room, c: Challenge, id: string) {
  const member = room.members.find((m) => m.character.id === id);
  const previous = [...room.challenges, ...room.battles].find(
    (e) => e.id === c.after,
  );
  const bypass =
    c.phase === "draft" &&
    c.either &&
    previous?.phase === "done" &&
    (!c.outcome || ("result" in previous && previous.result === c.outcome));
  const required =
    c.tool ??
    (c.phase === "draft" && c.mode !== "story" ? c.requires : undefined);
  return (
    member?.active &&
    local(member, c) &&
    !member.dead &&
    (bypass || !required || member.bag.items[required] >= amount(c))
  );
}
function Result({ room, c, uid, send }: Props & { c: Challenge }) {
  const master = room.role === "master",
    live = c.phase === "active";

  const [confirm, ask] = useState(false);
  const [keep, toggle] = useState(false);
  const active = c.participants.filter((p) => ready(room, c, p.id));
  const tool = room.catalog.find((i) => i.id === c.tool);
  const pending = c.participants.some((p) => p.total !== undefined);
  const retry = c.success?.ends === false || c.failure?.ends === false;
  const [next, setNext] = useState("");
  const act = (op: string, data = {}) =>
    send("check", { op, id: c.id, revision: c.revision ?? 0, ...data });
  const attempts = c.attempts ?? [];
  const scores = (live ? active : c.participants).filter(
    (p) => p.total !== undefined,
  );
  const outcome = partyResult(c, scores);
  const repeats = outcome && c[outcome]?.ends === false;
  const best = Math.max(...scores.map((p) => p.total!));
  const loot = earned(c.tiers, best);
  const self = c.participants.find((p) => p.userId === uid);
  const personal = live && !master && self;
  const others = c.participants.filter((p) => p !== self);
  const unassigned = live && c.private && !c.participants.length;
  const candidates = room.members.filter(
    (m) => m.character.id !== c.targets[0] && ready(room, c, m.character.id),
  );
  const waiting = live && !c.participants.length;
  const claim =
    unassigned && !master && candidates.find((m) => m.userId === uid);
  return (
    <section className="challenge" id={"event-" + c.id}>
      {!live && (
        <>
          <small>
            {c.location || "Вне локации"} ·{" "}
            {c.phase === "done" ? "Завершено" : "Отменено"} · {modes[c.mode]}
          </small>
          <h2>{c.title}</h2>
        </>
      )}
      {live && c.mode !== "story" && (
        <div className="rollInfo">
          <span>
            {testLabel(c)} · {c.formula}
            {c.advantage && " · С преимуществом"}
            {c.disadvantage && " · С помехой"}
            {c.stealth && " · Скрытность"}
            {personal && " " + signed(personal.modifier)}
          </span>
          {master && c.dc !== null && <span>Сложность {c.dc}</span>}
          {master && !waiting && (
            <span>
              Броски {scores.length} / {active.length}
            </span>
          )}
          {!master && !self && !claim && (
            <span>
              <Eye /> Наблюдение
            </span>
          )}
        </div>
      )}
      {master && live && c.mode !== "story" && !pending && (
        <>
          <label className="pack-check">
            <input
              type="checkbox"
              checked={!!c.advantage}
              onChange={(e) => act("advantage", { enabled: e.target.checked })}
            />
            С преимуществом
          </label>
          <label className="pack-check">
            <input
              type="checkbox"
              checked={!!c.disadvantage}
              onChange={(e) =>
                act("advantage", {
                  enabled: false,
                  disadvantage: e.target.checked,
                })
              }
            />
            С помехой
          </label>
        </>
      )}
      {c.description && <p className="story">{c.description}</p>}
      {tool && (
        <p>
          Нужен предмет · {tool.name} × {amount(c)}
        </p>
      )}
      {claim && (
        <button
          className="primary"
          onClick={() => act("rollSelf", { heroId: claim.character.id })}
        >
          <Dices />
          Пройти проверку
        </button>
      )}
      {waiting && !claim && (
        <p role="status" className="eventReason">
          {!candidates.length
            ? tool
              ? "Ждём, пока у героя появится нужный предмет."
              : "Ожидаем активного героя."
            : master
              ? "Любой подходящий игрок может пройти проверку. Вы также можете назначить героя."
              : "Проверку может пройти герой, выполнивший условия."}
        </p>
      )}
      {attempts.length > 0 && (
        <details key={attempts.length} open={live} className="gates">
          <summary>
            Попытки · {attempts.length} ·{" "}
            {attempts.at(-1)?.result === "success" ? "Успех" : "Провал"}
          </summary>
          {attempts.map((a, i) => (
            <div key={a.token}>
              <b>Попытка {i + 1}</b>
              {a.participants
                .filter((p) => p.total !== undefined)
                .map((p) => (
                  <div key={p.id}>
                    <p>
                      {p.name} · {p.total} · {p.passed ? "Успех" : "Провал"}{" "}
                      {p.delta ? signed(p.delta) + " ОЗ" : ""}
                    </p>
                    <span className="checkMath">{explain(c, p)}</span>
                    {p.story && <p>{p.story}</p>}
                    {p.spent && (
                      <p>
                        Потрачено · {tool?.name} × {p.spent.qty ?? 1}
                      </p>
                    )}
                    {a.awards
                      .filter((x) => x.heroId === p.id)
                      .map((x) => (
                        <p key={x.item}>
                          {isCoin(x.item)
                            ? coins[x.item]
                            : room.catalog.find((i) => i.id === x.item)
                                ?.name}{" "}
                          × {x.qty}
                        </p>
                      ))}
                  </div>
                ))}
            </div>
          ))}
        </details>
      )}
      {live && master && c.private && candidates.length > 0 && (
        <details
          className="partySelect"
          open={unassigned || undefined}
          key={c.targets[0] ?? "waiting"}
        >
          <summary>{unassigned ? "Назначить героя" : "Сменить героя"}</summary>
          <div className="row">
            <select
              aria-label={
                unassigned ? "Кто проходит проверку?" : "Новый исполнитель"
              }
              value={next}
              onChange={(e) => setNext(e.target.value)}
            >
              <option value="">
                {unassigned ? "Выберите героя" : "Выберите другого героя"}
              </option>
              {candidates.map((m) => (
                <option key={m.userId} value={m.character.id}>
                  {fullName(m.character)}
                </option>
              ))}
            </select>
            <button
              disabled={!next || next === c.targets[0] || !ready(room, c, next)}
              onClick={() => act("assign", { heroId: next, discard: pending })}
            >
              {" "}
              {unassigned
                ? "Назначить исполнителя"
                : pending
                  ? "Сбросить бросок и сменить исполнителя"
                  : "Сменить исполнителя"}
            </button>
          </div>
        </details>
      )}
      {c.mode === "story" ? (
        <>
          {live
            ? !waiting && (
                <>
                  <p>Обсудите решение за столом. Мастер зафиксирует выбор.</p>
                  {master ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        send("check", {
                          op: "finish",
                          id: c.id,
                          choice: new FormData(e.currentTarget).get("choice"),
                        });
                      }}
                    >
                      <select
                        aria-label="Решение партии"
                        required
                        name="choice"
                      >
                        <option value="">Выберите решение</option>
                        {c.options?.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                      <button className="primary">Записать решение</button>
                    </form>
                  ) : (
                    <ol className="choices">
                      {c.options?.map((o) => (
                        <li key={o}>{o}</li>
                      ))}
                    </ol>
                  )}
                </>
              )
            : c.phase === "done" && <b>Решение партии · {c.result}</b>}
        </>
      ) : (
        <>
          {!live && (
            <p>
              {testLabel(c)} · {c.formula}
              {c.advantage && " · С преимуществом"}
              {c.disadvantage && " · С помехой"}
              {c.stealth && " · Скрытность"}
              {c.dc !== null && " · Сложность " + c.dc}
            </p>
          )}
          {(personal ? [personal] : c.participants).map((p) => (
            <div key={p.id + attempts.length} className="participant">
              <b>
                {personal
                  ? "Ваш герой · " + p.name
                  : p.name + " · " + signed(p.modifier)}
              </b>
              {p.mode === "dis"
                ? " · С помехой"
                : p.mode === "normal" && c.advantage
                  ? " · Без преимущества"
                  : ""}
              {p.total === undefined && (
                <span className="checkMath">{explain(c, p)}</span>
              )}
              {p.total !== undefined ? (
                <div className="result">
                  {p.attempts && (
                    <div>
                      Два броска ·{" "}
                      {p.attempts.map((v) => v.join(" + ")).join(" или ")}
                    </div>
                  )}
                  <span className="checkMath">{explain(c, p)}</span>Итого{" "}
                  <b>{p.total}</b>{" "}
                  {p.passed === true
                    ? "· Успех"
                    : p.passed === false
                      ? "· Провал"
                      : ""}
                </div>
              ) : (
                live &&
                (!active.includes(p) ? (
                  <p>
                    {tool &&
                    room.members.some(
                      (m) => m.active && !m.dead && m.character.id === p.id,
                    )
                      ? "Не хватает предметов · " +
                        tool.name +
                        " × " +
                        amount(c)
                      : "Неактивен"}
                  </p>
                ) : master ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void send("check", {
                        op: "roll",
                        revision: c.revision ?? 0,
                        id: c.id,
                        heroId: p.id,
                        rolls: sums(e.currentTarget),
                        second: new FormData(e.currentTarget)
                          .getAll("second")
                          .map(Number),
                      });
                    }}
                  >
                    {(p.mode === "adv" || p.mode === "dis") && (
                      <b>Первый бросок</b>
                    )}
                    <DiceFields formula={c.formula} modifier={p.modifier} />
                    {(p.mode === "adv" || p.mode === "dis") && (
                      <>
                        <b>Второй бросок</b>
                        <DiceFields
                          name="second"
                          formula={c.formula}
                          modifier={p.modifier}
                        />
                      </>
                    )}
                    <button className="primary">
                      <Check />
                      Записать бросок
                    </button>
                  </form>
                ) : personal ? (
                  <>
                    <button
                      className="primary"
                      onClick={() => act("rollSelf", { heroId: p.id })}
                    >
                      <Dices />
                      Пройти проверку
                    </button>
                    <small>
                      Или бросьте кости за столом и сообщите результат мастеру.
                    </small>
                  </>
                ) : (
                  <p>Ожидаем бросок героя</p>
                ))
              )}
              {c.phase === "done" && (
                <>
                  {p.spent && (
                    <p>
                      Потрачено · {tool?.name} × {p.spent.qty ?? 1}
                    </p>
                  )}
                  {p.story && <p className="story">{p.story}</p>}
                  {!!p.delta && <strong>{signed(p.delta)} ОЗ</strong>}
                </>
              )}
            </div>
          ))}
          {personal && others.length > 0 && (
            <details className="partySelect">
              <summary>Остальные участники · {others.length}</summary>
              {others.map((p) => (
                <p key={p.id}>
                  {p.name} ·{" "}
                  {p.total ??
                    (active.includes(p) ? "Ожидаем бросок" : "Не участвует")}
                </p>
              ))}
            </details>
          )}
          {master && live && (
            <>
              {!!c.tiers.length && (
                <>
                  <details className="partySelect">
                    <summary>Пороги выдачи · {c.tiers.length}</summary>
                    {c.tiers.map((t, i) => (
                      <p key={i}>
                        {t.threshold}+ ·{" "}
                        {room.catalog.find((v) => v.id === t.item)?.name} ×{" "}
                        {t.qty}
                      </p>
                    ))}
                  </details>
                </>
              )}
              {loot.length > 0 && (
                <p>
                  Общая добыча · {winner(scores).name} · {best}
                </p>
              )}
              {pending && tool && scores.some((p) => spends(c, p.passed)) && (
                <p>
                  Будет списано · {tool.name} × {amount(c)} у каждого героя с
                  этим исходом.
                </p>
              )}
              {pending && (
                <button
                  className="primary"
                  disabled={
                    scores.length !==
                      c.participants.filter(
                        (p) =>
                          p.total !== undefined &&
                          room.members.some(
                            (m) =>
                              m.active && !m.dead && m.character.id === p.id,
                          ),
                      ).length ||
                    !scores.length ||
                    active.some((p) => p.total === undefined)
                  }
                  onClick={() => act("finish")}
                >
                  {repeats
                    ? "Подтвердить попытку"
                    : !c.tiers.length &&
                        !c.success?.items.length &&
                        !c.failure?.items.length
                      ? "Завершить проверку"
                      : "Завершить и выдать находки"}
                </button>
              )}
              {retry && !pending && !c.queued && (
                <button onClick={() => act("close")}>Завершить вручную</button>
              )}
            </>
          )}
          {c.phase === "done" && c.awards.length > 0 && (
            <>
              <h3>
                <Gift /> Находки
              </h3>
              {!c.awards.length && <p>Ничего не найдено</p>}
              {c.awards.map((a) => {
                if (isCoin(a.item))
                  return (
                    <div className="row" key={a.heroId + a.item}>
                      {c.participants.find((p) => p.id === a.heroId)?.name} ·{" "}
                      {coins[a.item]} × {a.qty}
                    </div>
                  );
                const i = room.catalog.find((v) => v.id === a.item)!;
                return (
                  <div className="row" key={a.heroId + a.item}>
                    <Icon item={i} />
                    {c.participants.find((p) => p.id === a.heroId)?.name} ·{" "}
                    {i.name} × {a.qty}
                  </div>
                );
              })}
            </>
          )}
          {c.phase === "done" && c.result && (
            <p>Итог партии · {c.result === "success" ? "Успех" : "Провал"}</p>
          )}
        </>
      )}
      {master &&
        c.phase !== "cancelled" &&
        (!confirm ? (
          <button onClick={() => ask(true)}>
            <Undo2 />
            Отменить событие
          </button>
        ) : (
          <>
            {(c.awards.length > 0 || attempts.some((a) => a.awards.length)) && (
              <label className="pack-check">
                <input
                  type="checkbox"
                  checked={keep}
                  onChange={(e) => toggle(e.target.checked)}
                />
                При конфликте оставить уже использованные или переданные вещи
              </label>
            )}
            <div className="row cancelActions">
              {live ? (
                <>
                  <button
                    className="danger"
                    onClick={() => {
                      if (
                        window.confirm(
                          "Удалить событие «" +
                            c.title +
                            "» навсегда? Вернуть его в планы будет нельзя.",
                        )
                      )
                        act("delete", { keepSpent: keep });
                    }}
                  >
                    Удалить навсегда
                  </button>
                  <button
                    className="backToPlans"
                    onClick={() => act("reset", { keepSpent: keep })}
                  >
                    Вернуть в планы
                  </button>
                </>
              ) : (
                <button
                  className="danger"
                  onClick={() => act("cancel", { keepSpent: keep })}
                >
                  Подтвердить отмену
                </button>
              )}
              <button onClick={() => ask(false)}>Назад</button>
            </div>
          </>
        ))}
    </section>
  );
}
function Prepared({
  c,
  room,
  send,
  edit,
  busy,
}: Props & { c: Challenge; edit: () => void; busy: boolean }) {
  const [to, set] = useState("");
  const later = !!(c.requires || c.tool || c.private || c.location);
  const selected = ready(room, c, to) ? to : "";
  return (
    <div className="planBody">
      {c.mode === "story" ? (
        <p>{c.options?.join(" / ")}</p>
      ) : (
        <>
          <p>
            {testLabel(c)} · {c.formula}
            {c.advantage && " · С преимуществом"}
            {c.disadvantage && " · С помехой"}
            {c.stealth && " · Скрытность"}
            {c.dc !== null && " · Сложность " + c.dc}
          </p>
        </>
      )}
      {c.description && <p className="planDescription">{c.description}</p>}
      <Missing room={room} value={startGate(c)} />
      {c.tool && (
        <p>
          Предмет у активного героя ·{" "}
          {room.catalog.find((i) => i.id === c.tool)?.name} × {amount(c)}
        </p>
      )}
      {later && !c.auto && (
        <p>
          Можно открыть заранее.{" "}
          {c.private
            ? "Первый подходящий игрок может пройти проверку самостоятельно. Или назначьте героя."
            : c.tool || c.requires
              ? "Предмет понадобится для выполнения события."
              : "Герои увидят событие при входе в локацию."}
        </p>
      )}
      {c.private && !c.auto && (
        <label>
          Кто проходит проверку?
          <select value={selected} onChange={(e) => set(e.target.value)}>
            <option value="">Любой подходящий герой</option>
            {room.members
              .filter((m) => local(m, c) && m.active && !m.dead)
              .map((m) => (
                <option
                  key={m.userId}
                  disabled={!ready(room, c, m.character.id)}
                  value={m.character.id}
                >
                  {fullName(m.character)}
                  {!ready(room, c, m.character.id)
                    ? " · не хватает предметов"
                    : ""}
                </option>
              ))}
          </select>
        </label>
      )}
      <div className="row">
        {!c.auto && (
          <button
            className="primary"
            disabled={
              busy ||
              (!later &&
                !room.members.some(
                  (m) =>
                    (!c.private || m.character.id === to) &&
                    ready(room, c, m.character.id),
                ))
            }
            onClick={() =>
              send("check", { op: "start", id: c.id, heroId: selected })
            }
          >
            <Play />
            {c.mode === "story" ? "Начать выбор" : "Начать"}
          </button>
        )}
        <button onClick={edit}>Изменить</button>
        <button onClick={() => send("check", { op: "cancel", id: c.id })}>
          Отменить
        </button>
      </div>
    </div>
  );
}
function startGate(c: Challenge) {
  if (c.tool && c.requires && c.tool !== c.requires) return c;
  return c.either && c.requires ? {} : { after: c.after, outcome: c.outcome };
}
type Scene = Challenge | Battle;
function isOpen(e: Scene) {
  return e.phase === "active" || ("fighters" in e && !!e.announced);
}
function sceneType(e: Scene) {
  if ("fighters" in e) return ["Бой", Swords, "fight"] as const;
  if (e.mode === "story") return ["Выбор", Waypoints, "choice"] as const;
  return ["Проверка", Dices, "test"] as const;
}
function placesOf(events: Scene[]) {
  const map = new Map<
    string,
    { key: string; title: string; events: Scene[] }
  >();
  for (const e of events) {
    const key = locationKey(e.location);
    if (!map.has(key))
      map.set(key, {
        key,
        title: e.location?.trim().replace(/\s+/g, " ") || "Вне локации",
        events: [],
      });
    map.get(key)!.events.push(e);
  }
  return [...map.values()].sort(
    (a, b) =>
      Number(!a.key) - Number(!b.key) ||
      a.title.localeCompare(b.title, "ru", { numeric: true }),
  );
}
function SceneTitle({ event: e }: { event: Scene }) {
  const [title, Symbol, type] = sceneType(e);
  return (
    <div className={"sceneTitle " + type}>
      <span className="sceneIcon">
        <Symbol />
      </span>
      <div>
        <small>
          {title}
          {"private" in e &&
            e.mode !== "story" &&
            (e.private ? " · Частная" : " · Общая")}
        </small>
        <h3>{e.title}</h3>
      </div>
    </div>
  );
}
function Sequence({
  events,
  send,
}: {
  events: (Scene | { id: string; title: string; place: true })[];
  send: Props["send"];
}) {
  const location = events.length && "place" in events[0];

  const move = (from: string, to: string) => {
    if (from !== to && events.some((e) => e.id === from))
      void send(location ? "place" : "orderEvents", {
        ...(location ? { op: "order", path: from } : { from }),
        to,
        previous: events.map((e) => e.id),
      });
  };
  return (
    <div className="sequence">
      <p>
        Перетащите за ручку или используйте стрелки. Условия запуска не
        изменятся.
      </p>
      {events.map((e, i) => (
        <div key={e.id} className="sequenceRow" data-order={e.id}>
          <span
            className="handle"
            onPointerDown={(ev) => {
              const list = ev.currentTarget.closest(".sequence");
              trackDrag(ev, ".sequenceRow", (dest) => {
                if (dest.closest(".sequence") === list)
                  move(e.id, dest.dataset.order!);
              });
            }}
          >
            <GripVertical />
            {i + 1}
          </span>
          {"place" in e ? <strong>{e.title}</strong> : <SceneTitle event={e} />}
          <button
            disabled={!i}
            aria-label={"Выше · " + e.title}
            onClick={() => move(e.id, events[i - 1].id)}
          >
            <ChevronUp />
          </button>
          <button
            disabled={i === events.length - 1}
            aria-label={"Ниже · " + e.title}
            onClick={() => move(e.id, events[i + 1].id)}
          >
            <ChevronDown />
          </button>
        </div>
      ))}
    </div>
  );
}
function LocationOrder({ parent, props }: { parent: string; props: Props }) {
  const [open, set] = useState(false);
  const siblings = (props.room.places ?? []).filter(
    (p) => parentOf(p.path) === parent,
  );
  if (siblings.length < 2) return null;
  return (
    <div className="locationOrder">
      <button aria-pressed={open} onClick={() => set(!open)}>
        <ArrowUpDown />
        {open ? "Готово" : parent ? "Порядок подлокаций" : "Порядок локаций"}
      </button>
      {open && (
        <Sequence
          send={props.send}
          events={siblings.map((p) => ({
            place: true,
            id: p.path,
            title: p.path.split(separator).at(-1)!,
          }))}
        />
      )}
    </div>
  );
}
function Quick({ event, props }: { event: Scene; props: Props }) {
  const [open, set] = useState(false);
  const close = () => set(false);
  return open ? (
    "fighters" in event ? (
      <Builder
        quick
        room={props.room}
        b={event}
        send={props.send}
        close={close}
      />
    ) : (
      <Editor quick {...props} draft={event} close={close} />
    )
  ) : (
    <button className="quickGate" onClick={() => set(true)}>
      Настроить условия
    </button>
  );
}
function SceneCard({
  event,
  state,
  failure,
  children,
}: {
  failure?: string;
  event: Scene;
  state: string;
  children: React.ReactNode;
}) {
  const active = event.phase === "active";
  const running = active && "fighters" in event;
  const [expanded, toggle] = useState(active);
  const tone = failure
    ? "failed"
    : state === "В игре"
      ? "playing"
      : state === "В планах" || state === "Авто"
        ? "available"
        : "waiting";
  return (
    <article
      id={"scene-" + event.id}
      className={
        "scene" + (active ? " current" : "") + (expanded ? "" : " folded")
      }
    >
      {!running && (
        <div className="sceneHead" onClick={() => toggle(!expanded)}>
          <SceneTitle event={event} />
          <span className={"sceneState " + tone}>
            {failure ? "Недоступно" : state}
          </span>
          <button
            type="button"
            className="sceneToggle"
            aria-expanded={expanded}
            aria-label={
              (expanded ? "Свернуть" : "Развернуть") +
              " событие · " +
              event.title
            }
          >
            {expanded ? <ChevronUp /> : <ChevronDown />}
          </button>
        </div>
      )}
      {failure && (
        <p className="gateFailure">
          <strong>Не выполнены условия открытия.</strong> {failure} Измените
          условия запуска.
        </p>
      )}
      {children}
    </article>
  );
}
function Place({
  group,
  children,
  unfold,
  props,
  edit,
  create,
  book,
  query,
  partial,
}: {
  children?: React.ReactNode;
  unfold: number;
  partial: boolean;
  group: ReturnType<typeof placesOf>[number];
  props: Props;
  edit: (id: string) => void;
  create: () => void;
  book: ReturnType<typeof useBook>["book"];
  query: string;
}) {
  const { room, send } = props,
    master = room.role === "master";
  const [fold, setFold] = useState<string | null>(null),
    [sorting, sort] = useState<number | null>(null);
  const live = group.events.filter(isOpen);
  const fighting = room.battles.some(
    (e) => e.phase === "active" && locationKey(e.location) === group.key,
  );
  const checking = room.challenges.some(
    (e) =>
      e.phase === "active" &&
      !e.queued &&
      locationKey(e.location) === group.key,
  );
  const matches = group.events.filter(
    (e) =>
      isOpen(e) ||
      [
        group.title,
        e.title,
        sceneType(e)[0],
        "description" in e ? e.description : "",
      ].some((v) => locationKey(v).includes(query)),
  );
  const info = master
    ? room.places?.find((p) => locationKey(p.path) === group.key)
    : undefined;
  if (
    !children &&
    !matches.length &&
    (!master || partial || !locationKey(group.title).includes(query))
  )
    return null;
  const ordering =
    master && sorting === unfold && !partial && !query && matches.length > 1;
  const stamp = JSON.stringify([query, unfold]);
  const collapsed = fold === stamp;
  return (
    <section
      className={"place" + (live.length ? " occupied" : "")}
      data-place={group.key}
      data-destination={master ? (info?.path ?? "") : undefined}
    >
      <div className="placeHead">
        <button
          className="placeName"
          aria-expanded={!collapsed}
          onClick={() => setFold(collapsed ? null : stamp)}
        >
          <MapPin />
          <span>{group.title}</span>
          <b>{matches.length}</b>
          {collapsed ? <ChevronDown /> : <ChevronUp />}
        </button>
        {master && (
          <div className="placeTools">
            {!partial && !query && matches.length > 1 && (
              <button
                aria-pressed={ordering}
                onClick={() => {
                  sort(ordering ? null : unfold);
                  setFold(null);
                }}
              >
                <ArrowUpDown />
                {ordering ? "Готово" : "Порядок"}
              </button>
            )}
            <button
              aria-label={"Добавить событие · " + group.title}
              title="Добавить событие"
              onClick={() => {
                setFold(null);
                sort(null);
                create();
              }}
            >
              <ScrollText />
              Событие
            </button>
          </div>
        )}
      </div>
      {info && (
        <LocationControls
          p={info}
          props={props}
          collapsed={collapsed}
          expand={() => setFold(null)}
        />
      )}
      {master && <Party room={room} path={info?.path ?? ""} send={send} />}
      {info && !collapsed && <LocationOrder parent={info.path} props={props} />}
      {collapsed && live.length > 0 && (
        <small>Активных событий · {live.length}</small>
      )}
      {!collapsed && ordering && <Sequence events={group.events} send={send} />}
      <div className="placeList" hidden={collapsed || ordering}>
        {matches.map((e) => {
          const battle = "fighters" in e,
            active = e.phase === "active";
          const blocked = unmet(room, battle ? e : startGate(e));
          const waiting = battle
            ? !!e.announced
            : active && !e.participants.length;
          const emptyBattle =
            battle &&
            !!e.location &&
            !room.members.some(
              (m) => local(m, e) && m.active && !m.dead && m.hp,
            );
          const wait = !emptyBattle && (fighting || (battle && checking));
          const params = {
            ...props,
            book,
            busy: wait || !!blocked,
            edit: (b: Battle) => edit(b.id),
          };
          return (
            <SceneCard
              key={e.id + ":" + e.phase}
              failure={
                master && !active && (e.auto || !e.either || !e.requires)
                  ? failedOutcome(room, e)
                  : undefined
              }
              event={e}
              state={
                waiting
                  ? "Ожидание"
                  : active
                    ? "В игре"
                    : e.auto
                      ? "Авто"
                      : blocked
                        ? "Есть условия"
                        : wait
                          ? "Ожидает"
                          : "В планах"
              }
            >
              {master && room.eventNotes?.[e.id] && (
                <p className="privateNote">{room.eventNotes[e.id]}</p>
              )}
              {master &&
                !active &&
                !e.location &&
                !room.members.some(
                  (m) => local(m, e) && m.active && !m.dead,
                ) && (
                  <p className="eventReason">
                    Здесь нет активных героев. Перетащите их сюда или откройте
                    «Перемещение героев».
                  </p>
                )}
              {master && !active && (
                <Quick key={e.revision} event={e} props={props} />
              )}
              {master && !(active && battle) && (
                <MoveScene event={e} room={room} send={send} />
              )}
              {master && !active && !battle && e.auto && (
                <p className="eventReason">
                  Автозапуск · {autoLabel(e.outcome)}
                </p>
              )}
              {master && !active && wait && !blocked && (
                <p className="eventReason">
                  {fighting
                    ? "Сначала завершите бой"
                    : "Сначала завершите активные проверки"}
                </p>
              )}
              {battle ? (
                active ? (
                  <LiveBattle {...params} b={e} />
                ) : master ? (
                  <DraftBattle key={e.revision} {...params} b={e} />
                ) : (
                  <p>
                    {blocked ||
                      (e.onEntry
                        ? "Бой начнётся при входе подходящего героя."
                        : "Условие выполнено. Ждём начала боя.")}
                  </p>
                )
              ) : active ? (
                <Result {...props} c={e} />
              ) : (
                <Prepared
                  {...props}
                  c={e}
                  busy={params.busy}
                  edit={() => edit(e.id)}
                />
              )}
            </SceneCard>
          );
        })}
      </div>
      {children && (
        <div className="subplaces" hidden={collapsed}>
          {children}
        </div>
      )}
    </section>
  );
}
export function Checks(props: Props) {
  const { room } = props,
    master = room.role === "master";
  const { book, error } = useBook(room);
  const fighting = new Set(
    room.battles
      .filter((b) => b.phase === "active")
      .map((b) => locationKey(b.location)),
  );
  const all = [
    ...room.challenges.filter(
      (c) => !fighting.has(locationKey(c.location)) || c.phase !== "active",
    ),
    ...room.battles,
  ];
  const rank = new Map(room.eventOrder?.map((id, i) => [id, i]));
  const pending = all
    .filter((e) => isOpen(e) || (master && e.phase === "draft"))
    .sort(
      (a, b) => (rank.get(a.id) ?? rank.size) - (rank.get(b.id) ?? rank.size),
    );
  const touched = useRef(false);
  const [creating, addPlace] = useState(false);
  const listed = placesOf(pending);
  const groups = master
    ? (room.places ?? []).map((p) => ({
        key: locationKey(p.path),
        title: p.path,
        events: listed.find((g) => g.key === locationKey(p.path))?.events ?? [],
      }))
    : listed;
  if (master) {
    for (const g of listed)
      if (!groups.some((x) => x.key === g.key)) groups.push(g);
    if (
      !groups.some((g) => !g.key) &&
      (room.members.length > 0 || room.places?.length)
    )
      groups.push({ key: "", title: "Вне локации", events: [] });
  }
  const [area, select] = useState<string | null>(null);
  const [query, search] = useState("");
  const [editing, set] = useState(
    master && !pending.length && !room.places?.length ? "new" : "",
  );
  const [place, seed] = useState("");
  const scope = groups.find((g) => g.key === area);
  const active = pending.filter(isOpen);
  const filter = locationKey(query);
  const scoped = (key: string) =>
    !scope ||
    key === scope.key ||
    (!!scope.key && key.startsWith(scope.key + separator));
  const visible = groups
    .map((g) => (scoped(g.key) ? g : { ...g, events: g.events.filter(isOpen) }))
    .filter((g) => g.events.length || (master && scoped(g.key)));
  const [unfold, reveal] = useState(0);
  const byKey = new Map(visible.map((g) => [g.key, g]));
  function parentKey(key: string) {
    const parent = parentOf(key);
    return parent && byKey.has(parent) ? parent : null;
  }
  function branch(group: (typeof visible)[number]): React.ReactNode {
    const nested = visible
      .filter((g) => parentKey(g.key) === group.key)
      .map(branch)
      .filter(Boolean);
    if (
      !nested.length &&
      filter &&
      !locationKey(group.title).includes(filter) &&
      !group.events.some(
        (e) =>
          isOpen(e) ||
          [
            e.title,
            sceneType(e)[0],
            "description" in e ? e.description : "",
          ].some((v) => locationKey(v).includes(filter)),
      )
    )
      return null;
    return (
      <Place
        key={group.key}
        group={group}
        props={props}
        book={book}
        partial={!scoped(group.key)}
        query={filter}
        edit={edit}
        unfold={unfold}
        create={() => edit("new", group.key ? group.title : "")}
      >
        {nested.length ? nested : null}
      </Place>
    );
  }
  function edit(id: string, location = "") {
    if (
      editing &&
      editing !== id &&
      !window.confirm("Закрыть текущий редактор без сохранения?")
    )
      return;
    if (
      editing === "new" &&
      id === "new" &&
      place !== location &&
      touched.current &&
      !window.confirm("Начать новое событие без сохранения текущего?")
    )
      return;
    touched.current = false;
    seed(location);
    set(id);
    requestAnimationFrame(() =>
      document
        .querySelector(".eventEditor")
        ?.scrollIntoView({ block: "start" }),
    );
  }
  function close() {
    touched.current = false;
    set("");
    search("");
    select(null);
  }
  const battle = room.battles.find((e) => e.id === editing);
  return (
    <div
      className={
        "checks atlas " +
        (master ? "gm" : "spectator") +
        (pending.length || groups.length ? "" : " empty")
      }
    >
      <datalist id="locations">
        {(
          room.places?.map((p) => ({ key: p.path, title: p.path })) ??
          placesOf(all)
        )
          .filter((g) => g.key)
          .map((g) => (
            <option key={g.key} value={g.title} />
          ))}
      </datalist>
      {master && (
        <aside className="atlasNav">
          <div className="createPair">
            {editing !== "new" && (
              <button
                className="primary"
                onClick={() => edit("new", scope?.key ? scope.title : "")}
              >
                <Plus />
                Новое событие
              </button>
            )}
            <button className="addRoot" onClick={() => addPlace(!creating)}>
              <Plus />
              Новая локация
            </button>
          </div>
          {groups.length > 0 && (
            <>
              <input
                aria-label="Поиск по планам"
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
                placeholder="Поиск по планам"
              />
              <nav aria-label="Локации">
                <button aria-pressed={!scope} onClick={() => select(null)}>
                  Все локации<b>{pending.length}</b>
                </button>
                {groups.map((g) => (
                  <button
                    key={g.key}
                    aria-pressed={scope === g}
                    onClick={() => select(g.key)}
                  >
                    <span>{g.title}</span>
                    <b>{g.events.length}</b>
                  </button>
                ))}
              </nav>
              <select
                aria-label="Локация планов"
                value={scope ? "g" + scope.key : "all"}
                onChange={(e) =>
                  select(
                    e.target.value === "all" ? null : e.target.value.slice(1),
                  )
                }
              >
                <option value="all">Все локации · {pending.length}</option>
                {groups.map((g) => (
                  <option key={g.key} value={"g" + g.key}>
                    {g.title} · {g.events.length}
                  </option>
                ))}
              </select>
            </>
          )}
          {error && <p>Не удалось загрузить бестиарий</p>}
        </aside>
      )}
      <div className="eventBoard">
        {master && creating && (
          <div className="mapPanel">
            <PlaceForm
              {...props}
              edit={{ parent: "" }}
              close={() => {
                addPlace(false);
                select(null);
                search("");
              }}
            />
          </div>
        )}
        {master && <LocationOrder parent="" props={props} />}

        {master && editing && (
          <div
            className="eventEditor"
            onChangeCapture={() => {
              touched.current = true;
            }}
            key={editing + ":" + place}
          >
            {battle ? (
              <Builder room={room} send={props.send} b={battle} close={close} />
            ) : (
              <Editor
                {...props}
                place={place}
                draft={room.challenges.find((c) => c.id === editing)}
                close={close}
              />
            )}
          </div>
        )}
        {!groups.length && !editing && (
          <section>
            <h2>
              <BookOpen />
              События
            </h2>
            <p>
              {master
                ? "Создайте первое событие и укажите локацию."
                : "Сейчас нет активных событий."}
            </p>
          </section>
        )}
        {master && pending.length > 0 && (
          <div className="boardCount">
            В игре · {active.length}{" "}
            <span>В планах · {pending.length - active.length}</span>
          </div>
        )}
        <div className="placeGroups">
          {visible.filter((g) => parentKey(g.key) === null).map(branch)}
        </div>
        {filter && <p className="noScenes">Событий не найдено</p>}
        {master && (
          <footer className="scenarioTools">
            {" "}
            <ScenarioFiles
              room={room}
              refresh={async () => {
                set("");
                seed("");
                select(null);
                search("");
                addPlace(false);
                reveal((n) => n + 1);
                await props.send("read", {});
              }}
            />
            <CampaignMap
              room={room}
              events={pending}
              jump={(path, id) => {
                select(null);
                search("");
                reveal((n) => n + 1);
                requestAnimationFrame(() => {
                  const card =
                    (id && document.getElementById("scene-" + id)) ||
                    Array.from(
                      document.querySelectorAll<HTMLElement>("[data-place]"),
                    ).find((el) => el.dataset.place === locationKey(path));
                  card?.scrollIntoView({ block: "center", behavior: "smooth" });
                  card?.animate(
                    [
                      { outline: "3px solid #d5abff" },
                      { outline: "3px solid transparent" },
                    ],
                    1600,
                  );
                });
              }}
            />
          </footer>
        )}
      </div>
    </div>
  );
}
export function History(props: Props) {
  const { room } = props;
  const [area, set] = useState("*");
  const history = [...room.challenges, ...room.battles]
    .filter((c) => c.phase === "done" || c.phase === "cancelled")
    .sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0));
  return (
    <div className="pile">
      <section>
        <h2>
          <ScrollText />
          История событий
        </h2>
        {history.length ? (
          <select
            aria-label="Локация истории"
            value={area}
            onChange={(e) => set(e.target.value)}
          >
            <option value="*">Все локации</option>
            {placesOf(history).map((p) => (
              <option key={p.key} value={"g" + p.key}>
                {p.title} · {p.events.length}
              </option>
            ))}
          </select>
        ) : (
          <p>Здесь появятся завершённые и отменённые события.</p>
        )}
      </section>
      {history
        .filter((c) => area === "*" || "g" + locationKey(c.location) === area)
        .map((c) => (
          <div key={c.id}>
            {room.eventNotes?.[c.id] && (
              <p className="privateNote">{room.eventNotes[c.id]}</p>
            )}
            {"fighters" in c ? (
              <PastBattle b={c} />
            ) : (
              <Result {...props} c={c} />
            )}
          </div>
        ))}
    </div>
  );
}
