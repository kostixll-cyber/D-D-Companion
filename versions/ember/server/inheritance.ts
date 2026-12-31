import { randomUUID } from "node:crypto";
import type { Query } from "./accounts.js";
import {
  base,
  starter,
  type Bag,
  type Item,
  type Pack,
} from "../src/equipment.js";
import type { Character } from "../src/rules.js";
import { fullName } from "../src/rooms.js";

// Old bags tracked event rewards but didn't track the remaining starter quantities.
export function originals(hero: Character, bag: Bag) {
  if (!bag.original) {
    bag.original = {};
    for (const [key, n] of Object.entries(starter(hero).items)) {
      const awards = (bag.finds?.[key] ?? []).reduce(
        (sum, x) => sum + x.qty,
        0,
      );
      bag.original[key] = Math.max(
        0,
        Math.min(n, (bag.items[key] ?? 0) - awards),
      );
    }
  }
  return bag.original;
}
export async function collectItems(q: Query, uid: string, hero: Character) {
  const changed: string[] = [];
  for (const row of await q(
    "SELECT room,bag FROM vitality WHERE hero=$1 AND bag IS NOT NULL FOR UPDATE",
    [hero.id],
  )) {
    const bag: Bag = row.bag;
    const stock = originals(hero, bag);
    const items = Object.entries(bag.items)
      .map(([id, count]) => ({ id, qty: count - (stock[id] ?? 0) }))
      .filter((x) => x.qty > 0);
    if (!items.length) continue;
    await q(
      "INSERT INTO party_loot(id,room,sender,hero_name,items) VALUES($1,$2,$3,$4,$5)",
      [randomUUID(), row.room, uid, fullName(hero), JSON.stringify(items)],
    );
    changed.push(row.room);
    await distribute(q, row.room);
  }
  return changed;
}

export async function distribute(q: Query, room: string) {
  const pending = await q("SELECT * FROM party_loot WHERE room=$1 FOR UPDATE", [
    room,
  ]);
  if (!pending.length) return;
  const [r] = await q("SELECT packs FROM rooms WHERE id=$1", [room]);
  const catalog: Item[] = [...base, ...r.packs.flatMap((p: Pack) => p.items)];
  const recipients = await q(
    `SELECT s.player,c.data,v.bag FROM seats s JOIN characters c ON c.id=s.hero JOIN vitality v ON v.hero=s.hero AND v.room=s.room
 WHERE s.room=$1 AND s.state='joined' AND NOT v.dead ORDER BY s.active DESC,s.seen DESC NULLS LAST,s.hero FOR UPDATE OF v`,
    [room],
  );
  for (const entry of pending) {
    const items: { id: string; qty: number }[] = entry.items;
    const recipient = recipients.find(
      (m) =>
        m.player !== entry.sender &&
        items.every((i) => (m.bag?.items[i.id] ?? 0) + i.qty <= 1e9),
    );
    if (!recipient) continue;
    const bag: Bag = (recipient.bag ??= starter(recipient.data));
    originals(recipient.data, bag);
    for (const { id, qty } of items) bag.items[id] = (bag.items[id] ?? 0) + qty;
    const label = items
      .map(
        ({ id, qty }) =>
          (catalog.find((i) => i.id === id)?.name ?? id) + " × " + qty,
      )
      .join(", ");
    await q("UPDATE vitality SET bag=$1 WHERE room=$2 AND hero=$3", [
      JSON.stringify(bag),
      room,
      recipient.data.id,
    ]);
    await q(
      "INSERT INTO room_events(room,id,text,notice) VALUES($1,$2,$3,$4)",
      [
        room,
        entry.id,
        entry.hero_name + " → " + fullName(recipient.data) + " · " + label,
        JSON.stringify({
          op: "inherit",
          hero: recipient.data.id,
          label,
          from: entry.hero_name,
        }),
      ],
    );
    await q("DELETE FROM party_loot WHERE id=$1", [entry.id]);
  }
}
