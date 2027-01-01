/* RPGAtlas — src/shared/gear-parts.ts
   Prefixes and suffixes: "Jagged" + "Iron Sword" + "of the Bear". The rules an
   author sets (Database ▸ Prefixes & Suffixes), which part goes on which piece,
   the dice, and the finished piece: an entry like any other in the Database, so
   every menu and every battle can use it as it is.

   Off until the author turns it on. While it is off nothing is rolled and no
   dice are used up. Pure data in, data out. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "./words.js";
import { RA } from "./deps.js";
import { statName } from "./trait-words.js";

export type PartKind = "item" | "weapon" | "armor";
export type PartPlace = "before" | "after";
export const PART_KINDS: PartKind[] = ["weapon", "armor", "item"];
export const PART_PLACES: PartPlace[] = ["before", "after"];

/** One thing a part changes: a stat key, "hp" or "mp" for what an item restores,
 *  or "value:3" for a Custom Value. */
export interface PartRow { stat: string; from: number; to: number; pct?: boolean }
export interface GearPart {
  id: number;
  name: string;
  place: PartPlace;
  /** true = every weapon (armor, item); a list = only these weapon or armor types. */
  fits: { weapon?: true | number[]; armor?: true | number[]; item?: true };
  rows: PartRow[];
  traits?: any[];
  /** How often it comes up beside the others (OFTEN). Absent = common. */
  often?: number;
  /** Only once somebody in the party has this level. */
  level?: number;
  /** Added to the price, in %. */
  price?: number;
  /** Raises the rarity, and with it the color of the name. */
  rarityId?: number;
}
export interface PartRules {
  on: boolean;
  /** Chance in % for each kind and place. */
  chance: Record<PartKind, Record<PartPlace, number>>;
  list: GearPart[];
}
/** What a chest, a drop or a shop line asks for. Absent = the usual chance. */
export type PartChoice = "plain" | "always" | { before?: number; after?: number };
/** A part as it sits on a piece: its id, then the number rolled for each row. */
export type RolledPart = number[];

export const OFTEN = [
  { v: 12, l: "Common" }, { v: 6, l: "Uncommon" }, { v: 3, l: "Rare" }, { v: 1, l: "Very rare" },
];

export const newRules = (): PartRules => ({
  on: false,
  chance: { weapon: { before: 25, after: 25 }, armor: { before: 25, after: 25 }, item: { before: 10, after: 0 } },
  list: [],
});
/** The project's rules, or null while the feature is off. */
export function partRules(proj: any): PartRules | null {
  const r = proj && proj.gearParts;
  return r && r.on && Array.isArray(r.list) ? r : null;
}
export const partById = (rules: PartRules | null, id: any): GearPart | null =>
  (rules && rules.list.find((p) => p && p.id === Number(id))) || null;

// ------------------------------------------------------------ what goes where

const heals = (e: any, stat: string): boolean =>
  stat === "hp" ? !!(Number(e.hp) || Number(e.hpPct) || e.formula) : !!(Number(e.mp) || Number(e.mpPct));

/** Would this line change anything on this piece? */
function rowWorks(kind: PartKind, base: any, r: PartRow): boolean {
  if (String(r.stat).startsWith("value:")) return true;
  const healing = r.stat === "hp" || r.stat === "mp";
  if (kind === "item") return healing && heals(base, r.stat);
  return !healing && (!r.pct || !!Number(base.params && base.params[r.stat]));
}
/** Can this piece have any prefix or suffix at all? */
export const takesParts = (base: any): boolean => !!base && !base.noParts && !base.keyItem;

/** Does the part belong on this piece, and would it do anything there? */
export function partFits(kind: PartKind, base: any, part: GearPart): boolean {
  const fits = part.fits && part.fits[kind];
  if (!fits) return false;
  if (Array.isArray(fits) && !fits.includes(Number(kind === "weapon" ? base.wtypeId : base.atypeId))) return false;
  return (kind !== "item" && !!(part.traits || []).length) || (part.rows || []).some((r) => rowWorks(kind, base, r));
}
export function partsFor(rules: PartRules, kind: PartKind, base: any, place: PartPlace, level = 99): GearPart[] {
  if (!takesParts(base)) return [];
  return rules.list.filter((p) => p && p.name && p.place === place && (Number(p.level) || 1) <= level && partFits(kind, base, p));
}

// ------------------------------------------------------------------- the dice

