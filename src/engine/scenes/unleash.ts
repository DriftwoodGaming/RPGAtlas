/* RPGAtlas — src/engine/scenes/unleash.ts
   Weapon Unleash and Armor Unleash at work in a battle: worn gear that uses a skill by
   itself, now and then. The battle scene and the online server's battles both use this
   one copy; the rules without a battle are in shared/unleash.ts.

   Dice are only rolled for a piece that has a skill to unleash and could use it now, so
   a project without any plays as before. An unleashed skill costs no MP or TP, works
   while its wearer is silenced (the gear does it), and never sets off another.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say as phrase } from "../../shared/words.js";
import { RA } from "../../shared/deps.js";
import type { GearKind } from "../../shared/equip-slots.js";
import type { Unleash } from "../../shared/schema.js";
import { aimedSkill, answersBlow, unleashBonus, unleashesOf, unleashPower, type Blow } from "../../shared/unleash.js";
import { activeGear } from "../state/game-state.js";
import { allyToHelp, foeToHit, ownSide } from "./battle-logic.js";
import type { createBattleStates } from "./battle-states.js";

/** One hero whom an enemy's action was aimed at, and what came of it. */
export interface Struck extends Blow { hero: any }

export interface UnleashHost {
  proj: any;
  rndf(): number;
  /** Every enemy, standing or not; heroes standing; and those who have fallen. */
  enemies: any[];
  heroes(): any[];
  fallen(): any[];
  carrier(b: any): any;
  stat(b: any, key: string): number;
  /** Read when needed: the battle makes them after this. */
  readonly states: ReturnType<typeof createBattleStates>;
  /** Carry out an order, as the battle does for its fighters. */
  obey(order: any): Promise<void>;
  say(text: string, ms: number): Promise<void>;
  /** Show that this hero's gear is doing something. */
  flare?(hero: any, piece: any): void;
}

export function createUnleashes(host: UnleashHost) {
  const { proj } = host;
  const times = new Map<any, Map<Unleash, number>>();
  const timesUsed = (hero: any, u: Unleash) => (times.get(hero) && times.get(hero)!.get(u)) || 0;
  /** What is being unleashed at this moment. */
  let now: { hero: any; add: number; power: number } | null = null;

  const rate = (hero: any, key: string) => RA.traitRate(host.carrier(hero), "special", key, 1);
  const share = (b: any) => b.hp / Math.max(1, host.stat(b, "mhp"));

  interface Row { hero: any; piece: any; u: Unleash; skill: any }
  /** The rows of one kind of gear this hero wears, in the order of the slots. */
  function rowsOf(hero: any, kind: GearKind): Row[] {
    const rows: Row[] = [];
    for (const g of activeGear(hero)) {
      if (g.slot.kind !== kind) continue;
      for (const u of unleashesOf(g.piece)) {
        const skill = RA.byId(proj.skills, Number(u.skillId));
        if (skill) rows.push({ hero, piece: g.piece, u, skill: aimedSkill(u, skill) });
      }
    }
    return rows;
  }

  /** The order that uses this skill, or null when it would do nothing for anybody. */
  function orderFor(r: Row, kind: GearKind, at: any): any {
    const { hero, skill, u } = r, order = { type: "skill", actor: hero, skill, forced: true, unleashed: true };
    if (skill.escapeBattle) return order;
    if (!ownSide(skill)) {
      const foe = foeToHit(host.enemies, at);
      return foe ? { ...order, target: foe } : null;
    }
    if (skill.revive) {
      const down = host.fallen();
      if (skill.scope !== "ally") return down.length ? order : null;
      const who = u.aim === "self" ? (hero.hp <= 0 ? hero : null) : allyToHelp(down, hero, share);
      return who ? { ...order, target: who } : null;
    }
    const works = (b: any) => b.hp > 0 && (!!skill.commonEventId || host.states.helps(skill, b, b.mp));
    if (skill.scope === "allies") return host.heroes().some(works) ? order : null;
    // Armor looks after its wearer; a weapon after whoever is hurt most.
    if (skill.scope === "self" || u.aim === "self") return works(hero) ? { ...order, target: hero } : null;
    const who = allyToHelp(host.heroes().filter(works), kind === "armor" ? hero : null, share);
    return who ? { ...order, target: who } : null;
  }

  /** Does this row go off now? Answers with what to do. The dice come last. */
  function goesOff(r: Row, kind: GearKind, at: any): any {
    const { hero, u } = r;
    if (Number(u.times) > 0 && timesUsed(hero, u) >= Number(u.times)) return null;
    if (Number(u.lowHp) > 0 && share(hero) * 100 > Number(u.lowHp)) return null;
    const order = orderFor(r, kind, at);
    return order && host.rndf() * 100 < Number(u.chance) * rate(hero, "unleashChance") ? order : null;
  }

  async function unleash(r: Row, order: any): Promise<void> {
    const { hero, piece, u, skill } = r;
    if (!times.has(hero)) times.set(hero, new Map());
    times.get(hero)!.set(u, timesUsed(hero, u) + 1);
    if (host.flare) host.flare(hero, piece);
    const words = u.say
      ? String(u.say).split("{name}").join(hero.name).split("{gear}").join(piece.name).split("{skill}").join(skill.name)
      : phrase("{name}'s {name2} unleashes {name3}!", { name: hero.name, name2: piece.name, name3: skill.name });
    await host.say(words, 700);
    now = { hero, add: unleashBonus(piece, u), power: unleashPower(u) * rate(hero, "unleashPower") };
    try {
      await host.obey(order);
    } finally {
      now = null;
    }
  }

  return {
    /** Added to a fighter's stat for as long as their gear is using a skill. */
    bonus: (b: any, stat: string): number => (now && now.hero === b && (stat === "atk" || stat === "mat") ? now.add : 0),
    /** What this fighter's damage and healing are multiplied by right now. */
    power: (b: any): number => (now && now.hero === b ? now.power : 1),

    /** A hero attacks. `attack` strikes the ordinary blow, unless a weapon has a better idea. */
    async attack(hero: any, target: any, attack: () => Promise<void>): Promise<void> {
      const rows = rowsOf(hero, "weapon");
      for (const r of rows) {
        if (r.u.when) continue;
        const order = goesOff(r, "weapon", target);
        if (order) return unleash(r, order);
      }
      const before = rows.length ? host.enemies.filter((en) => en.alive) : [];
      await attack();
      for (const r of rows) {
        if (!r.u.when || hero.hp <= 0) continue;
        if (r.u.when === "defeat" && !before.some((en) => !en.alive)) continue;
        const order = goesOff(r, "weapon", target);
        if (order) await unleash(r, order);
      }
    },
    /** An enemy's action is over: the armor of everyone it was aimed at may answer. */
    async struck(by: any, list: Struck[]): Promise<void> {
      for (const blow of list) {
        for (const r of rowsOf(blow.hero, "armor")) {
          // Somebody else's armor may have got them back on their feet.
          if (!!blow.fell !== (blow.hero.hp <= 0) || !answersBlow(r.u, blow)) continue;
          const order = goesOff(r, "armor", by);
          if (order) await unleash(r, order);
        }
      }
    },
  };
}
