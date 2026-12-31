import { coins, isCoin } from "./equipment";
import { useEffect, useState, useRef } from "react";
import { Gift } from "lucide-react";
import type { Room } from "./rooms";
export function LootToast({ room, uid }: { room: Room; uid: string }) {
  const prior = useRef<Room | undefined>(undefined);
  const [flash, highlight] = useState(0);
  const [title, heading] = useState("");
  const [items, set] = useState<string[]>([]);
  useEffect(() => {
    const hero = room.members.find((m) => m.userId === uid)?.character.id;
    if (!hero) return;
    const gained: string[] = [];
    const old = prior.current;
    prior.current = room;
    const self = room.members.find((m) => m.userId === uid)!;
    const before =
      old?.id === room.id
        ? old.members.find((m) => m.character.id === hero)
        : undefined;
    let delta = 0;
    if (before) {
      if (self.movedByMaster && self.movedByMaster !== before.movedByMaster)
        gained.push("Мастер переместил вас · " + (self.place || "Вне локации"));
      if (self.place === before.place)
        for (const p of room.places ?? [])
          if (
            p.active &&
            !old?.places?.some((x) => x.path === p.path && x.active)
          )
            gained.push("Открыта локация · " + p.path);
      if (room.day !== old?.day || room.rests !== old?.rests)
        gained.push(
          room.events.find((e) => /^(Короткий|Длительный) отдых ·/.test(e.text))
            ?.text ?? "Отдых завершён",
        );
      else if (old?.restVote && !room.restVote)
        gained.push("Голосование за отдых отменено");
    }
    const news = gained.length;
    for (const e of [...room.events].reverse()) {
      const n = e.notice,
        k = "notice-" + hero + "-" + e.id;
      if (n?.hero === hero && !localStorage.getItem(k)) {
        gained.push(
          n.op === "inherit"
            ? "Вещи от " + n.from + " · " + n.label
            : (n.op === "grant" ? "Мастер выдал" : "Мастер изъял") +
                " · " +
                n.label +
                " × " +
                n.qty +
                (n.reason ? " — " + n.reason : ""),
        );
        localStorage.setItem(k, "1");
      }
    }
    const updates = gained.length;
    for (const c of room.challenges) {
      if (c.phase === "cancelled") continue;
      for (const attempt of [
        ...(c.attempts ?? []),
        ...(c.phase === "done" ? [c] : []),
      ]) {
        const key = "loot-" + hero + "-" + (attempt.token ?? c.id);
        if (localStorage.getItem(key)) continue;
        const awards = attempt.awards.filter((a) => a.heroId === hero);
        const hp = attempt.participants.find((p) => p.id === hero)?.delta;
        if (hp) {
          if (before && before.place === self.place) {
            delta = hp;
            gained.push(
              c.title +
                " · " +
                (hp > 0
                  ? "Восстановлено " + hp + " ОЗ"
                  : "Получено " + -hp + " урона"),
            );
          }
          localStorage.setItem(key, "1");
        }
        if (awards.length) {
          const reason = attempt.participants.find((p) => p.id === hero)?.story;
          const items = awards.map(
            (a) =>
              (isCoin(a.item)
                ? coins[a.item]
                : (room.catalog.find((i) => i.id === a.item)?.name ?? a.item)) +
              " × " +
              a.qty,
          );
          gained.push(items.join(", ") + (reason ? " — " + reason : ""));
          localStorage.setItem(key, "1");
        }
      }
    }
    if (gained.length) {
      highlight(delta);
      heading(
        delta || news
          ? "События партии"
          : updates === gained.length
            ? "Инвентарь изменён"
            : "Получена добыча",
      );
      set(gained);
    }
  }, [room, uid]);
  useEffect(() => {
    if (items.length) {
      const timer = setTimeout(() => set([]), 8000);
      return () => clearTimeout(timer);
    }
  }, [items]);
  return items.length ? (
    <aside
      key={items.join()}
      role="status"
      className={
        "lootToast " + (flash > 0 ? "rewardHeal" : flash < 0 ? "rewardHit" : "")
      }
    >
      <strong>
        <Gift /> {title}
      </strong>
      <p>{items.join(" · ")}</p>
      <button onClick={() => set([])}>Закрыть</button>
    </aside>
  ) : null;
}