/** One of them, the common ones more often. */
export function pickPart(list: GearPart[], rng: () => number): GearPart | null {
  const weight = (p: GearPart) => Math.max(0, Number(p.often ?? OFTEN[0].v) || 0);
  let at = rng() * list.reduce((s, p) => s + weight(p), 0);
  return list.find((p) => (at -= weight(p)) < 0) || list[list.length - 1] || null;
}
export function rollPart(part: GearPart, rng: () => number): RolledPart {
  return [part.id, ...(part.rows || []).map((r) => {
    const lo = Math.min(Number(r.from) || 0, Number(r.to) || 0), hi = Math.max(Number(r.from) || 0, Number(r.to) || 0);
    return lo === hi ? lo : lo + Math.floor(rng() * (hi - lo + 1));
  })];
}
/** The parts for one piece that was found, prefix first. [] = it stays plain. */
export function rollParts(rules: PartRules | null, kind: PartKind, base: any, choice: PartChoice | undefined, level: number, rng: () => number): RolledPart[] {
  if (!rules || !base || choice === "plain") return [];
  if (choice && typeof choice === "object") // exactly these, whatever the chances say
    return PART_PLACES.map((place) => partById(rules, choice[place])).filter((p) => p && partFits(kind, base, p)).map((p) => rollPart(p!, rng));
  const out: RolledPart[] = [], can = PART_PLACES.map((place) => partsFor(rules, kind, base, place, level));
  PART_PLACES.forEach((place, i) => {
    const pct = Number(rules.chance && rules.chance[kind] && rules.chance[kind][place]) || 0;
    if (can[i].length && pct > 0 && rng() * 100 < pct) out.push(rollPart(pickPart(can[i], rng)!, rng));
  });
  if (choice === "always" && !out.length) {
    const any = pickPart([...can[0], ...can[1]], rng);
    if (any) out.push(rollPart(any, rng));
  }
  return out;
}

// --------------------------------------------------------- the finished piece

const share = (whole: number, pct: number): number => {
  const by = Math.round((whole * pct) / 100);
  return by || (whole && pct ? Math.sign(whole * pct) : 0); // a bonus is never nothing
};

/** The entry for a piece with these parts, or null if none of them is left. */
export function buildPiece(proj: any, rules: PartRules, kind: PartKind, base: any, rolled: RolledPart[], id: number): any {
  const parts = rolled.map((r) => ({ part: partById(rules, r[0]), r })).filter((x) => x.part) as { part: GearPart; r: RolledPart }[];
  if (!base || !parts.length) return null;
  const e: any = { ...base, id, baseId: base.id };
  if (kind !== "item") e.params = { ...(base.params || {}) };
  const names: Record<PartPlace, string> = { before: "", after: "" };
  let price = 0;
  for (const { part, r } of parts) {
    names[part.place] = part.name.trim();
    price += Number(part.price) || 0;
    (part.rows || []).forEach((row, i) => {
      if (!rowWorks(kind, base, row)) return;
      const v = Number(r[i + 1] ?? row.from) || 0, key = String(row.stat);
      if (key.startsWith("value:")) {
        const at = key.slice(6);
        e.custom = { ...(e.custom || {}), [at]: (Number((e.custom || {})[at]) || 0) + v };
      } else if (kind !== "item") {
        e.params[key] = (Number(e.params[key]) || 0) + (row.pct ? share(Number(base.params[key]) || 0, v) : v);
      } else if (row.pct) {
        for (const k of [key, key + "Pct"]) if (Number(base[k])) e[k] = Math.max(0, (Number(e[k]) || 0) + share(Number(base[k]), v));
        if (key === "hp" && e.formula) e.formula = "(" + e.formula + ") * " + Math.max(0, 100 + v) / 100;
      } else e[key] = Math.max(0, (Number(e[key]) || 0) + v);
    });
    if (kind !== "item" && (part.traits || []).length) e.traits = [...(e.traits || []), ...part.traits!];
    const order = RA.typeList(proj, "itemRarities").map((x: any) => x.id);
    if (part.rarityId && order.indexOf(part.rarityId) > order.indexOf(e.rarityId)) e.rarityId = part.rarityId;
  }
  // "Restores 50 HP." would be wrong now; the menus say what it does instead.
  if (kind === "item" && /\d/.test(String(base.desc || ""))) e.desc = "";
  e.price = Math.max(0, Math.round(((Number(base.price) || 0) * Math.max(0, 100 + price)) / 100));
  e.name = [names.before, base.name, names.after].filter(Boolean).join(" ");
  return e;
}

// -------------------------------------------------------------------- in words

/** What a line changes: "Attack", "HP restored" or the name of a Custom Value. */
export function rowName(proj: any, stat: string): string {
  if (stat === "hp" || stat === "mp") return say("{stat} restored", { stat: stat.toUpperCase() });
  if (!stat.startsWith("value:")) return statName(stat);
  const v = ((proj && proj.customValues) || []).find((x: any) => x && x.id === Number(stat.slice(6)));
  return v ? v.name : say("(a value that was deleted)");
}
const signed = (n: number): string => (n < 0 ? "−" : "+") + Math.abs(n);
/** "Attack +1 to +4" */
export function rowWords(proj: any, r: PartRow): string {
  const a = Number(r.from) || 0, b = Number(r.to) || 0, pct = r.pct ? "%" : "";
  const stat = rowName(proj, String(r.stat)), low = signed(Math.min(a, b)) + pct;
  return a === b ? stat + " " + low : say("{stat} {from} to {to}", { stat, from: low, to: signed(Math.max(a, b)) + pct });
}
/** How a chest, a drop or a shop line reads in the editor; "" for the usual. */
export function choiceWords(proj: any, choice: PartChoice | undefined): string {
  const rules = partRules(proj);
  if (!rules || !choice) return "";
  if (choice === "plain") return say("plain");
  if (choice === "always") return say("always special");
  const name = (id: any) => (partById(rules, id) || { name: "" }).name;
  return [name(choice.before), name(choice.after)].filter(Boolean).join(" … ") || say("plain");
}
