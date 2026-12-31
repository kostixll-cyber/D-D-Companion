import { base, type Item } from "../src/equipment";
import { defaults, type Look } from "../src/portraitStyle";
import { models, preset, type Material } from "../src/forge";

// The company is a set of visual fittings. Model changes reuse the existing
// equipment records (including the original handedness of each base weapon).
function outfit(
  name: string,
  actor: Partial<Look>,
  armor: string,
  theme: string,
  material: Material,
  weapon: string,
  guard: number,
  shield?: string,
) {
  const item = (id: string, body = false): Item => {
    const source =
      id === "katana" ? "longsword" : id === "roundshield" ? "shield" : id;
    const rarity = body ? "veryRare" : "rare";
    const forge = preset(id, rarity, 0, theme);
    return {
      ...base.find((i) => i.id === source)!,
      name: models[id],
      rarity,
      forge: body ? { ...forge, material, guard } : forge,
    };
  };
  return {
    name,
    look: {
      ...defaults({ race: "human", classId: "fighter" }),
      frame: 1,
      ...actor,
    },
    worn: [item(weapon), item(armor, true), ...(shield ? [item(shield)] : [])],
  };
}
export const company = [
  outfit(
    "Золотой дозор",
    { hair: 4, cloak: 3, locks: 0, build: 1 },
    "halfplate",
    "imperial",
    "gold",
    "glaive",
    1,
  ),
  outfit(
    "Лесная стража",
    { hair: 0, cloak: 2, locks: 0, skin: 0, job: 1, sex: 1 },
    "scale",
    "elf",
    "mithril",
    "katana",
    2,
  ),
  outfit(
    "Северный ветер",
    { hair: 9, cloak: 2, locks: 0, skin: 0, build: 0, job: 1 },
    "ring",
    "celestial",
    "silver",
    "shortbow",
    3,
  ),
  outfit(
    "Красный прилив",
    { hair: 3, cloak: 1, locks: 1, skin: 1, build: 1, beard: 1 },
    "leather",
    "pirate",
    "leather",
    "rapier",
    4,
  ),
  outfit(
    "Серебряная клятва",
    { hair: 2, cloak: 4, locks: 1, skin: 0, sex: 1, build: 1, race: 1 },
    "chainshirt",
    "classic",
    "silver",
    "greatsword",
    1,
  ),
  outfit(
    "Медная гора",
    { hair: 6, cloak: 5, locks: 0, skin: 3, build: 2, beard: 2, race: 2 },
    "splint",
    "dwarf",
    "bronze",
    "battleaxe",
    2,
    "roundshield",
  ),
];
export type Outfit = (typeof company)[number];
