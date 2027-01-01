/* RPGAtlas — src/editor/hero-library.ts
   The ready-made skills and classes (RA.HERO_SKILL_ROWS and RA.HERO_CLASSES in
   js/data.js, and the monsters' skills) and this project. A new project starts with
   all of them. An older one takes the ones its author picks; a copy brings the states
   and animations it needs, found again by name, because ids differ from game to game.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "./i18n";
import { elementName, skillTypeName, stateName } from "../shared/trait-words";
import { stockLimits } from "./gear-library";
import { porter } from "./monster-library";

export const MONSTER_SKILLS = "Monsters", OWN_SKILLS = "Your own";

/** The heading each built-in skill stands under: the first class that learns it. */
export function skillHeadings(stock: any): Map<string, string> {
  const heading = new Map<string, string>();
  for (const c of stock.classes) for (const l of c.learnings) {
    const s = stock.skills.find((x: any) => x.id === l.skillId);
    if (s && !heading.has(s.name)) heading.set(s.name, c.name);
  }
  for (const s of stock.skills) if (!heading.has(s.name)) heading.set(s.name, MONSTER_SKILLS);
  return heading;
}
export const skillHeadingOrder = (stock: any): string[] => [OWN_SKILLS, ...stock.classes.map((c: any) => c.name), MONSTER_SKILLS];

export function missingSkills(project: any, stock: any): any[] {
  const names = new Set((project.skills || []).map((s: any) => s.name));
  return stock.skills.filter((s: any) => !names.has(s.name));
}
/** Copy built-in skills into the project. Returns the ids they have there; one the
 *  project already has (by its name) stays as it is. */
export function addBuiltInSkills(project: any, wanted: any[], stock: any): number[] {
  const bring = porter(project, stock);
  return wanted.map((s) => bring.skill(s.id));
}
/** Copy a built-in class with its skills into the project, or give the class `into`
 *  its skills and traits: that one keeps its name, icon, stats and equipment. */
export function addBuiltInClass(project: any, theirs: any, stock: any, into?: any): any {
  const bring = porter(project, stock), list: any[] = (project.classes = project.classes || []);
  const learnings = theirs.learnings.map((l: any) => ({ ...l, skillId: bring.skill(l.skillId) }));
  const traits = JSON.parse(JSON.stringify(theirs.traits)).flatMap(bring.trait);
  if (into) return Object.assign(into, { learnings, traits });
  const c = { ...JSON.parse(JSON.stringify(theirs)), id: list.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1, learnings, traits };
  const cannotWear = stockLimits(project, stock, theirs);
  if (Object.keys(cannotWear).length) c.cannotWear = cannotWear; else delete c.cannotWear;
  list.push(c);
  return c;
}

const SCOPES: Record<string, string> = { enemy: t("one enemy"), enemies: t("all enemies"), ally: t("one ally"), allies: t("all allies"), self: t("the user") };
/** What a skill does, a short sentence each. `proj` is where its ids are from. */
export function skillFacts(proj: any, s: any): string[] {
  const heals = s.type === "heal", nothing = !s.powerPct && String(s.formula || "").trim() === "0", at = SCOPES[s.scope] || SCOPES.enemy;
  const share = /\) \* ([\d.]+)\)$/.exec(String(s.formula || "")), hits = Number(s.hits) || 1;
  const facts = [
    (nothing ? (s.stateId && s.stateOp !== "remove" ? t("On {who}: {state}", { who: at, state: stateName(proj, s.stateId) }) : t("On {who}", { who: at }))
      : t(heals ? "Heals {who}, power {power}" : "{type} damage to {who}, power {power}", { type: skillTypeName(proj, s.type), who: at, power: (s.power || 0) + (s.powerPct ? " + " + s.powerPct + "% HP" : "") })),
    t("Costs {n} MP", { n: s.mp || 0 }),
  ];
  if (hits > 1) facts.push(share ? t("Hits {n} times, {pct}% each", { n: hits, pct: Math.round(Number(share[1]) * 100) }) : t("Hits {n} times", { n: hits }));
  if (s.element && s.element !== "physical" && !heals) facts.push(t("Element: {name}", { name: elementName(proj, s.element) }));
  if (s.dmgType === "hpDrain") facts.push(t("Gives the damage to the user as HP"));
  if (s.dmgType === "mpDrain") facts.push(t("Takes MP and gives it to the user"));
  if (s.critical) facts.push(t("Can be a critical hit"));
  if (s.revive) facts.push(t("Brings back a fallen ally"));
  if (s.escapeBattle) facts.push(t("Escapes from the battle"));
  if (s.stateOp === "cure") facts.push(t("Cures every bad state"));
  else if (s.stateOp === "dispel") facts.push(t("Removes every good state"));
  else if (s.stateId && !nothing) facts.push(s.stateOp === "remove" ? t("Cures {state}", { state: stateName(proj, s.stateId) }) : (s.stateChance == null ? 100 : s.stateChance) < 100 ? t("{state}, {n}% of the time", { state: stateName(proj, s.stateId), n: s.stateChance }) : stateName(proj, s.stateId));
  return facts;
}
