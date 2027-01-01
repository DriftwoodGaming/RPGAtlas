/* RPGAtlas — src/shared/state-rules.ts
   What a state (Poison, Haste, Sleep...) means, apart from any battle: who it helps,
   what it makes a fighter do, how a barrier soaks up damage, and what a cure takes
   away. No DOM and no engine state, so battles, menus, the online server, the editor
   and the tests all follow the same rules.

   Every field is optional and does nothing when it is missing, so states made before
   a field existed behave as they always did (and roll no extra dice).
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
import { say } from "./words.js";
/* eslint-disable @typescript-eslint/no-explicit-any */

/** The headings of the built-in states, in the order lists show them. */
export const STATE_GROUPS = [
  "Hurts every turn", "Can't act", "Loses control", "Can't use skills", "Weaker", "Takes more damage",
  "Heals every turn", "Stronger", "Protected", "Magic weapons", "Fighting styles", "When time runs out", "On the road",
];

export type StateLookup = (id: any) => any;

/** Is this a good thing to have? The author can say so; older states are judged by
 *  what they do. A cure for everything leaves good states alone. */
export function isGoodState(d: any): boolean {
  if (!d) return false;
  return typeof d.good === "boolean" ? d.good : Number(d.hpTurn) > 0 || d.motion === "float";
}

// ---- who decides what the fighter does ----

/** "act" = can't act; "foe", "any" and "ally" = attacks by itself: the other side,
 *  anyone, or its own side. */
export type Hold = "act" | "foe" | "any" | "ally";
const RANK: Record<Hold, number> = { foe: 1, any: 2, ally: 3, act: 4 };

export function holdOf(d: any): Hold | null {
  const kind = d && d.restrict;
  return Object.prototype.hasOwnProperty.call(RANK, String(kind)) ? (kind as Hold) : null;
}
/** How often the restriction takes hold, in %. Not set = always. */
export function holdChance(d: any): number {
  return d.restrictChance == null ? 100 : Math.max(0, Math.min(100, Number(d.restrictChance) || 0));
}
/** The state that surely decides this fighter's turn, or null. */
export function sureHold(defs: any[]): any {
  let top: any = null;
  for (const d of defs) {
    const kind = holdOf(d);
    if (kind && holdChance(d) >= 100 && (!top || RANK[kind] > RANK[holdOf(top)!])) top = d;
  }
  return top;
}
/** The state that decides this turn, rolling for those that only sometimes take hold.
 *  Those roll once each; fighters without any roll nothing. */
export function rollHold(defs: any[], rng: () => number): any {
  let top = sureHold(defs);
  for (const d of defs) {
    const kind = holdOf(d), chance = kind ? holdChance(d) : 100;
    if (!kind || chance >= 100) continue;
    if (rng() * 100 < chance && (!top || RANK[kind] > RANK[holdOf(top)!])) top = d;
  }
  return top;
}
/** Whom a fighter attacks when it does not choose for itself. */
export function wildTarget(hold: Hold, foes: any[], friends: any[], rng: () => number): any {
  const pool = hold === "foe" ? foes : hold === "ally" ? friends : foes.concat(friends);
  return pool.length ? pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))] : null;
}

// ---- to hit ----

/** Hit chance from all "Hit chance %" traits, or null without any (always hits).
 *  When every one of them takes away (Blind), they take it from 100. */
export function hitPercent(rows: any[]): number | null {
  if (!rows.length) return null;
  const sum = rows.reduce((n, t) => n + (Number(t.value) || 0), 0);
  return rows.every((t) => Number(t.value) < 0) ? Math.max(0, 100 + sum) : sum;
}

// ---- landing and leaving ----

const idOf = (st: any): number => Number(st && st.id != null ? st.id : st) || 0;

