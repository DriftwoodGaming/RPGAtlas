/* RPGAtlas — src/shared/fair-level.ts
   A rough guide for authors: at about which level is this group of enemies a fair
   fight for the heroes of this game? It follows a fight round by round without dice:
   what the heroes' attacks and an ordinary spell do, and what each enemy's own Actions
   list does on average. tests-unit/monster-battles.test.ts holds it against real fights.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "./words.js";
import { getFormula } from "./formula.js";

const MOST = 99;
/** As many heroes as can fight at once, or all there are. */
const PARTY = 4;
const num = (v: any) => Number(v) || 0;
/** The rate a record's traits give, 1 = as usual. */
const rate = (e: any, type: string, key: string) =>
  (e.traits || []).reduce((r: number, t: any) => (t.type === type && t.key === key ? (r * num(t.value)) / 100 : r), 1);
const sum = (e: any, key: string) =>
  (e.traits || []).reduce((s: number, t: any) => (t.type === "special" && t.key === key ? s + num(t.value) : s), 0);
const skillOf = (proj: any, id: any) => (id ? (proj.skills || []).find((x: any) => x.id === Number(id)) : null);

/** What one use of `skill` (none = a plain attack) takes from the party, all told. */
function blow(from: any, skill: any, heroes: any[]): number {
  if (skill && skill.type === "heal") return 0;
  const formula = skill && skill.formula ? getFormula(skill.formula) : null;
  const one = (h: any) => {
    if (formula) return Math.max(0, num(formula.eval({ a: from, b: h, v: () => 0, randomInt: (n: number) => n / 2 })));
    if (!skill) return Math.max(1, num(from.atk) * 2 - h.def * 1.2);
    return Math.max(1, skill.type === "phys" ? num(skill.power) + num(from.atk) * 2 - h.def : num(skill.power) + num(from.mat) * 2 - h.mdf * 1.5);
  };
  const all = heroes.reduce((s: number, h: any) => s + one(h), 0) * Math.max(1, num(skill && skill.hits));
  // A bad state costs the party turns and health as well.
  const state = skill && skill.stateId && skill.stateOp !== "remove" ? 1 + (skill.stateChance == null ? 100 : num(skill.stateChance)) / 300 : 1;
  return (skill && skill.scope === "enemies" ? all : all / heroes.length) * state;
}

/** The share of their health the heroes lose while beating these enemies at `level`,
 *  or Infinity when they never would. */
export function costOfFight(proj: any, enemies: any[], level: number): number {
  const heroes = (proj.actors || []).slice(0, PARTY).map((a: any) => {
    const c = (proj.classes || []).find((x: any) => x.id === a.classId) || (proj.classes || [])[0];
    const at = (k: string) => (c ? num(c.base && c.base[k]) + num(c.growth && c.growth[k]) * (level - 1) : 10 + level * 2);
    // Better gear comes with the levels.
    return { level, mhp: Math.max(1, at("mhp")), hp: at("mhp"), mp: at("mmp"), agi: at("agi"), luk: at("luk"),
      atk: at("atk") + 4 + level * 0.8, def: at("def") + 3 + level * 0.7, mat: at("mat") + 2 + level * 0.5, mdf: at("mdf") + 1 + level * 0.4 };
  });
  if (!heroes.length || !enemies.length) return Infinity;
  const spell = 14 + level * 1.4; // what an ordinary spell adds
  // The elements of the spells they know by now: a party with nothing but Fireball has a hard time with fire imps.
  const known = new Set<string>((proj.actors || []).slice(0, PARTY).flatMap((a: any) => (((proj.classes || []).find((x: any) => x.id === a.classId) || {}).learnings || [])
    .filter((l: any) => num(l.level) <= level).map((l: any) => skillOf(proj, l.skillId)).filter((s: any) => s && s.type === "magic" && s.element).map((s: any) => s.element)));
  // What each enemy does to the party in a round, and once as it falls.
  const hits = enemies.map((f) => {
    const from = { level, hp: 1, mp: 0, ...(f.stats || {}) };
    const rows = (f.actions || []).length ? f.actions : [{ skillId: 0, weight: 1 }];
    let total = 0, weights = 0;
    for (const a of rows) {
      const often = (num(a.weight) || 1) * (a.cond && a.cond.kind !== "always" ? 0.5 : 1) * (a.times ? 0.5 : 1);
      weights += often;
      // Getting ready takes a turn; a friend who comes to help hits as well.
      total += often * (a.act ? (a.act === "call" ? blow(from, null, heroes) : 0) : blow(from, skillOf(proj, a.skillId), heroes) / (a.ready ? 2 : 1));
    }
    return {
      round: (total / weights) * (1 + sum(f, "actionTimes") / 100) * (1 + sum(f, "critChance") / 200),
      last: sum(f, "fallSkill") ? blow(from, skillOf(proj, sum(f, "fallSkill")), heroes) : 0,
    };
  });
  let rounds = 0, lost = 0;
  enemies.forEach((e, i) => {
    // The heroes beat them one at a time, and those still standing hit back.
    const st = e.stats || {}, shut = 1 - Math.min(60, sum(e, "evadeChance")) / 100;
    const magic = known.size ? Math.max(...[...known].map((el) => ((e.traits || []).some((t: any) => t.key === "absorb:" + el) ? 0 : rate(e, "element", el)))) : 1;
    const dealt = heroes.reduce((s: number, h: any) => s + Math.max(1,
      (h.atk * 2 - num(st.def) * 1.2) * rate(e, "special", "physDamage") * rate(e, "element", "physical") * shut,
      ((spell + h.mat * 2 - num(st.mdf) * 1.5) * rate(e, "special", "magicDamage")) * 0.8 * Math.min(1, magic)), 0) * rate(e, "special", "damageTaken");
    // Nobody is beaten in less than half a round: orders are given to one enemy at a time.
    const took = Math.max(0.5, (num(st.mhp) * (1 + sum(e, "riseAgain") / 100) * (1 + sum(e, "splitChance") / 100)) / Math.max(1, dealt) + (sum(e, "hpRegen") ? 0.3 : 0));
    for (let k = i; k < enemies.length; k++) lost += hits[k].round * took;
    lost += hits[i].last * 0.6; // often enough somebody guards, or heals it before it matters
    rounds += took;
  });
  return rounds > 40 ? Infinity : lost / heroes.reduce((s: number, h: any) => s + h.mhp, 0);
}

/** The lowest level at which the heroes win with a good part of their health left. */
export function fairLevel(proj: any, enemies: any[]): number {
  const list = enemies.filter(Boolean), boss = list.some((e) => e.boss); // a boss may hurt more: people heal
  for (let level = 1; level < MOST; level++) if (costOfFight(proj, list, level) <= (boss ? 0.75 : 0.45)) return level;
  return MOST;
}
export const fairWords = (proj: any, enemies: any[]): string => {
  if (!enemies.filter(Boolean).length) return "";
  const level = fairLevel(proj, enemies);
  const heroes = Math.min(PARTY, (proj.actors || []).length);
  return level >= MOST ? say("Too strong for any party") : heroes === 1 ? say("A fair fight at about level {level} for one hero", { level }) : say("A fair fight at about level {level} for {n} heroes", { level, n: heroes });
};
