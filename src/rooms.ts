import type { Wallet, Bag, Item, Trade, Pack } from "./equipment";
import type { Character } from "./rules";
export function locationKey(location?: string) {
  return (location ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase("ru");
}
export type PlaceInfo = {
  path: string;
  active: boolean;
  description?: string;
  note?: string;
  after?: string;
  outcome?: string;
};
export const separator = " › ";
export function parentOf(path: string) {
  return path.split(separator).slice(0, -1).join(separator);
}
export function adjacent(from: string, to: string) {
  return (
    from !== to &&
    (parentOf(from) === to ||
      parentOf(to) === from ||
      (!parentOf(from) && !parentOf(to)))
  );
}
export function local(m: { place?: string }, event: { location?: string }) {
  return locationKey(m.place) === locationKey(event.location);
}
export type Member = {
  movedByMaster?: string;
  place?: string;
  dead?: boolean;
  bag: Bag;
  wallet: Wallet;
  userId: string;
  character: Character;
  hp: number;
  active: boolean;
};
export type Application = {
  userId: string;
  character: Character;
  login: string;
};
export type Listing = {
  id: string;
  name: string;
  private: boolean;
  role: "master" | "player" | "public";
  status:
    | "master"
    | "active"
    | "inactive"
    | "guest"
    | "pending"
    | "rejected"
    | "revoked";
  characterId?: string;
};
export type JournalNpc = {
  id: string;
  name: string;
  place: string;
  attitude: string;
  notes: string;
  seed: number;
};
export const conditions = [
  "Отравлен",
  "Благословение",
  "Невидим",
  "Горит",
  "Концентрация",
  "Парализован",
  "Испуган",
  "Ослеплён",
  "Оглушён",
  "Опутан",
] as const;
export type Desk = {
  conditions?: Record<string, string[]>;
  poll?: {
    id: string;
    question: string;
    options: string[];
    counts: number[];
    closed: boolean;
    mine?: number;
  };
  messages?: { id: string; text: string; at: string; to: string }[];
  rolls?: { formula: string; faces: number[]; total: number; at: string }[];
  latest?: string;
};
export type Room = Listing & {
  desk?: Desk;
  journal?: { diary: string; visited: string[]; npcs: JournalNpc[] };
  places?: PlaceInfo[];
  eventNotes?: Record<string, string>;
  pastChecks?: Record<
    string,
    {
      title: string;
      result?: string;
      mode: string;
      options?: string[];
      dc: number | null;
      phase: "done";
    }
  >;
  catalog: Item[];
  customMonsters: import("./battle").Monster[];
  day: number;
  rests: number;
  restBlocked?: boolean;
  restVote?: { id: string; startedBy: string; agree: string[] };
  eventOrder?: string[];
  battles: import("./battle").Battle[];
  challenges: import("./checks").Challenge[];
  potions: { id: string; actor: string; target: string; item: string }[];
  trades: Trade[];
  packs: Omit<Pack, "items">[];
  serverTime: number;
  members: Member[];
  requests: Application[];
  revoked: { userId: string; login: string }[];
  pendingCharacterId?: string;
  sessions: {
    id: string;
    started: string;
    ended: string | null;
    summary: string;
    notes: string;
  }[];
  events: {
    fx?: import("./battle").Battle["fx"];
    notice?: {
      reason?: string;
      from?: string;
      hero: string;
      op: string;
      label: string;
      qty: number;
    };
    id: string;
    at: string;
    text: string;
  }[];
};
export const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const fullName = (h: Character) => h.firstName + " " + h.lastName;