/** Take away the states that a new one replaces (Haste ends Slow). */
export function replaceStates(list: any[], d: any): any[] {
  const out = new Set((Array.isArray(d && d.replaces) ? d.replaces : []).map(Number));
  return out.size ? takeStates(list, (id) => out.has(id) && id !== Number(d.id)) : [];
}
/** Remove every entry whose id passes; returns the entries that went. */
export function takeStates(list: any[], goes: (id: number) => boolean): any[] {
  const gone = list.filter((st) => goes(idOf(st)));
  for (const st of gone) list.splice(list.indexOf(st), 1);
  return gone;
}
/** Put a state on somebody outside a battle, where nothing is rolled. */
export function putState(list: any[], id: number, d: any): void {
  if (list.some((st) => idOf(st) === id)) return;
  replaceStates(list, d);
  list.push({ id, turns: Math.max(1, (d && d.maxTurns) || 3) });
}

/** What the state effect of a skill or item does. */
export type StateOp = "add" | "remove" | "cure" | "dispel";
/** Does it take states away? "cure" ends every bad one, "dispel" every good one. */
export function takesStates(eff: any): boolean {
  return !!eff && (eff.stateOp === "cure" || eff.stateOp === "dispel" || (eff.stateOp === "remove" && !!eff.stateId));
}
/** Which states such a skill or item ends. */
export function endsState(eff: any, defOf: StateLookup): (id: number) => boolean {
  if (eff.stateOp === "remove") return (id) => id === Number(eff.stateId);
  const good = eff.stateOp === "dispel";
  return (id) => { const d = defOf(id); return !!d && !d.stays && isGoodState(d) === good; };
}

// ---- barriers and last chances ----

export interface Loss {
  /** HP left. */
  hp: number;
  /** HP really lost. */
  lost: number;
  /** Damage a barrier took instead. */
  soaked: number;
  /** Barriers that gave way. */
  broken: any[];
  /** The state that kept the fighter up, now used up. */
  saved: any;
}
/** Take `dmg` from somebody with `hp` of `mhp`. Barriers soak it up first; a last
 *  chance (Phoenix Blessing) keeps them standing once. Used-up states leave `list`. */
export function takeLoss(list: any[], defOf: StateLookup, hp: number, mhp: number, dmg: number): Loss {
  const out: Loss = { hp, lost: 0, soaked: 0, broken: [], saved: null };
  let left = Math.max(0, dmg);
  for (const st of list.slice()) {
    const d = defOf(idOf(st)), share = d ? Number(d.absorb) || 0 : 0;
    if (share <= 0 || left <= 0 || typeof st !== "object") continue;
    if (st.left == null) st.left = Math.max(1, Math.floor((mhp * share) / 100));
    const took = Math.min(st.left, left);
    st.left -= took; left -= took; out.soaked += took;
    if (st.left <= 0) { list.splice(list.indexOf(st), 1); out.broken.push(d); }
  }
  out.hp = Math.max(0, hp - left);
  if (hp > 0 && out.hp <= 0) {
    const st = list.find((s) => { const d = defOf(idOf(s)); return d && Number(d.lastStand) > 0; });
    if (st) {
      out.saved = defOf(idOf(st));
      list.splice(list.indexOf(st), 1);
      out.hp = Math.min(mhp, Math.max(1, Math.floor((mhp * Number(out.saved.lastStand)) / 100)));
    }
  }
  out.lost = Math.max(0, hp - out.hp);
  return out;
}

// ---- what is said ----

/** A line about a state: the author's own words ("{name} falls asleep!"), or a plain
 *  one. "add" when it lands, "held" when it decides the turn, "end" when it wears off. */
export function stateLine(d: any, when: "add" | "held" | "end", who: string): string {
  const own = String((d && (when === "add" ? d.msgAdd : when === "held" ? d.msgHeld : d.msgEnd)) || "").trim();
  if (own) return own.split("{name}").join(who);
  const name = String((d && d.name) || "");
  if (when === "end") return say("{who}'s {state} wore off.", { who, state: name });
  if (when === "held") return holdOf(d) === "act" || !d ? say("{who} can't move!", { who }) : say("{who} acts without thinking!", { who });
  if (d.motion === "float") return say("{who} floats off the ground!", { who });
  return d.good === true ? say("{who} gains {state}!", { who, state: name }) : say("{who} is afflicted by {state}!", { who, state: name });
}

