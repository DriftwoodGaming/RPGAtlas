/* RPGAtlas — src/engine/scenes/trait-text.ts
   Stat names and class traits in the words players read in the menus
   ("Takes 20% less Fire damage"). GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA } from "../../shared/deps.js";
import { ctx } from "../state/engine-context.js";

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
export function elementName(key: string): string {
  const e = RA.typeList(ctx.proj, "elements").find((x: any) => x.key === key);
  return e ? e.name : key;
}
export function skillTypeName(key: string): string {
  const t = RA.typeList(ctx.proj, "skillTypes").find((x: any) => x.key === key);
  return t ? t.name : key;
}
export function stateName(id: any): string {
  return nameIn(ctx.proj.states, id, "State");
}

/** "Takes 20% less Fire damage" from 80. */
function damageTaken(value: number, what: string): string {
  if (value <= 0) return "Takes no " + what + "damage";
  return "Takes " + Math.abs(value - 100) + "% " + (value < 100 ? "less " : "more ") + what + "damage";
}

/** One trait as a sentence, or "" for a trait players need not read about
 *  (one that changes nothing, or a permission the Equip menu already shows). */
export function traitText(t: any): string {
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
    if (key.startsWith("attack:")) return "Attacks carry " + elementName(after);
    return change ? damageTaken(value, elementName(key) + " ") : "";
  }
  if (t.type === "state") {
    if (key.startsWith("resist:") || (value <= 0 && !key.startsWith("attack:")))
      return "Immune to " + stateName(key.startsWith("resist:") ? after : key);
    if (key.startsWith("attack:")) return "Attacks can cause " + stateName(after) + " (" + value + "%)";
    return change ? stateName(key) + " is " + Math.abs(change) + "% " + (change < 0 ? "less" : "more") + " likely" : "";
  }
  if (t.type === "skill") {
    if (key.startsWith("add:")) return "Knows " + nameIn(ctx.proj.skills, after, "Skill");
    if (key.startsWith("seal:")) return "Can't use " + nameIn(ctx.proj.skills, after, "Skill");
    if (key.startsWith("addType:")) return "Can use " + skillTypeName(after) + " skills";
    if (key.startsWith("sealType:")) return "Can't use " + skillTypeName(after) + " skills";
    return change ? skillTypeName(key) + " skills are " + Math.abs(change) + "% " + (change > 0 ? "stronger" : "weaker") : "";
  }
  if (t.type === "equip") {
    if (key.startsWith("lock:")) return "The " + after + " can't be changed";
    if (key.startsWith("seal:")) return "Can't use any " + after;
    return "";
  }
  switch (key) {
    case "critChance": return value ? value + "% chance of a critical hit" : "";
    case "evadeChance": return value ? "Dodges " + value + "% of physical attacks" : "";
    case "magicEvade": return value ? "Dodges " + value + "% of magic" : "";
    case "counterAttack": return value ? "Strikes back " + value + "% of the time" : "";
    case "mpCost": return change ? "Skills cost " + Math.abs(change) + "% " + (change < 0 ? "less" : "more") + " MP" : "";
    case "guardDamage": return "Takes " + value + "% damage while guarding";
    case "damageTaken": return change ? damageTaken(value, "") : "";
    case "physDamage": return change ? damageTaken(value, "physical ") : "";
    case "magicDamage": return change ? damageTaken(value, "magic ") : "";
    case "attackSkill": return "Attacks with " + nameIn(ctx.proj.skills, value, "Skill");
    case "dualWield": return "Fights with two weapons";
  }
  const special = RA.TRAIT_SPECIALS.find((x: any) => x.v === key);
  if (!special) return key;
  // Labels ending in % carry a number; the others are simply on.
  return / %$/.test(special.l) ? special.l.replace(/ %$/, "") + ": " + value + "%" : special.l.replace(/^Party: (\w)/, (_m: string, c: string) => c.toUpperCase());
}
