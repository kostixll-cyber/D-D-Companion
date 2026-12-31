import type { Fighter } from "./battle";
// 2014 SRD undead, sleep, charm and unconsciousness immunities. Swarms are matched by prefix.
const immune = new Set(
  "skeleton minotaur-skeleton warhorse-skeleton mummy mummy-lord specter shadow wight ghost ghoul ghast lich wraith vampire-vampire vampire-bat vampire-mist vampire-spawn will-o-wisp zombie ogre-zombie drow animated-armor flying-sword rug-of-smothering shield-guardian homunculus clay-golem iron-golem stone-golem flesh-golem black-pudding gelatinous-cube gray-ooze ochre-jelly deva doppelganger drider guardian-naga gynosphinx invisible-stalker lemure night-hag planetar solar spirit-naga unicorn air-elemental water-elemental earth-elemental fire-elemental gargoyle androsphinx tarrasque".split(
    " ",
  ),
);
export function immuneToSleep(f: Fighter, race?: string) {
  return (
    race === "elf" ||
    (!!f.monster &&
      (immune.has(f.monster) || f.monster.startsWith("swarm-of-")))
  );
}
export function splitDarts(targets: string[]) {
  const groups = new Map<string, number>();
  for (const id of targets) groups.set(id, (groups.get(id) ?? 0) + 1);
  return [...groups].map(([id, count]) => ({ id, count }));
}
export function missileFormula(ids: string[]) {
  return (
    splitDarts(ids)
      .map((t) => t.count + "к4")
      .join("+") +
    "+" +
    ids.length
  );
}
export function sleepTargets(units: Fighter[], pool: number) {
  const affected: Fighter[] = [];
  for (const f of units
    .filter((f) => !f.dead && f.hp && !f.sleep && !f.ethereal)
    .sort((a, b) => a.hp - b.hp)) {
    if (f.hp > pool) break;
    pool -= f.hp;
    affected.push(f);
  }
  return affected;
}
