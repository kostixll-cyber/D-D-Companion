import { stats, signed } from "./rules";
import { dice } from "./dice";
export type Gate = {
  location?: string;
  outcome?: string;
  after?: string;
  requires?: string;
  either?: boolean;
};
export type Tier = Gate & { threshold: number; item: string; qty: number };
export type Outcome = {
  ends?: boolean;
  consume?: boolean;
  text: string;
  hp: number;
  items: Tier[];
};
export type Spec = Gate &
  import("./skills").Test & {
    auto?: boolean;
    tool?: string;
    consumable?: boolean;
    quantity?: number;
    success?: Outcome;
    failure?: Outcome;
    title: string;
    description: string;
    disadvantage?: boolean;
    stealth?: boolean;
    advantage?: boolean;
    formula: string;
    dc: number | null;
    private: boolean;
    targets: string[];
    options?: string[];
    mode: "story" | "check" | "group" | "individual";
    tiers: Tier[];
  };
export type Participant = {
  id: string;
  userId: string;
  name: string;
  modifier: number;
  ability?: number;
  bonus?: number;
  source?: string;
  advantageReason?: string;
  gearReason?: string;
  faces?: number[][];
  mode?: "normal" | "adv" | "dis";
  rolls?: number[];
  attempts?: number[][];
  order?: number;
  total?: number;
  story?: string;
  delta?: number;
  spent?: {
    waived?: boolean;
    original?: number;
    qty?: number;
    lots?: { event: string; qty: number }[];
    item: string;
    source?: string;
    equipped: boolean;
  };
  passed?: boolean;
};
export type Award = {
  heroId: string;
  item: string;
  qty: number;
};
export type Attempt = {
  token: string;
  participants: Participant[];
  awards: Award[];
  result?: string;
};
export type Challenge = Spec & {
  queued?: boolean;
  free?: boolean;
  attempts?: Attempt[];
  token?: string;
  revision?: number;
  rollStart?: number;
  result?: string;
  closedAt?: number;
  id: string;
  phase: "draft" | "active" | "done" | "cancelled";
  participants: Participant[];
  awards: Award[];
};
export function explain(c: Spec, p: Participant) {
  const fixed = dice(c.formula)?.bonus ?? 0;
  return [
    p.rolls?.join(" + "),
    fixed ? "Формула " + signed(fixed) : "",
    stats[c.stat] + " " + signed(p.ability ?? p.modifier),
    p.bonus ? p.source + " " + signed(p.bonus) : "",
    p.gearReason,
    p.advantageReason,
    p.gearReason || p.advantageReason
      ? p.mode === "normal"
        ? "Преимущество и помеха отменены"
        : p.mode === "adv"
          ? "Преимущество"
          : "Помеха"
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function earned(tiers: Tier[], total: number) {
  return tiers.filter((t) => total >= t.threshold);
}
export function winner(scores: Participant[]) {
  return scores
    .filter((p) => p.total !== undefined)
    .sort((a, b) => b.total! - a.total! || (a.order ?? 0) - (b.order ?? 0))[0];
}
export function partyResult(c: Spec, results: Participant[]) {
  if (c.dc === null || !results.length) return;
  const passed =
    c.mode === "check"
      ? results.filter((p) => p.passed).length * 2 >= results.length
      : winner(results).passed;
  return passed ? "success" : "failure";
}
export function amount(c: Spec) {
  return c.consumable ? (c.quantity ?? 1) : 1;
}
export function spends(c: Spec, passed?: boolean) {
  if (!c.tool || c.consumable === false) return false;
  const branch =
    passed === undefined ? undefined : passed ? c.success : c.failure;
  return branch?.consume ?? !!c.consumable;
}
