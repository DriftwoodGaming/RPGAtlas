/* RPGAtlas — src/shared/trait-summary.ts
   Everything that makes one hero special, added up for the Status menu. The
   same trait can come from the hero, their class, their gear and their states;
   the game combines them, so the player reads one line with the result and
   where it comes from. Free of page access (tests-unit/trait-summary.test.ts).
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "./words.js";
import { RA } from "./deps.js";
import { isGoodState } from "./state-rules.js";
import { elementName, traitWords } from "./trait-words.js";

export interface TraitSource {
  from: string;
  traits: any[];
  /** What a piece of gear unleashes, already in words. */
  unleash?: string[];
}
/** 1 helps the hero, -1 hurts them, 0 is neither. */
export type Mood = -1 | 0 | 1;
export interface TraitRow { words: string; from: string[]; mood: Mood }
export interface ElementRow { name: string; value: string; mood: Mood; from: string[] }
export interface TraitGroup { title: string; rows: TraitRow[] }
export interface TraitSummary { elements: ElementRow[]; groups: TraitGroup[] }

/** Specials that are multiplied (100 = no change). The others are added up. */
const RATES = new Set(["mpCost", "guardDamage", "damageTaken", "physDamage", "magicDamage", "floorDamage",
  "guardEffect", "recovery", "itemEffect", "tpCharge", "expRate", "targetRate", "unleashChance", "unleashPower"]);
/** Rates where less is better, and specials that are neither good nor bad. */
const LESS_IS_BETTER = new Set(["mpCost", "guardDamage", "damageTaken", "physDamage", "magicDamage", "floorDamage"]);
const NEITHER = new Set(["targetRate", "autoBattle", "attackSkill"]);
/** Specials whose value names something, so two of them stay two lines. */
const NAMES = new Set(["attackSkill", "fallSkill"]);

type Mix = "rate" | "sum" | "each";
function mixOf(type: string, key: string): Mix {
  if (type === "special") return NAMES.has(key) ? "each" : RATES.has(key) ? "rate" : "sum";
  if (type === "state") return /^(attack|touch):/.test(key) ? "sum" : /^(start|resist):/.test(key) ? "each" : "rate";
  if (type === "element") return /^attack:/.test(key) ? "each" : /^absorb:/.test(key) ? "sum" : "rate";
  if (type === "skill") return key.includes(":") ? "each" : "rate";
  return type === "param" ? "rate" : "each";
}

function moodOf(proj: any, t: any): Mood {
  const key = String(t.key || ""), value = Number(t.value) || 0;
  const more = (v: number, better: boolean): Mood => (v === 0 ? 0 : v > 0 === better ? 1 : -1);
  if (t.type === "param") return more(value - 100, !key.startsWith("debuff:"));
  if (t.type === "element") return /^(attack|absorb):/.test(key) ? 1 : more(value - 100, false);
  if (t.type === "state") {
    if (/^(attack|touch):/.test(key)) return 1;
    const good = isGoodState(RA.byId(proj.states || [], Number(key.slice(key.indexOf(":") + 1))));
    if (key.startsWith("start:")) return good ? 1 : -1;
    if (key.startsWith("resist:")) return good ? -1 : 1;
    return more(value - 100, good);
  }
  if (t.type === "skill") return key.startsWith("seal") ? -1 : key.startsWith("add") ? 1 : more(value - 100, true);
  if (t.type === "equip") return 0;
  if (NEITHER.has(key)) return 0;
  if (RATES.has(key)) return more(value - 100, !LESS_IS_BETTER.has(key));
  return value < 0 ? -1 : 1;
}

const GROUPS: [string, (t: any) => boolean][] = [
  ["Stats", (t) => t.type === "param"],
  ["States", (t) => t.type === "state" && !/^(attack|touch):/.test(t.key)],
  ["Attacks", (t) => /^(attack|touch):/.test(t.key) && (t.type === "state" || t.type === "element")],
  ["Skills", (t) => t.type === "skill"],
  ["Special", (t) => t.type === "special" || t.type === "equip"],
];

/** The traits of every source together, one entry for each thing they change. */
export function mixTraits(sources: TraitSource[]): { t: any; from: string[] }[] {
  const out: { t: any; from: string[] }[] = [];
  const at = new Map<string, number>();
  for (const s of sources) for (const row of s.traits || []) {
    if (!row || !row.type) continue;
    const key = String(row.key || ""), mix = mixOf(row.type, key);
    const id = row.type + "|" + key + (mix === "each" && row.type === "special" ? "|" + row.value : "");
    const known = at.get(id);
    if (known === undefined) {
      at.set(id, out.length);
      out.push({ t: { ...row, key, value: Number(row.value) || 0 }, from: s.from ? [s.from] : [] });
      continue;
    }
    const entry = out[known], value = Number(row.value) || 0;
    if (mix === "rate") entry.t.value = (entry.t.value * Math.max(0, value)) / 100;
    else if (mix === "sum") entry.t.value += value;
    if (s.from && !entry.from.includes(s.from)) entry.from.push(s.from);
  }
  for (const e of out) e.t.value = Math.round(e.t.value);
  return out;
}

export function traitSummary(proj: any, sources: TraitSource[]): TraitSummary {
  const all = mixTraits(sources);
  const elements = RA.typeList(proj, "elements").map((e: any): ElementRow => {
    const of = (key: string) => all.find((x) => x.t.type === "element" && x.t.key === key);
    const absorb = of("absorb:" + e.key), rate = of(e.key);
    const from = [...new Set([...((absorb && absorb.from) || []), ...((rate && rate.from) || [])])];
    if (absorb && absorb.t.value > 0) return { name: elementName(proj, e.key), value: say("Heals"), mood: 1, from };
    const by = rate ? rate.t.value - 100 : 0;
    return {
      name: elementName(proj, e.key), from, mood: by < 0 ? 1 : by > 0 ? -1 : 0,
      value: by <= -100 ? say("Immune") : by < 0 ? "−" + -by + "%" : by > 0 ? "+" + by + "%" : say("Normal"),
    };
  });
  const groups = GROUPS.map(([title, mine]) => {
    const rows: TraitRow[] = [];
    for (const { t, from } of all) {
      if (!mine(t)) continue;
      const words = traitWords(proj, t);
      if (words && !rows.some((r) => r.words === words)) rows.push({ words, from, mood: moodOf(proj, t) });
    }
    return { title: say(title), rows };
  }).filter((g) => g.rows.length);
  const unleash = sources.flatMap((s) => (s.unleash || []).map((words): TraitRow => ({ words, from: [s.from], mood: 1 })));
  if (unleash.length) groups.push({ title: say("Unleash"), rows: unleash });
  return { elements, groups };
}
