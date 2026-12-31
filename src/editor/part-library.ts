/* RPGAtlas — src/editor/part-library.ts
   The ready-made prefixes and suffixes, and how they get into a project. States,
   elements and rarities are looked up by name, because ids differ from game to game.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA } from "../shared/deps.js";
import { newRules, type GearPart, type PartPlace, type PartRules } from "../shared/gear-parts";
import { addBuiltInStates } from "./state-library";

type Fits = "weapon" | "armor" | "gear" | "item";
/** [name, fits, rows, how often, from party level, price %, rarity, traits] */
type Row = [string, Fits, string, number, number, number, string?, any[]?];

const special = (key: string, value: number) => ({ type: "special", key, value });
const attack = (el: string) => ({ type: "element", key: "attack:" + el, value: 100 });
const ward = (el: string, value: number) => ({ type: "element", key: el, value });
/** `state` is a name here; it becomes a number on the way into a project. */
const causes = (state: string, value: number) => ({ type: "state", key: "attack:", state, value });
const safeFrom = (state: string) => ({ type: "state", key: "resist:", state, value: 100 });

// Rows read "stat from to", with % for a share of the piece's own stat.
const BEFORE: Row[] = [
  ["Jagged", "weapon", "atk 1 4", 12, 1, 20],
  ["Sharp", "weapon", "atk 3 7", 12, 5, 35],
  ["Heavy", "weapon", "atk 5 10, agi -3 -1", 6, 8, 40],
  ["Light", "gear", "agi 2 5", 12, 1, 20],
  ["Sturdy", "armor", "def 1 4", 12, 1, 20],
  ["Reinforced", "armor", "def 3 8", 12, 6, 40],
  ["Padded", "armor", "mhp 10 30", 12, 1, 20],
  ["Glowing", "gear", "mat 1 4", 12, 1, 20],
  ["Enchanted", "gear", "mat 3 8, mmp 5 15", 6, 8, 50, "Uncommon"],
  ["Polished", "gear", "luk 1 5", 12, 1, 25],
  ["Rusty", "gear", "atk% -25 -10, def% -25 -10", 6, 1, -50],
  ["Fine", "gear", "atk% 10 15, def% 10 15, mat% 10 15", 6, 5, 60, "Uncommon"],
  ["Masterwork", "gear", "atk% 20 30, def% 20 30, mat% 20 30", 3, 15, 150, "Rare"],
  ["Flaming", "weapon", "atk 2 5", 6, 5, 60, "Uncommon", [attack("fire")]],
  ["Frozen", "weapon", "atk 2 5", 6, 5, 60, "Uncommon", [attack("ice")]],
  ["Crackling", "weapon", "atk 2 5", 6, 5, 60, "Uncommon", [attack("thunder")]],
  ["Venomous", "weapon", "atk 1 3", 6, 5, 60, "Uncommon", [causes("Poison", 25)]],
  ["Keen", "weapon", "", 6, 5, 60, "Uncommon", [special("critChance", 8)]],
  ["Vampiric", "weapon", "", 3, 12, 120, "Rare", [special("lifeSteal", 10)]],
  ["Spiked", "armor", "def 1 3", 6, 6, 60, "Uncommon", [special("thorns", 15)]],
  ["Fireproof", "armor", "def 1 3", 6, 5, 50, "Uncommon", [ward("fire", 70)]],
  ["Warm", "armor", "def 1 3", 6, 5, 50, "Uncommon", [ward("ice", 70)]],
  ["Grounded", "armor", "def 1 3", 6, 5, 50, "Uncommon", [ward("thunder", 70)]],
  ["Royal", "gear", "atk% 15 25, def% 15 25, mat% 15 25, luk 5 10", 1, 25, 250, "Epic"],
  ["Weak", "item", "hp% -40 -20, mp% -40 -20", 6, 1, -40],
  ["Strong", "item", "hp% 25 50, mp% 25 50", 12, 1, 40],
  ["Superb", "item", "hp% 75 100, mp% 75 100", 3, 8, 100, "Uncommon"],
];
const AFTER: Row[] = [
  ["of the Bear", "gear", "def 1 3", 12, 1, 20],
  ["of the Wolf", "gear", "atk 1 3", 12, 1, 20],
  ["of the Fox", "gear", "agi 1 3", 12, 1, 20],
  ["of the Owl", "gear", "mat 1 3", 12, 1, 20],
  ["of the Turtle", "gear", "def 2 5, agi -2 -1", 12, 1, 20],
  ["of the Cat", "gear", "luk 2 6", 12, 1, 25],
  ["of the Ox", "gear", "mhp 15 40", 12, 3, 30],
  ["of the Moon", "gear", "mmp 8 20", 12, 3, 30],
  ["of Focus", "gear", "mdf 2 6", 12, 3, 30],
  ["of the Tiger", "gear", "atk 4 8, agi 1 3", 6, 10, 60, "Uncommon"],
  ["of the Mountain", "gear", "def 4 8, mhp 20 50", 6, 10, 60, "Uncommon"],
  ["of the Sage", "gear", "mat 4 8, mmp 10 25", 6, 10, 60, "Uncommon"],
  ["of Healing", "armor", "", 3, 8, 90, "Rare", [special("hpRegen", 3)]],
  ["of the Spring", "armor", "", 3, 8, 90, "Rare", [special("mpRegen", 3)]],
  ["of Dodging", "armor", "", 6, 6, 60, "Uncommon", [special("evadeChance", 5)]],
  ["of Learning", "armor", "", 3, 1, 80, "Rare", [special("expRate", 110)]],
  ["of Clear Eyes", "armor", "", 6, 5, 50, "Uncommon", [safeFrom("Blind")]],
  ["of the Antidote", "armor", "", 6, 5, 50, "Uncommon", [safeFrom("Poison")]],
  ["of Slumber", "weapon", "", 3, 10, 90, "Rare", [causes("Sleep", 15)]],
  ["of Swift Strikes", "weapon", "", 3, 15, 130, "Rare", [special("attackTimes", 25)]],
  ["of the Dragon", "gear", "atk 8 15, def 5 10, mhp 30 80", 1, 25, 250, "Epic", [ward("fire", 80)]],
];

