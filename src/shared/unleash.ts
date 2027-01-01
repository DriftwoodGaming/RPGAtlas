/* RPGAtlas — src/shared/unleash.ts
   Weapon Unleash and Armor Unleash: gear that sometimes uses a skill by itself. A
   weapon does it when its wearer attacks, armor when its wearer is hit. This file has
   the rules without a battle around them: which rows a piece has, when one may go off,
   how strong the gear makes it, and how it reads in words. The battles run it in
   engine/scenes/unleash.ts. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "./words.js";
import { RA } from "./deps.js";
import type { GearKind } from "./equip-slots.js";
import type { Unleash } from "./schema.js";
import { elementName } from "./trait-words.js";

const num = (v: any): number => Number(v) || 0;
/** A number the author may have left out. */
const or = (v: any, other: number): number => (v == null || v === "" ? other : num(v));

/** When a weapon's skill goes off. "" is the first: the skill takes the attack's place. */
export const WEAPON_MOMENTS: { v: string; l: string }[] = [
  { v: "", l: "In place of an attack" },
  { v: "after", l: "Right after an attack, as an extra" },
  { v: "defeat", l: "When an attack defeats an enemy" },
];
/** When armor's skill goes off. */
export const ARMOR_MOMENTS: { v: string; l: string }[] = [
  { v: "", l: "When hit by anything" },
  { v: "phys", l: "When hit by a physical attack or skill" },
  { v: "magic", l: "When hit by magic" },
  { v: "guard", l: "When hit while guarding" },
  { v: "dodge", l: "When an attack is dodged" },
  { v: "fall", l: "When the wearer falls" },
];

/** The rows of a piece that can do something. */
export const unleashesOf = (piece: any): Unleash[] =>
  ((piece && piece.unleash) || []).filter((u: any) => u && num(u.skillId) && num(u.chance) > 0);

const FIGHTING = ["atk", "def", "mat", "mdf", "agi", "luk"];
/** How strong a piece is, in one number: its best stat, and a quarter of its others.
 *  A robe with Magic Def counts as much as a shield with Defense. */
export function gearStrength(piece: any): number {
  const stats = FIGHTING.map((k) => Math.max(0, num(piece && piece.params && piece.params[k]))).sort((a, b) => b - a);
  return Math.round(stats[0] + stats.slice(1).reduce((s, v) => s + v, 0) / 4);
}
/** What the piece adds to its wearer's Attack and Magic while its skill is used. */
export const unleashBonus = (piece: any, u: Unleash): number => Math.round((gearStrength(piece) * or(u.gear, 100)) / 100);
/** What the damage or healing is multiplied by at the end. */
export const unleashPower = (u: Unleash): number => Math.max(0, or(u.power, 100)) / 100;

/** What just happened to somebody wearing armor. */
export interface Blow {
  /** Physical, or magic. */
  phys: boolean;
  elements: string[];
  dodged?: boolean;
  fell?: boolean;
  guarding?: boolean;
}
/** Is this the moment this armor waits for? Its chance comes on top. */
export function answersBlow(u: Unleash, blow: Blow): boolean {
  const when = u.when || "";
  if (!!blow.dodged !== (when === "dodge")) return false;
  // Somebody who has fallen is only helped by what waits for exactly that.
  if (!!blow.fell !== (when === "fall")) return false;
  if (when === "phys" && !blow.phys) return false;
  if (when === "magic" && blow.phys) return false;
  if (when === "guard" && !blow.guarding) return false;
  return !u.element || blow.elements.includes(u.element);
}

/** The skill as this piece uses it: aimed at everybody, or at the wearer alone. */
export function aimedSkill(u: Unleash, skill: any): any {
  const own = ["ally", "allies", "self"].includes(skill.scope);
  if (u.aim === "all") return { ...skill, scope: own ? "allies" : "enemies" };
  // "ally" with the wearer as the target, not "self": a revive looks among the fallen.
  if (u.aim === "self" && own) return { ...skill, scope: "ally" };
  return skill;
}

/** "20% chance when hit by Fire magic: Flame Wave on all enemies", for players and authors. */
export function unleashWords(proj: any, kind: GearKind, u: Unleash): string {
  const skill = RA.byId(proj.skills || [], num(u.skillId));
  if (!skill || num(u.chance) <= 0) return "";
  const element = kind === "armor" && u.element ? elementName(proj, u.element) : "", when = u.when || "";
  const moment = kind === "weapon"
    ? when === "after" ? say("after an attack") : when === "defeat" ? say("after defeating an enemy") : say("in place of an attack")
    : when === "phys" ? (element ? say("when hit by a {element} physical attack", { element }) : say("when hit by a physical attack"))
    : when === "magic" ? (element ? say("when hit by {element} magic", { element }) : say("when hit by magic"))
    : when === "guard" ? (element ? say("when hit by {element} while guarding", { element }) : say("when hit while guarding"))
    : when === "dodge" ? (element ? say("after dodging {element}", { element }) : say("after dodging"))
    : when === "fall" ? (element ? say("after falling to {element}", { element }) : say("after falling"))
    : element ? say("when hit by {element}", { element }) : say("when hit");
  const own = ["ally", "allies", "self"].includes(skill.scope);
  const on = u.aim === "all" ? (own ? say("on the whole party") : say("on all enemies")) : u.aim === "self" && own ? say("on the wearer") : "";
  const times = num(u.times);
  const limits = [num(u.lowHp) ? say("below {n}% HP", { n: num(u.lowHp) }) : "", times ? (times === 1 ? say("once a battle") : say("{n} times a battle", { n: times })) : ""].filter(Boolean);
  const facts = [Math.min(100, num(u.chance)) + "%", ...limits].join(", ");
  return say("Unleashes {skill} {moment}", { skill: on ? skill.name + " " + on : skill.name, moment }) + " (" + facts + ")";
}
export const pieceUnleashes = (proj: any, kind: GearKind, piece: any): string[] =>
  unleashesOf(piece).map((u) => unleashWords(proj, kind, u)).filter(Boolean);
