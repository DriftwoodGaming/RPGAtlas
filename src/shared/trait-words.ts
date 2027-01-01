/* RPGAtlas — src/shared/trait-words.ts
   Stat names and traits in the words players read ("Takes 20% less Fire damage"),
   for the game's menus and for the editor. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA } from "./deps.js";
import { say } from "./words.js";

const STAT_NAMES: Record<string, string> = {
  mhp: "Max HP", mmp: "Max MP", atk: "Attack", def: "Defense",
  mat: "Magic", mdf: "Magic Def", agi: "Agility", luk: "Luck",
};
export function statName(key: string): string {
  return STAT_NAMES[key] ? say(STAT_NAMES[key]) : String(key).toUpperCase();
}

function nameIn(list: any, id: any, fallback: string): string {
  const found = RA.byId(list || [], Number(id));
  return found ? found.name : fallback + " " + id;
}
export function elementName(proj: any, key: string): string {
  const e = RA.typeList(proj, "elements").find((x: any) => x.key === key);
  return e ? e.name : key;
}
export function skillTypeName(proj: any, key: string): string {
  const t = RA.typeList(proj, "skillTypes").find((x: any) => x.key === key);
  return t ? t.name : key;
}
export function stateName(proj: any, id: any): string {
  return nameIn(proj.states, id, say("State"));
}

/** "Takes 20% less Fire damage" from 80 and "Fire ". */
function damageTaken(value: number, what: string): string {
  const n = Math.abs(value - 100);
  if (value <= 0) return say("Takes no {what} damage", { what });
  return value < 100 ? say("Takes {n}% less {what} damage", { n, what }) : say("Takes {n}% more {what} damage", { n, what });
}

/** One trait as a sentence, or "" for a trait players need not read about
 *  (one that changes nothing, or a permission the Equip menu already shows). */
