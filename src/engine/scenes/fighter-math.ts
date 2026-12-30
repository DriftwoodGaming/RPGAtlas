/* RPGAtlas — src/engine/scenes/fighter-math.ts
   The arithmetic of a fight: a fighter's stats under traits, states and buffs, who gets
   hit, what an element does, and how much a hero's blow or a heal is worth. The battle
   screen, the online server's battles and fights on the map all ask this one copy, so
   the same sword does the same damage everywhere. Nothing here waits or draws.

   Dice are only rolled for what a fighter really has, in the order they always were.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA } from "../../shared/deps.js";
import { getFormula, mzDamageValue, mzHitRoll } from "../../shared/formula.js";
import { asNumber } from "../../shared/custom-values.js";
import { G, actorEffCarrier, actorFormulaFacade, customValue, param, skillElement, skillPowerRate, stateTraitRows } from "../state/game-state.js";
import { applyRowScale, buffRate, rowDealtScale, rowOf, scaleDamage } from "./battle-logic.js";

export interface MathHost {
  rnd(n: number): number;
  rndf(): number;
  /** Who is guarding right now. */
  guards(): { has(b: any): boolean };
  /** Hit chance from a fighter's traits, null = always hits (battle-states.ts). */
  hitPct(b: any): number | null;
  /** What gear that is using a skill by itself adds and multiplies (unleash.ts). */
  bonus(b: any, stat: string): number;
  power(b: any): number;
}
const BUFFED = ["atk", "def", "mat", "mdf", "agi", "mhp", "mmp", "luk"];

