/* RPGAtlas — src/engine/scenes/fight-rules.ts
   The battle rules at work in a fight on the map. Nothing is worked out here: hitting,
   elements, states, gear that unleashes a skill, enemies that call for help all come
   from the same files the battle screen uses. This file only wires them to a fight in
   which nobody takes turns, and tells `view` what there is to see.

   The rules are written with waiting in mind (the battle screen shows every line), so
   what happens is put in a queue and done one after the other, between two ticks.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say as phrase } from "../../shared/words.js";
import { MAP_BLOW } from "../../shared/map-foe.js";
import { rnd, rndf } from "../util.js";
import { ctx } from "../state/engine-context.js";
import { G, onEnemyKilled } from "../state/game-state.js";
import { MAX_TP, allyToHelp, foeName, ownSide, scaleDamage, tpDamageCharge } from "./battle-logic.js";
import { createBattleStates } from "./battle-states.js";
import { createEnemyTurns } from "./enemy-turn.js";
import { createFighterMath } from "./fighter-math.js";
import { createHeroTurns } from "./hero-turn.js";
import { createSkillExtras } from "./skill-extras.js";
import { createUnleashes } from "./unleash.js";

/** What the map shows of it. A fighter is a hero of the party or an enemy ({ d, hp, … }). */
export interface FightView {
  hit(b: any, dmg: number, how: { critical?: boolean; rate?: number; color?: string }): void;
  heal(b: any, amount: number, unit: "HP" | "MP"): void;
  /** A word over somebody: "MISS", "GUARD", "ATK↑", the name of a state. */
  note(b: any, text: string, color?: string): void;
  /** A skill goes off, with everybody it is aimed at. */
  cast(by: any, on: any[], skill: any): void;
  /** Gear uses a skill by itself. */
  flare(hero: any, piece: any): void;
  /** An enemy came to help the one called `by`, or split off it. */
  joined(en: any, by: any): void;
  /** The enemies near a hero, the nearest first. */
  near(hero: any): any[];
  commonEvent(id: number): Promise<unknown>;
}

/** A plain attack with Magic instead of Attack, for staffs and wands. */
const MAGIC_BLOW = { type: "magic", get name() { return phrase("Magic"); }, power: 0, scope: "enemy", attackElement: true, attackStates: true };

export interface HeroBlow {
  /** Times an ordinary attack. */
  power: number;
  magic?: boolean;
  skill?: any;
  /** Runs once it is known what came of it. */
  done?(en: any, out: { landed: boolean; dmg: number; critical: boolean }): void;
}