/** How a fighter looks while the state is on them (looks only). */
export const STATE_LOOKS: { v: string; l: string }[] = [
  { v: "", l: "No change" }, { v: "float", l: "Floats" }, { v: "shiver", l: "Shivers" }, { v: "sway", l: "Sways" },
  { v: "small", l: "Tiny" }, { v: "big", l: "Huge" }, { v: "ghost", l: "See-through" }, { v: "ice", l: "Made of ice" },
  { v: "stone", l: "Made of stone" }, { v: "glow", l: "Glows in the state's color" },
];

// ---- in plain words ----

export interface StateNames { state: (id: number) => string; element: (key: string) => string; trait: (t: any) => string }
/** What a state does, one short sentence each, for the editor and the Status menu. */
export function stateFacts(d: any, names: StateNames): string[] {
  const out: string[] = [], hp = Number(d.hpTurn) || 0, kind = holdOf(d);
  const some = (n: unknown): number => Math.abs(Number(n) || 0);
  if (hp) out.push(hp < 0 ? say("Loses {n}% HP each turn", { n: some(hp) }) : say("Recovers {n}% HP each turn", { n: some(hp) }));
  if (kind) {
    const often = holdChance(d), what = { act: say("Can't act"), foe: say("Attacks enemies on its own"), any: say("Attacks anyone, friend or foe"), ally: say("Attacks its own side") }[kind];
    if (often > 0) out.push(what + (often < 100 ? " " + say("({n}% of turns)", { n: often }) : ""));
  }
  if (Number(d.absorb) > 0) out.push(say("Soaks up damage worth {n}% of max HP", { n: d.absorb }));
  if (Number(d.lastStand) > 0) out.push(d.lastStand <= 1 ? say("Survives a deadly blow with 1 HP, once") : say("Gets back up with {n}% HP, once", { n: d.lastStand }));
  for (const t of d.traits || []) {
    const s = names.trait(t);
    if (s) out.push(s);
  }
  if (Number(d.spread) > 0) out.push(say("Can spread to friends ({n}% each turn)", { n: d.spread }));
  const end = Number(d.endHp) || 0;
  if (end) out.push(end <= -100 ? say("Falls when the time is up") : end < 0 ? say("Loses {n}% HP when the time is up", { n: some(end) }) : say("Recovers {n}% HP when the time is up", { n: some(end) }));
  if (Number(d.becomes) > 0) out.push(say("Turns into {state}", { state: names.state(Number(d.becomes)) }));
  const melts = (d.endedBy || []).map(names.element);
  if (melts.length) out.push(say("Ended by {what} damage", { what: melts.join(" " + say("or") + " ") }));
  if (Number(d.removeByDamage) >= 100) out.push(say("Ends when hit"));
  else if (Number(d.removeByDamage) > 0) out.push(say("May end when hit"));
  return out;
}
/** "Lasts 2 to 4 turns". */
export function stateLength(d: any): string {
  const steps = Number(d.stepsToRemove) > 0 ? Number(d.stepsToRemove) : 0;
  if (d.forever) return steps ? say("Lasts {n} steps", { n: steps }) : d.removeAtEnd ? say("Lasts the whole battle") : say("Lasts until cured");
  const a = Math.max(1, Number(d.minTurns) || 1), b = Math.max(a, Number(d.maxTurns) || a);
  return (b === 1 ? say("Lasts 1 turn") : say("Lasts {n} turns", { n: a === b ? a : say("{a} to {b}", { a, b }) })) + (steps ? say(", or {n} steps", { n: steps }) : "");
}
