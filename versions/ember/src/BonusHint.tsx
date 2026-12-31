import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { labels } from "./monsterActions";
import type { Monster } from "./battle";
import "./bonusHint.css";

const descriptions: Record<string, string> = {
  goblin:
    "Ловкий побег. Гоблин может отойти без провоцирования атак или спрятаться.",
  spy: "Хитрое действие. Шпион может совершить рывок, отойти или спрятаться.",
  shadow:
    "Скрытность в тени. В темноте или тусклом свете можно спрятаться с бонусом Скрытности +6.",
  orc: "Агрессивность. Орк может переместиться на расстояние до своей скорости к видимому врагу.",
  magmin:
    "Огненное свечение. Можно зажечь или погасить пламя. Оно даёт яркий свет на 10 футов и тусклый ещё на 10.",
  "phase-spider":
    "Эфирный переход. Паук перемещается с Материального плана на Эфирный или обратно.",
  priest:
    "Божественное превосходство. Потратьте ячейку, чтобы до конца хода добавлять 3к6 урона излучением к попаданиям оружием ближнего боя. За каждый уровень ячейки выше первого добавьте ещё 1к6.",
  "will-o-wisp":
    "Измените радиус света или поглотите жизнь существа с 0 ОЗ в пределах 5 футов. При провале спасброска Телосложения СЛ 10 цель погибает, огонёк восстанавливает 3к6 ОЗ.",
};
function monsterAction(m: Monster) {
  if (m.ability) return labels[m.ability] + ". " + m.features.join(" ");
  if (descriptions[m.id]) return descriptions[m.id];
  if (["gnoll", "giant-hyena"].includes(m.id))
    return "Буйство. Если в свой ход опустили ОЗ цели до 0 атакой ближнего боя, можно переместиться на половину скорости и укусить.";
  if (
    [
      "lion",
      "panther",
      "tiger",
      "saber-toothed-tiger",
      "weretiger-hybrid",
      "weretiger-tiger",
    ].includes(m.id)
  )
    return (
      "Прыжок. После разбега на " +
      (m.id.startsWith("weretiger") ? 15 : 20) +
      " футов по прямой и попадания когтями можно укусить лежащую цель."
    );
  if (
    ["elephant", "triceratops", "gorgon", "mammoth", "warhorse"].includes(m.id)
  )
    return "Натиск. После разбега на 20 футов по прямой и попадания по цели можно атаковать её ещё раз, если она сбита с ног.";
  return (
    m.features.find((x) => /бонусн|bonus action/i.test(x)) ??
    "Условия и эффект определяет мастер по особенностям монстра."
  );
}

export function BonusHint({
  monster,
  isMonster = false,
  level = 1,
  editor = false,
  full = false,
}: {
  monster?: Monster;
  isMonster?: boolean;
  level?: number;
  editor?: boolean;
  full?: boolean;
}) {
  const id = useId(),
    button = useRef<HTMLButtonElement>(null),
    tip = useRef<HTMLDivElement>(null);
  const [mode, set] = useState<"hover" | "pin" | "focus" | null>(null);
  useLayoutEffect(() => {
    if (!mode) return;
    const position = () => {
      if (!button.current || !tip.current) return;
      const rect = button.current.getBoundingClientRect(),
        box = tip.current;
      if (rect.bottom < 0 || rect.top > innerHeight) {
        set(null);
        return;
      }
      const x = Math.max(
        10,
        Math.min(
          innerWidth - box.offsetWidth - 10,
          rect.left + rect.width / 2 - box.offsetWidth / 2,
        ),
      );
      const y =
        rect.top > box.offsetHeight + 12
          ? rect.top - box.offsetHeight - 8
          : Math.min(rect.bottom + 8, innerHeight - box.offsetHeight - 10);
      box.style.left = x + "px";
      box.style.top = Math.max(8, y) + "px";
    };
    position();
    window.addEventListener("resize", position);
    document.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      document.removeEventListener("scroll", position, true);
    };
  }, [mode, monster, level, full]);
  useEffect(() => {
    if (!mode) return;
    const close = () => set(null);
    const outside = (e: Event) => {
      if (
        !button.current?.contains(e.target as Node) &&
        !tip.current?.contains(e.target as Node)
      )
        close();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);

    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape, true);
    };
  }, [mode]);
  return (
    <>
      <button
        ref={button}
        className="bonusHint"
        aria-label="Как работает бонусное действие"
        aria-expanded={!!mode}
        aria-describedby={mode ? id : undefined}
        type="button"
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") set((v) => v ?? "hover");
        }}
        onPointerLeave={() => set((v) => (v === "hover" ? null : v))}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible"))
            set((v) => v ?? "focus");
        }}
        onBlur={() => set(null)}
        onClick={() => set((v) => (v === "pin" ? null : "pin"))}
      >
        ?
      </button>
      {mode &&
        createPortal(
          <div role="tooltip" className="bonusTip" ref={tip} id={id}>
            <strong>
              {isMonster || editor ? "Бонусное действие" : "Второе дыхание"}
            </strong>
            {editor ? (
              "Выберите способность из списка. Её можно применить один раз в свой ход отдельно от основного действия."
            ) : isMonster ? (
              <>
                {monster
                  ? monsterAction(monster)
                  : "Раз в свой ход монстр может использовать особую способность."}
                <br />
                Сервер применяет эффект. Расстояния, освещение и укрытия
                подтверждает мастер.
              </>
            ) : (
              <>
                Воин восстанавливает 1к10 + {level} ОЗ (уровень воина), до
                максимума. Один раз до короткого или длительного отдыха. Кубик
                бросает сервер или мастер записывает бросок за столом.
                {full && (
                  <b>
                    {" "}
                    Сейчас ОЗ полные. Применение потратит способность без
                    лечения.
                  </b>
                )}
              </>
            )}
            {!editor && (
              <small>
                Не расходует основное действие. Если действий больше нет, ход
                переходит дальше.
              </small>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
