/* RPGAtlas — src/engine/scenes/hero-turn.ts
   What a hero's order does to one target: a blow with everything that can happen to it
   (a miss, a counterattack, a reflected spell, drained HP, states), and a helping skill.
   Online battles and fights on the map share it. Who is chosen, in which order, and what
   it looks like is up to the caller. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA } from "../../shared/deps.js";
import { skillMpCost, actorIncomingRate } from "../state/game-state.js";
import { foeName, foeStanding, ownSide, scaleDamage } from "./battle-logic.js";
import type { FighterMath } from "./fighter-math.js";

export interface HeroHost {
  proj: any;
  rndf(): number;
  math: FighterMath;
  /** createBattleStates */
  states: any;
  tpActive: boolean;
  /** Takes the HP off an enemy; answers with what got through its barriers. */
  hurtFoe(en: any, dmg: number): number;
  afterHpDamage(b: any, dmg: number, elements: string[]): Promise<void>;
  skillExtras(eff: any, target: any, user: any): Promise<void>;
  say(text: string): void;
  /** For whoever draws the fight. */
  show?: {
    miss?(t: any): void;
    blow?(t: any, dmg: number, critical: boolean): void;
    mp?(t: any, amount: number): void;
    heal?(t: any, amount: number): void;
  };
}