export function traitWords(proj: any, t: any): string {
  const value = Number(t.value) || 0;
  const key = String(t.key || "");
  const after = key.slice(key.indexOf(":") + 1);
  const change = value - 100, n = Math.abs(change), size = Math.abs(value);

  if (t.type === "param") {
    if (key.startsWith("debuff:")) {
      const stat = statName(after);
      return value === 100 ? "" : value <= 0 ? say("{stat} can't be lowered", { stat })
        : value < 100 ? say("{stat} is harder to lower", { stat }) : say("{stat} is easier to lower", { stat });
    }
    return change ? statName(key) + " " + (change > 0 ? "+" : "−") + n + "%" : "";
  }
  if (t.type === "element") {
    if (key.startsWith("attack:")) return say("Attacks carry {what}", { what: elementName(proj, after) });
    if (key.startsWith("absorb:")) return value > 0 ? say("Is healed by {what}", { what: elementName(proj, after) }) + (value === 100 ? "" : " (" + value + "%)") : "";
    return change ? damageTaken(value, elementName(proj, key)) : "";
  }
  if (t.type === "state") {
    if (key.startsWith("start:")) return say("Starts every battle with {state}", { state: stateName(proj, after) });
    if (key.startsWith("touch:")) return say("Hitting it up close can cause {state}", { state: stateName(proj, after) }) + " (" + value + "%)";
    if (key.startsWith("resist:") || (value <= 0 && !key.startsWith("attack:")))
      return say("Immune to {state}", { state: stateName(proj, key.startsWith("resist:") ? after : key) });
    if (key.startsWith("attack:")) return say("Attacks can cause {state}", { state: stateName(proj, after) }) + " (" + value + "%)";
    const state = stateName(proj, key);
    return !change ? "" : change < 0 ? say("{state} is {n}% less likely", { state, n }) : say("{state} is {n}% more likely", { state, n });
  }
  if (t.type === "skill") {
    if (key.startsWith("add:")) return say("Knows {skill}", { skill: nameIn(proj.skills, after, say("Skill")) });
    if (key.startsWith("seal:")) return say("Can't use {skill}", { skill: nameIn(proj.skills, after, say("Skill")) });
    const type = skillTypeName(proj, key.includes(":") ? after : key);
    if (key.startsWith("addType:")) return say("Can use {type} skills", { type });
    if (key.startsWith("sealType:")) return say("Can't use {type} skills", { type });
    return !change ? "" : change > 0 ? say("{type} skills are {n}% stronger", { type, n }) : say("{type} skills are {n}% weaker", { type, n });
  }
  if (t.type === "equip") {
    const lock = key.startsWith("lock:");
    if (after.startsWith("slot:")) {
      const slot = nameIn(RA.typeList(proj, "equipTypes"), after.slice(5), say("Slot"));
      return lock ? say("The {slot} slot can't be changed", { slot }) : say("Nothing goes in the {slot} slot", { slot });
    }
    if (lock) return after === "armor" ? say("The armor can't be changed") : say("The weapon can't be changed");
    if (key.startsWith("seal:")) return after === "armor" ? say("Can't use any armor") : say("Can't use any weapon");
    return "";
  }
  const skill = (): string => nameIn(proj.skills, value, say("Skill"));
  switch (key) {
    case "critChance": return value > 0 ? say("{n}% chance of a critical hit", { n: value }) : value <= -100 ? say("Never lands a critical hit") : value ? say("Critical hits are {n}% less likely", { n: size }) : "";
    case "evadeChance": return value > 0 ? say("Dodges {n}% of physical attacks", { n: value }) : value ? say("Is {n}% worse at dodging", { n: size }) : "";
    case "magicEvade": return value ? say("Dodges {n}% of magic", { n: value }) : "";
    case "counterAttack": return value ? say("Strikes back {n}% of the time", { n: value }) : "";
    case "mpCost": return value <= 0 ? say("Skills cost no MP") : !change ? "" : change < 0 ? say("Skills cost {n}% less MP", { n }) : say("Skills cost {n}% more MP", { n });
    case "guardDamage": return say("Takes {n}% damage while guarding", { n: value });
    case "damageTaken": return !change ? "" : value <= 0 ? say("Takes no damage") : value < 100 ? say("Takes {n}% less damage", { n }) : say("Takes {n}% more damage", { n });
    case "physDamage": return !change ? "" : value <= 0 ? say("Takes no physical damage") : value < 100 ? say("Takes {n}% less physical damage", { n }) : say("Takes {n}% more physical damage", { n });
    case "magicDamage": return !change ? "" : value <= 0 ? say("Takes no magic damage") : value < 100 ? say("Takes {n}% less magic damage", { n }) : say("Takes {n}% more magic damage", { n });
    case "fallSkill": return say("Uses {skill} as it falls", { skill: skill() });
    case "riseAgain": return value > 0 ? say("Gets up again once, with {n}% HP", { n: value }) : "";
    case "splitChance": return value > 0 ? say("May split in two when hurt ({n}%)", { n: value }) : "";
    case "attackSkill": return say("Attacks with {skill}", { skill: skill() });
    case "hitChance": return !value ? "" : value < 0 ? say("Misses {n}% more often", { n: size }) : say("Hits {n}% of the time", { n: value });
    case "hpRegen": return !value ? "" : value > 0 ? say("Recovers {n}% HP each turn", { n: size }) : say("Loses {n}% HP each turn", { n: size });
    case "mpRegen": return !value ? "" : value > 0 ? say("Recovers {n}% MP each turn", { n: size }) : say("Loses {n}% MP each turn", { n: size });
    case "tpRegen": return !value ? "" : value > 0 ? say("Gains {n} TP each turn", { n: size }) : say("Loses {n} TP each turn", { n: size });
    case "recovery": return !change ? "" : value <= 0 ? say("Can't be healed") : change > 0 ? say("Healing works {n}% better", { n }) : say("Healing works {n}% worse", { n });
    case "targetRate": return !change ? "" : change > 0 ? say("Enemies aim here more often") : say("Enemies aim here less often");
    case "magicReflect": return value ? say("Bounces back {n}% of magic", { n: value }) : "";
    case "expRate": return !change ? "" : change > 0 ? say("Earns {n}% more EXP", { n }) : say("Earns {n}% less EXP", { n });
    case "actionTimes": return value >= 100 ? say("Acts twice") : value ? say("{n}% chance to act twice", { n: value }) : "";
    case "attackTimes": return value >= 100 ? say("Attacks {n} times", { n: Math.floor(value / 100) + 1 }) : "";
    case "lifeSteal": return value ? say("Physical hits give back {n}% of the damage as HP", { n: value }) : "";
    case "thorns": return value ? say("Sends back {n}% of physical damage", { n: value }) : "";
    case "unleashChance": return !change ? "" : value <= 0 ? say("Gear never unleashes a skill") : change > 0 ? say("Gear unleashes skills {n}% more often", { n }) : say("Gear unleashes skills {n}% less often", { n });
    case "unleashPower": return !change ? "" : change > 0 ? say("Unleashed skills are {n}% stronger", { n }) : say("Unleashed skills are {n}% weaker", { n });
    case "dualWield": return say("Fights with two weapons");
  }
  const special = (RA.TRAIT_SPECIALS || []).find((x: any) => x.v === key);
  if (!special) return key;
  const label = say(special.l);
  // Labels ending in % carry a number; the others are simply on.
  return / %$/.test(special.l) ? label.replace(/ ?%$/, "") + ": " + value + "%" : label.replace(/^Party: (\w)/, (_m: string, c: string) => c.toUpperCase());
}
