import type { Member, Room } from "./rooms";

export function heroState(
  member: Member,
  room: Pick<Room, "battles" | "desk">,
) {
  const { character: h, bag } = member;
  const fighter = room.battles
    .find((b) => b.phase === "active" && b.fighters.some((f) => f.id === h.id))
    ?.fighters.find((f) => f.id === h.id);
  const hp = fighter?.hp ?? member.hp;
  const marks = room.desk?.conditions?.[h.id] ?? [];
  const dead = !!(fighter?.dead ?? member.dead);
  const hurt = hp > 0 && hp < h.hp && !dead;
  const asleep = !!fighter?.sleep;
  return {
    dead,
    hurt,
    down: hp <= 0 || asleep,
    poisoned: marks.includes("Отравлен"),
    hidden: marks.includes("Невидим"),
    frozen: marks.includes("Парализован"),
    burning: marks.includes("Горит"),
    blessed: marks.includes("Благословение") || !!fighter?.divine,
    magic: !!bag.mageArmor || marks.includes("Концентрация"),
    until: bag.antitoxinUntil,
    labels: [
      dead
        ? "Погиб"
        : hp <= 0
          ? fighter?.stable
            ? "Стабилен"
            : "Без сознания"
          : hurt
            ? hp * 2 <= h.hp
              ? "Тяжёлое ранение"
              : "Ранение"
            : "",
      !dead && asleep && "Сон",
      !dead && fighter?.prone && "Сбит с ног",
      bag.mageArmor && "Доспехи мага",
      fighter?.divine && "Излучение",
      ...marks,
    ]
      .filter(Boolean)
      .join(" · "),
  };
}
export type HeroState = ReturnType<typeof heroState>;