export function createHeroTurns(host: HeroHost) {
  const { proj, rndf, math, states, tpActive, show = {} } = host;
  const { bStat, effSum, effCarrier, variance } = math;
  const log = (text: string): void => host.say(text);
  const takes = (name: string, dmg: number): string => name + (dmg > 0 ? " takes " + dmg + "!" : " takes no damage!");
  const cap = (n: number, most: number): number => Math.max(0, Math.min(most, n));

  /** Pays the skill's MP and TP; false = not enough, nothing was paid. */
  function pay(a: any, skill: any): boolean {
    const cost = skillMpCost(a, skill), tcost = tpActive ? Number(skill.tpCost) || 0 : 0, tp = Number(a.tp) || 0;
    if (a.mp < cost || tp < tcost) return false;
    a.mp -= cost;
    if (tcost) a.tp = tp - tcost;
    return true;
  }
  /** The skill a plain attack turns into through a trait, or null. */
  function attackSkill(a: any): any {
    const rows: any[] = RA.traitsOf(effCarrier(a), "special", "attackSkill");
    const s = rows.length ? RA.byId(proj.skills, Number(rows[rows.length - 1].value) || 0) : null;
    return s && s.type !== "heal" && !ownSide(s) ? s : null;
  }

  /** `a` strikes one enemy up to `hits` times. `scale` is for blows weaker or stronger
   *  than usual. Answers with the strikes left over once the enemy is down. */
  async function strike(
    a: any, t: any, skill: any, hits = 1, scale = 1, standing: () => boolean = () => a.hp > 0,
  ): Promise<{ landed: boolean; left: number; dmg: number; critical: boolean }> {
    const phys = !skill || skill.type === "phys";
    const nothing = { landed: false, left: 0, dmg: 0, critical: false };
    const hurtHero = async (dmg: number, elements: string[]): Promise<void> => {
      const took = states.lose(a, dmg);
      log(takes(a.name, took));
      if (show.blow) show.blow(a, took, false);
      await host.afterHpDamage(a, took, elements);
      if (a.hp <= 0) log(a.name + " falls!");
    };
    if (phys) {
      const cnt = effSum(t, "special", "counterAttack");
      if (cnt > 0 && a.hp > 0 && rndf() < cnt / 100) {
        log(foeName(t) + " counters " + a.name + "'s attack!");
        const raw = variance(bStat(t, "atk") * 2 - bStat(a, "def") * 1.2);
        await hurtHero(scaleDamage(raw, actorIncomingRate(a, "physical", math.isGuarding(a), "phys")), math.hitElements(t, null));
        return nothing;
      }
    } else if (skill.type !== "heal") {
      const mrf = effSum(t, "special", "magicReflect");
      if (mrf > 0 && a.hp > 0 && rndf() < mrf / 100) {
        log(foeName(t) + " reflects " + skill.name + "!");
        await hurtHero(math.reflectedBlow(a, skill), math.hitElements(a, skill));
        return nothing;
      }
    }
    let landed = false, left = hits, total = 0, anyCritical = false;
    while (left > 0 && foeStanding(t) && standing()) {
      left--;
      if (phys && math.physToHit(a, t) !== "hit") {
        log(a.name + (skill ? "'s " + skill.name : "'s attack") + " misses " + foeName(t) + "!");
        if (show.miss) show.miss(t);
        continue;
      }
      if (!phys && math.magicEvaded(t)) {
        log(foeName(t) + " evades " + skill.name + "!");
        if (show.miss) show.miss(t);
        continue;
      }
      landed = true;
      const blow = math.heroBlow(a, t, skill);
      let dmg = scale === 1 ? blow.dmg : scaleDamage(blow.dmg, scale);
      const dtype = skill && skill.dmgType;
      if (dtype === "mp" || dtype === "mpDrain") {
        const dealt = Math.min(math.enemyMp(t), dmg);
        t.mp = math.enemyMp(t) - dealt;
        if (dtype === "mpDrain") a.mp = cap(a.mp + dealt, bStat(a, "mmp"));
        log(a.name + " casts " + skill.name + " — " + foeName(t) + " loses " + dealt + " MP!");
        if (show.mp) show.mp(t, -dealt);
        continue;
      }
      if (await states.drinksIn(t, dmg, math.hitElements(a, skill))) {
        landed = false;
        continue;
      }
      const had = t.hp;
      dmg = host.hurtFoe(t, dmg);
      total += dmg;
      anyCritical = anyCritical || blow.critical;
      const drained = dtype === "hpDrain" ? Math.min(had, dmg) : 0;
      log(a.name + (skill ? " casts " + skill.name : " attacks") + " — " + takes(foeName(t), dmg));
      if (show.blow) show.blow(t, dmg, blow.critical);
      await host.afterHpDamage(t, dmg, math.hitElements(a, skill));
      if (drained > 0 && a.hp > 0) {
        a.hp = cap(a.hp + drained, bStat(a, "mhp"));
        log(a.name + " absorbs " + drained + " HP!");
        if (show.heal) show.heal(a, drained);
      }
      if (!t.alive) log(foeName(t) + " is defeated!");
      if (phys) await states.afterBlow(a, t, Math.min(had, dmg));
    }
    if (landed) {
      await states.applySkillState(skill, t, a);
      if (!skill || skill.attackStates) await states.applyAttackStates(a, t);
      if (skill) await host.skillExtras(skill, t, a);
    }
    return { landed, left, dmg: total, critical: anyCritical };
  }

  /** `a` uses a helping skill on one hero. */
  async function help(a: any, t: any, skill: any): Promise<void> {
    const wasFallen = t.hp <= 0;
    if (wasFallen && !skill.revive) return;
    let amount = math.healAmount(a, t, skill);
    if (skill.dmgType === "mp" && !wasFallen) {
      t.mp = cap(t.mp + amount, bStat(t, "mmp"));
      log(a.name + " casts " + skill.name + " — " + t.name + " recovers " + amount + " MP!");
      if (show.mp) show.mp(t, amount);
    } else {
      if (skill.powerPct) amount += Math.floor((bStat(t, "mhp") * skill.powerPct) / 100);
      t.hp = cap(t.hp + amount, bStat(t, "mhp"));
      if (!amount) log(a.name + " casts " + skill.name + " on " + t.name + "!");
      else log(a.name + " casts " + skill.name + " — " + t.name + (wasFallen ? " is revived with " + amount + " HP!" : " recovers " + amount + " HP!"));
      if (amount && show.heal) show.heal(t, amount);
    }
    await states.applySkillState(skill, t, a);
    await host.skillExtras(skill, t, a);
  }

  return { pay, attackSkill, strike, help };
}
