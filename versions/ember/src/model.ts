export const party = [
  {
    id: "torin",
    name: "Торин Железнобород",
    role: "Дварф · Воин",
    hp: 32,
    maxHp: 36,
    ac: 17,
  },
  {
    id: "elira",
    name: "Элира Звездочёт",
    role: "Эльф · Волшебник",
    hp: 18,
    maxHp: 22,
    ac: 12,
  },
  {
    id: "kael",
    name: "Каэль Теневой",
    role: "Человек · Плут",
    hp: 24,
    maxHp: 28,
    ac: 15,
  },
  {
    id: "mira",
    name: "Мира Светлая",
    role: "Человек · Жрец",
    hp: 11,
    maxHp: 25,
    ac: 16,
  },
];
export type State = {
  heroes: typeof party;
  version: number;
  events: { id: string; at: string; text: string; delta: number }[];
};