const rowsOf = (text: string) => text.split(", ").filter(Boolean).map((r) => {
  const [stat, from, to] = r.split(" ");
  return { stat: stat.replace("%", ""), from: Number(from), to: Number(to), ...(stat.endsWith("%") ? { pct: true } : {}) };
});
const make = (place: PartPlace) => ([name, fits, rows, often, level, price, rarity, traits]: Row): any => ({
  name, place, rows: rowsOf(rows), often, level, price, rarity, traits: traits || [],
  fits: fits === "gear" ? { weapon: true, armor: true } : { [fits]: true },
});
/** Not yet for any one game: `rarity` and `state` are still names. */
export const builtInParts = (): any[] => [...BEFORE.map(make("before")), ...AFTER.map(make("after"))];

/** The project's rules; a project that has none gets some, switched off. */
export const rulesOf = (proj: any): PartRules => {
  const fresh = newRules(), r = (proj.gearParts = proj.gearParts || fresh);
  r.list = Array.isArray(r.list) ? r.list : [];
  r.chance = r.chance || fresh.chance;
  for (const k of Object.keys(fresh.chance) as (keyof typeof fresh.chance)[]) r.chance[k] = { ...fresh.chance[k], ...(r.chance[k] || {}) };
  return r;
};
export const hasPart = (proj: any, p: any): boolean => rulesOf(proj).list.some((x) => x.name === p.name && x.place === p.place);

/** A ready-made one in the numbers of this project. What it lacks is brought along
 *  when `bring` is set, and left out otherwise. */
export function portPart(proj: any, p: any, bring: boolean): Omit<GearPart, "id"> {
  const { rarity, traits, ...part } = JSON.parse(JSON.stringify(p));
  const elements = new Set(RA.typeList(proj, "elements").map((e: any) => e.key));
  const own = RA.typeList(proj, "itemRarities").find((x: any) => x.name === rarity);
  if (own) part.rarityId = own.id;
  part.traits = traits.flatMap((t: any) => {
    if (t.type === "element") return elements.has(String(t.key).replace("attack:", "")) ? [t] : [];
    if (t.type !== "state") return [t];
    const { state, ...rest } = t, stock = RA.defaultStates(), here = (proj.states || []).find((s: any) => s.name === state);
    const theirs = stock.find((s: any) => s.name === state);
    const id = here ? here.id : bring && theirs ? addBuiltInStates(proj, [theirs], stock)[0] : 0;
    return id ? [{ ...rest, key: rest.key + id }] : [];
  });
  return part;
}
/** Put ready-made ones into the project; those it has stay as they are. Returns the
 *  number of the first new one, or 0. */
export function addBuiltInParts(proj: any, wanted: any[]): number {
  const list = rulesOf(proj).list;
  let first = 0;
  for (const p of wanted) {
    if (hasPart(proj, p)) continue;
    const id = RA.nextId(list);
    list.push({ id, ...portPart(proj, p, true) });
    first = first || id;
  }
  return first;
}
