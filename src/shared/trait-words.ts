/* RPGAtlas — src/shared/trait-words.ts
   Stat names and traits in the words players read ("Takes 20% less Fire damage"),
   for the game's menus and for the editor. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA } from "./deps.js";

const STAT_NAMES: Record<string, string> = {
  mhp: "Max HP", mmp: "Max MP", atk: "Attack", def: "Defense",
  mat: "Magic", mdf: "Magic Def", agi: "Agility", luk: "Luck",
};
export function statName(key: string): string {
  return STAT_NAMES[key] || String(key).toUpperCase();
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
  return nameIn(proj.states, id, "State");
}

/** "Takes 20% less Fire damage" from 80. */
function damageTaken(value: number, what: string): string {
  if (value <= 0) return "Takes no " + what + "damage";
  return "Takes " + Math.abs(value - 100) + "% " + (value < 100 ? "less " : "more ") + what + "damage";
}

/** One trait as a sentence, or "" for a trait players need not read about
 *  (one that changes nothing, or a permission the Equip menu already shows). */
export function traitWords(proj: any, t: any): string {
  const value = Number(t.value) || 0;
  const key = String(t.key || "");
  const after = key.slice(key.indexOf(":") + 1);
  const change = value - 100;

  if (t.type === "param") {
    if (key.startsWith("debuff:"))
      return value === 100 ? "" : statName(after) + (value <= 0 ? " can't be lowered" : value < 100 ? " is harder to lower" : " is easier to lower");
    return change ? statName(key) + " " + (change > 0 ? "+" : "−") + Math.abs(change) + "%" : "";
  }
  if (t.type === "element") {
    if (key.startsWith("attack:")) return "Attacks carry " + elementName(proj, after);
    if (key.startsWith("absorb:")) return value > 0 ? "Is healed by " + elementName(proj, after) + (value === 100 ? "" : " (" + value + "%)") : "";
    return change ? damageTaken(value, elementName(proj, key) + " ") : "";
  }
  if (t.type === "state") {
    if (key.startsWith("start:")) return "Starts every battle with " + stateName(proj, after);
    if (key.startsWith("touch:")) return "Hitting it up close can cause " + stateName(proj, after) + " (" + value + "%)";
    if (key.startsWith("resist:") || (value <= 0 && !key.startsWith("attack:")))
      return "Immune to " + stateName(proj, key.startsWith("resist:") ? after : key);
    if (key.startsWith("attack:")) return "Attacks can cause " + stateName(proj, after) + " (" + value + "%)";
    return change ? stateName(proj, key) + " is " + Math.abs(change) + "% " + (change < 0 ? "less" : "more") + " likely" : "";
  }
  if (t.type === "skill") {
    if (key.startsWith("add:")) return "Knows " + nameIn(proj.skills, after, "Skill");
    if (key.startsWith("seal:")) return "Can't use " + nameIn(proj.skills, after, "Skill");
    if (key.startsWith("addType:")) return "Can use " + skillTypeName(proj, after) + " skills";
    if (key.startsWith("sealType:")) return "Can't use " + skillTypeName(proj, after) + " skills";
    return change ? skillTypeName(proj, key) + " skills are " + Math.abs(change) + "% " + (change > 0 ? "stronger" : "weaker") : "";
  }
  if (t.type === "equip") {
    if (after.startsWith("slot:")) {
      const slot = nameIn(RA.typeList(proj, "equipTypes"), after.slice(5), "Slot") + " slot";
      return key.startsWith("lock:") ? "The " + slot + " can't be changed" : "Nothing goes in the " + slot;
    }
    if (key.startsWith("lock:")) return "The " + after + " can't be changed";
    if (key.startsWith("seal:")) return "Can't use any " + after;
    return "";
  }
  switch (key) {
    case "critChance": return value > 0 ? value + "% chance of a critical hit" : value <= -100 ? "Never lands a critical hit" : value ? "Critical hits are " + -value + "% less likely" : "";
    case "evadeChance": return value > 0 ? "Dodges " + value + "% of physical attacks" : value ? "Is " + -value + "% worse at dodging" : "";
    case "magicEvade": return value ? "Dodges " + value + "% of magic" : "";
    case "counterAttack": return value ? "Strikes back " + value + "% of the time" : "";
    case "mpCost": return value <= 0 ? "Skills cost no MP" : change ? "Skills cost " + Math.abs(change) + "% " + (change < 0 ? "less" : "more") + " MP" : "";
    case "guardDamage": return "Takes " + value + "% damage while guarding";
    case "damageTaken": return change ? damageTaken(value, "") : "";
    case "physDamage": return change ? damageTaken(value, "physical ") : "";
    case "magicDamage": return change ? damageTaken(value, "magic ") : "";
    case "fallSkill": return "Uses " + nameIn(proj.skills, value, "Skill") + " as it falls";
    case "riseAgain": return value > 0 ? "Gets up again once, with " + value + "% HP" : "";
    case "splitChance": return value > 0 ? "May split in two when hurt (" + value + "%)" : "";
    case "attackSkill": return "Attacks with " + nameIn(proj.skills, value, "Skill");
    case "hitChance": return value ? (value < 0 ? "Misses " + -value + "% more often" : "Hits " + value + "% of the time") : "";
    case "hpRegen": return value ? (value > 0 ? "Recovers " : "Loses ") + Math.abs(value) + "% HP each turn" : "";
    case "mpRegen": return value ? (value > 0 ? "Recovers " : "Loses ") + Math.abs(value) + "% MP each turn" : "";
    case "tpRegen": return value ? (value > 0 ? "Gains " : "Loses ") + Math.abs(value) + " TP each turn" : "";
    case "recovery": return change ? (value <= 0 ? "Can't be healed" : "Healing works " + Math.abs(change) + "% " + (change > 0 ? "better" : "worse")) : "";
    case "targetRate": return change ? "Enemies aim here " + (change > 0 ? "more" : "less") + " often" : "";
    case "magicReflect": return value ? "Bounces back " + value + "% of magic" : "";
    case "expRate": return change ? "Earns " + Math.abs(change) + "% " + (change > 0 ? "more" : "less") + " EXP" : "";
    case "actionTimes": return value >= 100 ? "Acts twice" : value ? value + "% chance to act twice" : "";
    case "attackTimes": return value >= 100 ? "Attacks " + (Math.floor(value / 100) + 1) + " times" : "";
    case "lifeSteal": return value ? "Physical hits give back " + value + "% of the damage as HP" : "";
    case "thorns": return value ? "Sends back " + value + "% of physical damage" : "";
    case "unleashChance": return change ? (value <= 0 ? "Gear never unleashes a skill" : "Gear unleashes skills " + Math.abs(change) + "% " + (change > 0 ? "more" : "less") + " often") : "";
    case "unleashPower": return change ? "Unleashed skills are " + Math.abs(change) + "% " + (change > 0 ? "stronger" : "weaker") : "";
    case "dualWield": return "Fights with two weapons";
  }
  const special = (RA.TRAIT_SPECIALS || []).find((x: any) => x.v === key);
  if (!special) return key;
  // Labels ending in % carry a number; the others are simply on.
  return / %$/.test(special.l) ? special.l.replace(/ %$/, "") + ": " + value + "%" : special.l.replace(/^Party: (\w)/, (_m: string, c: string) => c.toUpperCase());
}