export function createFightRules(view: FightView) {
  const proj = ctx.proj;
  /** Every enemy that is part of this fight. */
  const enemies: any[] = [];
  const guards = new Set<any>();
  let turn = 1;
  /** How the blow that is being struck right now compares to an ordinary one. */
  let blow = { power: 1, fixed: 0 };
  /** The enemy that acts or was hurt last: helpers turn up next to it. */
  let origin: any = null;

  const isEnemy = (b: any): boolean => !!b.d;
  const alive = (b: any): boolean => (isEnemy(b) ? b.alive : b.hp > 0);
  const name = (b: any): string => (isEnemy(b) ? foeName(b) : b.name);
  const heroes = (): any[] => G.party.filter((a: any) => a.hp > 0);
  const standing = (): any[] => enemies.filter((en) => en.alive && !en.escaped);
  const quiet = async (): Promise<void> => {};
  const cap = (n: number, most: number): number => Math.max(0, Math.min(most, n));

  const math = createFighterMath({
    rnd, rndf, guards: () => guards,
    hitPct: (b) => states.hitPct(b),
    bonus: (b, stat) => unleashes.bonus(b, stat),
    power: (b) => unleashes.power(b),
  });
  const { bStat, effSum, effRate, effHas, effCarrier } = math;
  const tpActive = !!proj.system.displayTp ||
    [...(proj.skills || []), ...(proj.items || [])].some((s: any) => s && (s.tpCost || s.gainTp));
  function clampVitals(b: any): void {
    b.hp = Math.min(b.hp, bStat(b, "mhp"));
    if (!isEnemy(b) || b.mp != null) b.mp = Math.min(b.mp, bStat(b, "mmp"));
  }
  function gainTp(b: any, amount: number): void {
    if (tpActive && amount) b.tp = cap((Number(b.tp) || 0) + Math.round(amount), MAX_TP);
  }
  function hurtFoe(en: any, dmg: number): number {
    const was = en.alive, took = states.lose(en, dmg);
    if (en.hp <= 0) {
      en.hp = 0;
      en.alive = false;
    }
    if (was && !en.alive) onEnemyKilled(en.d.id);
    return took;
  }
  async function afterHpDamage(b: any, dmg: number, elements: string[] = []): Promise<void> {
    if (dmg > 0 && tpActive && alive(b)) gainTp(b, tpDamageCharge(dmg, bStat(b, "mhp"), effRate(b, "special", "tpCharge", 1)));
    await states.afterHit(b, dmg, elements);
    if (!isEnemy(b)) return;
    origin = b;
    // A training dummy only stands there: it never splits in two.
    if (!(b.rt && b.rt.combat && b.rt.combat.foe.kind === "dummy")) await foeTurns.afterHurt(b, dmg);
  }
  const addHp = (b: any, amount: number): void => {
    b.hp = Math.min(bStat(b, "mhp"), b.hp + amount);
    view.heal(b, amount, "HP");
  };

  const states = createBattleStates({
    proj, rnd, rndf, isEnemy, alive, name, clampVitals,
    everyone: () => [...heroes(), ...standing()],
    friends: (b) => (isEnemy(b) ? standing() : heroes()),
    carrier: effCarrier,
    stat: bStat,
    say: quiet,
    async hurt(b, amount, look) {
      const took = isEnemy(b) ? hurtFoe(b, amount) : states.lose(b, amount);
      view.hit(b, took, { color: look && look.color });
      return took;
    },
    heal: addHp,
    addMp(b, amount) {
      b.mp = cap((isEnemy(b) ? math.enemyMp(b) : b.mp) + amount, bStat(b, "mmp"));
    },
    addTp: gainTp,
    landed: (b, d) => view.note(b, d.name, d.color),
    note: (b, text) => view.note(b, text),
  });
  const skillExtras = createSkillExtras({ proj, rndf, math, alive, name, clampVitals, gainTp, say: quiet, changed: (b, words) => view.note(b, words) });
  const heroTurns = createHeroTurns({
    proj, rndf, math, states, tpActive, hurtFoe, afterHpDamage, skillExtras,
    say: () => {},
    show: {
      miss: (t) => view.note(t, phrase("MISS")),
      blow: (t, dmg, critical) => view.hit(t, dmg, { critical }),
      mp: (t, amount) => (amount < 0 ? view.note(t, amount + " " + phrase("MP")) : view.heal(t, amount, "MP")),
      heal: (t, amount) => view.heal(t, amount, "HP"),
    },
  });
  const unleashes = createUnleashes({
    proj, rndf, enemies, heroes, obey,
    fallen: () => G.party.filter((a: any) => a.hp <= 0),
    carrier: effCarrier,
    stat: bStat,
    get states() { return states; },
    say: quiet,
    flare: view.flare,
  });
  const foeTurns = createEnemyTurns({
    proj, rnd, rndf, enemies, tpActive, states, afterHpDamage, skillExtras,
    variance: math.variance, formulaBase: math.formulaBase, formulaCrit: math.formulaCrit,
    physToHit: math.physToHit, magicEvaded: math.magicEvaded, hitElements: math.hitElements,
    elementRate: math.elementRateVs, dmgRate: math.dmgRateVs, guardFactor: math.guardFactorE, guarding: math.isGuarding,
    substitute: () => null, // nobody can jump in the way of what is already there
    heldOrder: () => null,
    struck: unleashes.struck,
    foes: standing,
    heroes: () => heroes().slice(0, 1), // the hero the player is; friends keep out of the way
    turn: () => turn,
    switches: () => G.switches,
    partyLevel: () => G.party.reduce((m: number, a: any) => Math.max(m, a.level || 1), 1),
    guards: () => guards,
    carrier: effCarrier,
    stat: bStat,
    mp: (b) => (isEnemy(b) ? math.enemyMp(b) : b.mp),
    tp: (b) => Number(b.tp) || 0,
    hurtHero(t, dmg) {
      const own = blow.fixed ? blow.fixed / (math.isGuarding(t) ? 2 : 1) : dmg > 0 ? scaleDamage(dmg, MAP_BLOW * blow.power) : dmg;
      return states.lose(t, dmg > 0 ? Math.max(1, Math.round(own)) : dmg);
    },
    async hurtFoe(en, dmg) {
      const took = hurtFoe(en, dmg);
      view.hit(en, took, {});
      return took;
    },
    commonEvent: view.commonEvent,
    say: quiet,
    uses: (who, skill) => phrase("{name} uses {name2}", { name: who, name2: skill.name }),
    show: {
      announce(en, skill) { if (skill) view.note(en, skill.name, skill.color); },
      step() {}, burst() {}, miss() {}, flash() {}, readying() {}, refresh() {},
      float(b, text, kind) {
        // Numbers over a hero come from landed(), with their colors; these are the rest.
        if (kind === "heal") view.note(b, text, "#8af0a0");
        else if (text !== phrase("GUARD")) view.note(b, text);
      },
      animation: async (en, on, skill) => { view.cast(en, on, skill); return true; },
      hasAnimation: () => false,
      spell: async (en, on, skill) => view.cast(en, on, skill),
      blow: quiet,
      landed() {},
      joined: (en) => view.joined(en, origin),
    },
  });

  // ---- what heroes do ----
  /** One hero strikes everybody the blow reached. Only the first of them can wake up a
   *  weapon that unleashes something. */
  async function strike(a: any, list: any[], how: HeroBlow): Promise<void> {
    const attack = !how.skill;
    const skill = how.skill || heroTurns.attackSkill(a) || (how.magic ? MAGIC_BLOW : null);
    let hits = Math.max(1, Math.floor(Number(skill && skill.hits) || 1));
    if (attack) hits += Math.max(0, Math.floor(effSum(a, "special", "attackTimes") / 100));
    const one = async (en: any): Promise<void> => {
      const out = await heroTurns.strike(a, en, skill, hits, how.power);
      if (how.done) how.done(en, out);
    };
    for (let i = 0; i < list.length; i++) {
      const en = list[i];
      if (!en.alive || a.hp <= 0) continue;
      if (attack && !i) await unleashes.attack(a, en, () => one(en));
      else await one(en);
    }
  }
  /** Who a helping skill or item would help the most, or null. */
  function helped(a: any, skill: any): any {
    if (skill.revive) return G.party.find((m: any) => m.hp <= 0) || null;
    if (skill.scope === "self") return states.helps(skill, a, a.mp) ? a : null;
    return allyToHelp(heroes().filter((m: any) => states.helps(skill, m, m.mp)), null, (m) => m.hp / Math.max(1, bStat(m, "mhp")));
  }
  /** Carry out an order at once: what gear unleashes, and skills that need no aim. */
  async function obey(order: any): Promise<void> {
    const { actor: a, skill } = order;
    if (ownSide(skill)) {
      const on = skill.scope === "allies" ? (skill.revive ? G.party.filter((m: any) => m.hp <= 0) : heroes()) : [order.target || helped(a, skill)].filter(Boolean);
      view.cast(a, on, skill);
      for (const t of on) await heroTurns.help(a, t, skill);
    } else if (skill.escapeBattle) {
      for (const en of enemies) en.lost = true;
    } else {
      const on = skill.scope === "enemies" ? view.near(a) : [order.target].filter((en: any) => en && en.alive);
      view.cast(a, on, skill);
      await strike(a, on, { power: 1, skill });
    }
    if (skill.commonEventId) await view.commonEvent(Number(skill.commonEventId));
  }

  // ---- the queue ----
  let queue: Promise<unknown> = Promise.resolve();
  const run = (job: () => Promise<unknown>): Promise<unknown> => (queue = queue.then(job).catch((err) => console.error(err)));

  return {
    enemies, math, states, heroTurns, foeTurns, guards, helped,
    turn: () => turn,
    /** Everything asked for so far has happened. */
    settled: (): Promise<unknown> => queue,
    join(en: any): void {
      if (enemies.includes(en)) return;
      en.i = enemies.length;
      enemies.push(en);
      foeTurns.wear(en);
    },
    strike: (a: any, list: any[], how: HeroBlow) => run(() => strike(a, list, how)),
    /** A skill that works at once. `paid` = its cost was taken already. */
    use: (a: any, skill: any, target?: any) => run(() => obey({ actor: a, skill, target })),
    /** An enemy's blow reached `hero`, or its skill for its own side goes off. */
    act: (en: any, order: any, hero: any, power: number, fixed = 0, guarded = false) => run(async () => {
      if (!en.alive && !order.last) return;
      if (guarded) guards.add(hero);
      origin = en;
      blow = { power, fixed };
      const had = hero ? hero.hp : 0;
      try {
        await foeTurns.obey({ ...order, enemy: en, target: hero });
      } finally {
        blow = { power: 1, fixed: 0 };
        if (guarded) guards.delete(hero);
      }
      if (hero && hero.hp < had) view.hit(hero, had - hero.hp, { rate: math.elementRateVs(en, hero, order.skill || null) });
    }),
    /** A round has passed: states tick, buffs wear off. */
    round: () => run(async () => {
      turn++;
      await states.tickStates();
    }),
    /** Whoever fell and has a skill for that moment uses it. */
    lastActs: () => run(() => foeTurns.lastActs()),
    /** Nobody is fighting any more. */
    end: () => run(async () => {
      for (const a of G.party) states.afterBattle(a);
      for (const a of G.party) clampVitals(a);
      enemies.length = 0;
    }),
    holdOf: (b: any) => (states.cannotAct(b) ? states.heldBy(b) : null),
    has: effHas,
  };
}
export type FightRules = ReturnType<typeof createFightRules>;