/** A fighter is a hero (as in the party) or an enemy: `{ d: database entry, hp, ... }`. */
export function createFighterMath(host: MathHost) {
  const { rnd, rndf } = host;
  const variance = (v: any): number => Math.max(1, Math.floor(v * (0.85 + rndf() * 0.3)));

  function enemyMp(en: any): number {
    if (en.mp == null) en.mp = Number(en.d.stats.mmp) || 0;
    return en.mp;
  }
  /** Everything that carries traits for this fighter: class, gear and states, or the
   *  enemy's entry and states. */
  function effCarrier(b: any): any {
    if (!b || !b.d) return actorEffCarrier(b);
    const extra = stateTraitRows(b.states);
    const own = b.d.traits || [];
    return extra.length ? { traits: [...own, ...extra] } : { traits: own };
  }
  const effRate = (b: any, type: string, key: any, fb: number): number => RA.traitRate(effCarrier(b), type, key, fb);
  const effSum = (b: any, type: string, key: any): number => RA.traitSum(effCarrier(b), type, key, 0);
  const effHas = (b: any, type: string, key: any): boolean => RA.traitsOf(effCarrier(b), type, key).length > 0;
  /** An enemy's own stat, under the stat traits of its entry and its states. */
  function enemyStat(en: any, stat: string): number {
    const base = Number(en.d.stats[stat]) || 0, r = effRate(en, "param", stat, 1);
    return r === 1 ? base : Math.max(0, Math.floor(base * r));
  }
  /** A fighter's stat with its buff level applied. */
  function bStat(b: any, stat: string): number {
    const base = b && b.d ? enemyStat(b, stat) : param(b, stat);
    const buff = b && b.buffs && b.buffs[stat];
    return (buff ? Math.max(0, Math.floor(base * buffRate(buff.level))) : base) + host.bonus(b, stat);
  }
  /** Both sides read 0 when the project never set Luck, so no chance shifts. */
  const lukOf = (b: any): number => (b ? bStat(b, "luk") : 0);
  /** Guarding, or somebody who always is (the MZ special flag). */
  const isGuarding = (b: any): boolean => host.guards().has(b) || effHas(b, "special", "guardFlag");

  /** What a damage formula may read of a fighter. */
  function battlerFacade(b: any): any {
    let f: any;
    if (!b || !b.d) f = actorFormulaFacade(b);
    else {
      const s = (stat: string) => enemyStat(b, stat);
      f = {
        atk: s("atk"), def: s("def"), mat: s("mat"), mdf: s("mdf"),
        agi: s("agi"), mhp: s("mhp"), mmp: s("mmp"),
        hp: b.hp, mp: enemyMp(b), level: 0, luk: s("luk"),
        custom: (id: number) => asNumber(customValue(b, id)),
      };
    }
    if (b && b.buffs) {
      for (const k of BUFFED) {
        const buff = b.buffs[k];
        if (buff) f[k] = Math.max(0, Math.floor(f[k] * buffRate(buff.level)));
      }
    }
    f.atk += host.bonus(b, "atk");
    f.mat += host.bonus(b, "mat");
    return f;
  }
  /** The skill's formula for these two, or null: no formula, or one that doesn't compile. */
  function formulaBase(skill: any, attacker: any, target: any): number | null {
    const f = skill && skill.formula ? getFormula(skill.formula) : null;
    if (!f) return null;
    return f.eval({
      a: battlerFacade(attacker),
      b: battlerFacade(target),
      v: (n: any) => Number(G.vars[n]) || 0,
      randomInt: rnd,
    });
  }
  /** Critical hit of a formula skill that allows them. Enemies only roll with the trait. */
  function formulaCrit(skill: any, attacker: any, target?: any): boolean {
    if (!skill || !skill.critical) return false;
    if (attacker && attacker.d && !effHas(attacker, "special", "critChance")) return false;
    const cev = target ? effSum(target, "special", "critEvade") : 0;
    return rnd(100) < effSum(attacker, "special", "critChance") * (1 - cev / 100);
  }
  /** Physical attacks miss or are dodged only where somebody has a trait for it. */
  const physToHit = (attacker: any, target: any): "hit" | "miss" | "evade" =>
    mzHitRoll({ hitPct: host.hitPct(attacker), evadePct: effSum(target, "special", "evadeChance"), rndf });
  function magicEvaded(target: any): boolean {
    const pct = effSum(target, "special", "magicEvade");
    return pct > 0 && rndf() < pct / 100;
  }
  /** The elements of the attacker's weapon arm (traits `element`/`attack:*`). */
  function attackElementKeys(b: any): string[] {
    const rows: any[] = RA.traitsOf(effCarrier(b), "element", null);
    return rows.filter((t: any) => String(t.key).startsWith("attack:")).map((t: any) => String(t.key).slice(7));
  }
  /** A skill with an element reads the target's rate for it; an attack takes the best of
   *  the attacker's own elements; none at all = 1. */
  function elementRateVs(attacker: any, target: any, skill: any): number {
    if (skill && !skill.attackElement) return effRate(target, "element", skillElement(skill), 1);
    const keys = attackElementKeys(attacker);
    if (!keys.length) return 1;
    let best = -Infinity;
    for (const k of keys) best = Math.max(best, effRate(target, "element", k, 1));
    return best;
  }
  /** The target's rate for physical or magic damage, and for all damage. */
  function dmgRateVs(target: any, skill: any): number {
    const phys = !skill || skill.type === "phys";
    return effRate(target, "special", phys ? "physDamage" : "magicDamage", 1) * effRate(target, "special", "damageTaken", 1);
  }
  /** What guarding does for an ENEMY (heroes go through actorIncomingRate). */
  const guardFactorE = (t: any): number =>
    isGuarding(t) ? 1 / (2 * Math.max(0.01, effRate(t, "special", "guardEffect", 1))) : 1;
  /** What a blow is made of: the skill's element, or those of the weapon arm. */
  function hitElements(attacker: any, skill: any): string[] {
    if (skill && !skill.attackElement) return [skillElement(skill)];
    const keys = attackElementKeys(attacker);
    return keys.length ? keys : ["physical"];
  }

  /** A hero's attack or skill lands on an enemy: how much, before barriers. */
  function heroBlow(a: any, t: any, skill: any): { dmg: number; critical: boolean } {
    let dmg: number, critical: boolean;
    const fBase = skill ? formulaBase(skill, a, t) : null;
    if (fBase != null) {
      critical = formulaCrit(skill, a, t);
      dmg = mzDamageValue({
        base: fBase, elementRate: elementRateVs(a, t, skill), critical, variance: Number(skill.variance) || 0,
        guarding: isGuarding(t), grd: effRate(t, "special", "guardEffect", 1), dmgRate: dmgRateVs(t, skill), randomInt: rnd,
      });
      if (skill.type === "phys") dmg = applyRowScale(dmg, rowDealtScale(rowOf(a)));
    } else {
      const phys = !skill || skill.type === "phys", power = Number(skill && skill.power) || 0;
      critical = phys && rnd(100) < effSum(a, "special", "critChance") * (1 - effSum(t, "special", "critEvade") / 100);
      dmg = !skill
        ? variance(bStat(a, "atk") * 2 - bStat(t, "def") * 1.2)
        : phys
          ? variance((power + bStat(a, "atk") * 2 - bStat(t, "def") * 1.2) * skillPowerRate(a, skill))
          : variance((power + bStat(a, "mat") * 2 - bStat(t, "mdf") * 1.5) * skillPowerRate(a, skill));
      if (critical) dmg = Math.max(1, Math.floor(dmg * 1.5));
      const mult = elementRateVs(a, t, skill) * dmgRateVs(t, skill) * guardFactorE(t);
      if (mult !== 1) dmg = scaleDamage(dmg, mult);
      if (phys) dmg = applyRowScale(dmg, rowDealtScale(rowOf(a)));
    }
    if (host.power(a) !== 1) dmg = scaleDamage(dmg, host.power(a));
    return { dmg, critical };
  }
  /** A hero's own spell, thrown back at them. */
  function reflectedBlow(a: any, skill: any): number {
    const base = formulaBase(skill, a, a);
    return base != null
      ? mzDamageValue({
          base, elementRate: 1, critical: false, variance: Number(skill.variance) || 0,
          guarding: isGuarding(a), grd: effRate(a, "special", "guardEffect", 1), randomInt: rnd,
        })
      : variance((Number(skill.power) || 0) + bStat(a, "mat") * 2 - bStat(a, "mdf") * 1.5);
  }
  /** What a hero's healing skill gives `t`, without its share of their biggest HP. */
  function healAmount(a: any, t: any, skill: any): number {
    const fBase = formulaBase(skill, a, t);
    let amount: number;
    if (fBase != null) {
      amount = mzDamageValue({
        base: fBase, elementRate: 1, critical: formulaCrit(skill, a, t), variance: Number(skill.variance) || 0,
        guarding: false, dmgRate: effRate(t, "special", "recovery", 1), randomInt: rnd,
      }) + (Number(skill.power) || 0);
    } else {
      amount = variance(((Number(skill.power) || 0) + bStat(a, "mat") * 1.2) * skillPowerRate(a, skill));
      const rec = effRate(t, "special", "recovery", 1);
      if (rec !== 1) amount = Math.max(0, Math.floor(amount * rec));
    }
    return Math.floor(amount * host.power(a));
  }

  return {
    variance, enemyMp, effCarrier, effRate, effSum, effHas, enemyStat, bStat, lukOf, isGuarding, battlerFacade, formulaBase, formulaCrit,
    physToHit, magicEvaded, attackElementKeys, elementRateVs, dmgRateVs, guardFactorE, hitElements, heroBlow, reflectedBlow, healAmount,
  };
}
export type FighterMath = ReturnType<typeof createFighterMath>;
