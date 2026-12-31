import { explain } from "./checks";
import { DiceStage, type Throw } from "./DiceStage";
import { useState, useEffect, useRef } from "react";
import { Trophy, Skull, Hourglass } from "lucide-react";
import type { Room } from "./rooms";
import type { Battle } from "./battle";
import "./outcome.css";
type Flash = {
  label: string;
  detail: string;
  passed?: boolean;
  total?: number;
  key: number;
};
export function outcomeName(result: Battle["resolution"]) {
  return result === "victory"
    ? "Победа"
    : result === "defeat"
      ? "Поражение"
      : "Бой завершён";
}
export function useOutcomes(uid: string) {
  const [toss, show] = useState<{ data: Throw; key: number }>();
  const prior = useRef<Room | undefined>(undefined);
  useEffect(() => {
    if (!toss) return;
    const id = setTimeout(() => show(undefined), 3000);
    return () => clearTimeout(id);
  }, [toss]);
  const [flash, set] = useState<Flash>();
  const sequence = useRef(0);
  function snapshot(room: Room) {
    const before = prior.current;
    prior.current = room;
    if (before?.id === room.id) {
      const fx = room.events.find(
        (e) => e.fx && !before.events.some((o) => o.id === e.id),
      )?.fx;
      if (fx && (room.role === "master" || room.characterId === fx.target))
        show({ key: ++sequence.current, data: fx });
      for (const live of room.battles.filter((b) => b.phase === "active")) {
        const previous = before.battles.find((x) => x.id === live.id);
        if (
          live?.fx &&
          previous?.id === live.id &&
          live.revision > previous.revision
        )
          show({ key: ++sequence.current, data: live.fx });
      }
      for (const check of room.challenges) {
        const old = before.challenges.find((x) => x.id === check.id);
        if (
          !old ||
          old.phase !== "active" ||
          (check.phase !== "active" && !check.free)
        )
          continue;
        const fresh =
          check.free &&
          (check.attempts?.length ?? 0) > (old.attempts?.length ?? 0)
            ? check.attempts?.at(-1)?.participants
            : undefined;
        for (const p of fresh ?? check.participants) {
          if (
            !p.rolls ||
            old.participants.some((x) => x.id === p.id && x.total !== undefined)
          )
            continue;
          const attempts = p.attempts ?? [p.rolls];
          show({
            key: ++sequence.current,
            data: {
              kind: "roll",
              title: p.name + " · " + check.title,
              formula: check.formula,
              mode: p.mode,
              attempts,
              groups: p.faces,
              total: p.total,
              chosen:
                attempts.length === 2
                  ? attempts.findIndex((a) => a.join() === p.rolls!.join())
                  : undefined,
            },
          });
        }
      }
    }
    for (const b of room.battles) {
      const previous =
        before?.id === room.id
          ? before.battles.find((x) => x.id === b.id && x.phase === "active")
          : undefined;
      if (b.phase !== "active" && !(previous && b.phase === "done")) continue;
      if (previous?.resolution && !b.resolution) set(undefined);
      if (
        b?.resolution &&
        (b.id !== previous?.id || b.resolution !== previous.resolution)
      ) {
        set({
          key: ++sequence.current,
          label: outcomeName(b.resolution),
          detail: b.title,
          passed: b.resolution === "victory",
        });
      }
    }
  }
  function rolled(room: Room, action: string, params: Record<string, unknown>) {
    if (action === "check" && params.op === "rollSelf") {
      const c = room.challenges.find((x) => x.id === params.id);
      const p = (
        c?.free && c.phase === "active"
          ? c.attempts?.at(-1)?.participants
          : c?.participants
      )?.find((x) => x.userId === uid && x.id === params.heroId);
      if (c && p?.total !== undefined)
        set({
          key: ++sequence.current,
          label:
            p.passed === undefined
              ? "Результат броска"
              : p.passed
                ? "Проверка пройдена"
                : "Проверка провалена",
          passed: p.passed,
          total: p.total,
          detail: c.title + " · " + explain(c, p),
        });
    }
    if (action === "battle" && (params.digital || params.op === "resolve")) {
      const b = room.battles.find((x) => x.id === params.id);
      if (b?.rollFeedback && !b.resolution)
        set({ key: ++sequence.current, ...b.rollFeedback, detail: b.title });
    }
  }
  return {
    snapshot,
    rolled,
    effect: (
      <>
        {toss && <DiceStage key={toss.key} data={toss.data} />}
        {flash && (
          <OutcomeCard
            key={flash.key}
            flash={flash}
            afterDice={!!toss}
            clear={set}
          />
        )}
      </>
    ),
  };
}

function OutcomeCard({
  flash,
  afterDice,
  clear,
}: {
  flash: Flash;
  afterDice: boolean;
  clear: (value: undefined) => void;
}) {
  // Keep the original delay when the dice disappear or another roll starts.
  const [delay] = useState(afterDice ? 2600 : 0);
  useEffect(() => {
    const id = setTimeout(() => clear(undefined), delay + 4200);
    return () => clearTimeout(id);
  }, [delay, clear]);
  const Icon = flash.passed ? Trophy : Skull;
  return (
    <div
      className="outcomeStage"
      style={{ "--result-delay": delay + "ms" } as React.CSSProperties}
      role="status"
    >
      <div
        className={
          "outcomeFlash " +
          (flash.passed === undefined
            ? "neutral"
            : flash.passed
              ? "won"
              : "lost")
        }
      >
        <div className="crest">
          {flash.total !== undefined ? (
            <span>{flash.total}</span>
          ) : (
            <Icon size={44} />
          )}
        </div>
        <strong>{flash.label}</strong>
        <small>{flash.detail}</small>
      </div>
    </div>
  );
}

export function BattleClock({
  battle,
  serverTime,
}: {
  battle: Battle;
  serverTime: number;
}) {
  const deadline = battle.endsAt!;
  const [left, tick] = useState(() => Math.max(0, deadline - serverTime));
  useEffect(() => {
    const offset = Date.now() - serverTime;
    const refresh = () => tick(Math.max(0, deadline - Date.now() + offset));
    refresh();
    const interval = setInterval(refresh, 250);
    return () => clearInterval(interval);
  }, [deadline, serverTime]);
  return (
    <div
      className={
        "battleClock " + (battle.resolution === "victory" ? "won" : "lost")
      }
    >
      <strong>{outcomeName(battle.resolution)}</strong>
      <span>
        <Hourglass size={16} />
        {left
          ? "До завершения · " + Math.ceil(left / 1000) + " с"
          : "Завершаем бой…"}
      </span>
      <progress value={left} max={30000} />
    </div>
  );
}
