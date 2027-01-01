/* RPGAtlas — src/engine/scenes/enemy-turn.ts
   What enemies do in a battle: choosing from their Actions list, striking one hero or
   all of them, healing each other, guarding, getting ready for a big attack, calling
   for help, running away, splitting in two, and the last thing some do as they fall.
   The battle scene and the online server's battles both use this one copy; words on
   screen, pictures and sounds come in through `host` (the server has no pictures).

   Dice are only rolled for what an enemy really has, so a project that uses none of
   the newer abilities plays as before. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say as phrase } from "../../shared/words.js";
import { RA } from "../../shared/deps.js";
import { mzDamageValue } from "../../shared/formula.js";
import { actorIncomingRate, skillElement } from "../state/game-state.js";
import {
  aimAt, applyRowScale, foeName, isPureHelp, letterTwins, rowOf, rowTakenScale, scaleDamage,
  validEnemyActions, weightedTargetIndex,
} from "./battle-logic.js";
import type { createBattleStates } from "./battle-states.js";
import type { Struck } from "./unleash.js";

/** No more than this many enemies stand on the field when some call for help or
 *  split, and no more than this many ever took part in one battle at once. */
export const MOST_STANDING = 6;
const MOST_PLACES = 8;

/** The pictures and sounds of an enemy's turn. */
export interface EnemyShow {
  announce(en: any, skill: any): void;
  step(en: any): void;
  float(b: any, text: string, kind: string): void;
  /** Particles over a fighter: "status", "heal"... */
  burst(b: any, kind: string, look?: { color?: string; count?: number; radius?: number }): void;
  miss(): void;
  /** Play the skill's own animation. Answers whether it has one. */
  animation(en: any, on: any[], skill: any): Promise<boolean>;
  hasAnimation(skill: any): boolean;
  spell(en: any, on: any[], skill: any, again?: boolean): Promise<void>;
  blow(en: any, on: any, skill: any, critical: boolean): Promise<void>;
  /** Shake the screen and call out WEAK! or RESISTED after a hit on a hero. */
  landed(t: any, rate: number, critical: boolean): void;
  flash(t: any): void;
  /** Somebody new stands on the field (`en` is already in the list). */
  joined(en: any): void;
  /** An enemy is getting ready for a big attack, or no longer is. */
  readying(en: any, on: boolean): void;
  refresh(): void;
}

export interface EnemyHost {
  proj: any;
  rnd(n: number): number;
  rndf(): number;
  /** Everybody on the enemy side, the fallen too; those standing; and the heroes standing. */
  enemies: any[];
  foes(): any[];
  heroes(): any[];
  turn(): number;
  switches(): any;
  partyLevel(): number;
  tpActive: boolean;
  states: ReturnType<typeof createBattleStates>;
  guards(): Set<any>;
  carrier(b: any): any;
  stat(b: any, key: string): number;
  mp(en: any): number;
  tp(b: any): number;
  heldOrder(b: any): any;
  // The battle's own arithmetic.
  variance(v: number): number;
  formulaBase(skill: any, by: any, on: any): number | null;
  formulaCrit(skill: any, by: any, on: any): boolean;
  elementRate(by: any, on: any, skill: any): number;
  dmgRate(on: any, skill: any): number;
  guardFactor(en: any): number;
  guarding(b: any): boolean;
  hitElements(by: any, skill: any): string[];
  physToHit(by: any, on: any): "hit" | "miss" | "evade";
  magicEvaded(on: any): boolean;
  substitute(on: any, pool: any[]): any;
  afterHpDamage(b: any, dmg: number, elements: string[]): Promise<void>;
  /** An attack or skill of `by` is over; `list` has every hero it was aimed at. */
  struck(by: any, list: Struck[]): Promise<void>;
  skillExtras(skill: any, on: any, by: any): Promise<void>;
  /** Take HP away and show it; both answer with what got through. */
  hurtHero(t: any, dmg: number, by: any, skill: any): number;
  hurtFoe(en: any, dmg: number, skill?: any): Promise<number>;
  commonEvent(id: number): Promise<unknown>;
  say(text: string, ms: number): Promise<void>;
  uses(who: string, skill: any): string;
  show?: EnemyShow;
}

export function createEnemyTurns(host: EnemyHost) {
  const { proj, rnd, rndf, enemies, foes, heroes, states, say, show } = host;
  const rate = (b: any, key: string) => RA.traitRate(host.carrier(b), "special", key, 1);
  const sum = (b: any, key: string) => RA.traitSum(host.carrier(b), "special", key, 0);
  const rows = (b: any, type: string, key: any): any[] => RA.traitsOf(host.carrier(b), type, key);
  const skillOf = (id: any) => (id ? RA.byId(proj.skills, Number(id)) : null);
  const aliveB = (b: any) => (b.d ? b.alive : b.hp > 0);
  const nameOf = (b: any) => (b.d ? foeName(b) : b.name);
  const takes = (b: any, dmg: number) => (dmg > 0 ? phrase("{nameOf} takes {dmg}!", { nameOf: nameOf(b), dmg }) : phrase("{nameOf} takes no damage!", { nameOf: nameOf(b) }));

  // ---- choosing ----
  /** How often each enemy has used each row of its list in this battle. */
  const used = new Map<any, Map<any, number>>();
  const timesUsed = (en: any, row: any) => (used.get(en) && used.get(en)!.get(row)) || 0;

  const mpCost = (en: any, skill: any) =>
    (Number(en.d.stats.mmp) || 0) > 0 ? Math.floor((Number(skill.mp) || 0) * rate(en, "mpCost")) : 0;
  const hasRoom = () => foes().length < MOST_STANDING &&
    (enemies.length < MOST_PLACES || enemies.some((e) => e.called && !e.alive));

  const helps = (skill: any, b: any): boolean => states.helps(skill, b, host.mp(b));
  /** Fallen friends that can be brought back. */
  const fallen = () => enemies.filter((e) => !e.alive && !e.escaped && !e.hidden);
  function helpTargets(en: any, skill: any): any[] {
    if (skill.revive) return skill.scope === "allies" ? fallen() : fallen().slice(0, 1);
    const pool = foes();
    if (skill.scope === "self") return aliveB(en) ? [en] : [];
    if (skill.scope === "allies") return pool;
    if (isPureHelp(skill)) return [pool.find((b) => helps(skill, b)) || (aliveB(en) ? en : pool[0])].filter(Boolean);
    // The one who is hurt most, itself included.
    let worst = aliveB(en) ? en : pool[0];
    for (const b of pool)
      if (b.hp / Math.max(1, b.d.stats.mhp) < worst.hp / Math.max(1, worst.d.stats.mhp)) worst = b;
    return worst ? [worst] : [];
  }

  /** Can this row of the Actions list be used at all right now? */
  function canUse(en: any, row: any): boolean {
    if (Number(row.times) > 0 && timesUsed(en, row) >= Number(row.times)) return false;
    if (row.act === "call") return hasRoom() && !!RA.byId(proj.enemies, Number(row.enemyId) || 0);
    if (row.act || !row.skillId) return true;
    const s = skillOf(row.skillId);
    if (!s) return true;
    // M3·B: skills sealed by a state's trait, or too expensive, drop out.
    if (host.tpActive && host.tp(en) < (Number(s.tpCost) || 0)) return false;
    const cost = mpCost(en, s);
    if (cost && host.mp(en) < cost) return false;
    if (rows(en, "skill", "seal:" + s.id).length) return false;
    const gate = String(s.stype || s.type || "");
    if (gate && rows(en, "skill", "sealType:" + gate).length) return false;
    // Nobody heals the healthy.
    if (s.type === "heal" && !s.escapeBattle && !s.commonEventId && !helpTargets(en, s).some((b) => s.revive || helps(s, b))) return false;
    return true;
  }

  function choose(en: any): any {
    const wild = host.heldOrder(en);
    if (wild && wild.type === "wild") {
      stopReadying(en);
      return wild;
    }
    if (en.readying) { // the big attack announced last turn
      const order = en.readying;
      stopReadying(en);
      return order;
    }
    const attack = { skillId: 0, weight: 1 };
    const raw = en.d.actions && en.d.actions.length ? en.d.actions : [attack];
    const usable = raw.filter((row: any) => canUse(en, row));
    // Phase 5: rows whose condition fails drop out of the roll; nothing left ⇒ attack.
    const share = (b: any) => (b.hp / Math.max(1, b.d ? b.d.stats.mhp : host.stat(b, "mhp"))) * 100;
    const valid = validEnemyActions(usable.length ? usable : [attack], {
      turn: host.turn(),
      hpPct: share(en),
      states: states.statesOf(en).map((st: any) => Number(st.id) || 0),
      rng: rndf,
      mpPct: (host.mp(en) / Math.max(1, host.stat(en, "mmp"))) * 100,
      partyLevel: host.partyLevel(),
      switches: host.switches(),
      friendPcts: foes().filter((b) => b !== en).map(share),
      heroPcts: heroes().map(share),
    });
    const list = valid.length ? valid : [attack];
    let roll = rndf() * list.reduce((s: number, row: any) => s + (row.weight || 1), 0);
    let row = list[0];
    for (const r of list) {
      roll -= r.weight || 1;
      if (roll <= 0) {
        row = r;
        break;
      }
    }
    return orderFor(en, row);
  }
  function orderFor(en: any, row: any): any {
    if (Number(row.times) > 0) {
      if (!used.has(en)) used.set(en, new Map());
      used.get(en)!.set(row, timesUsed(en, row) + 1);
    }
    const order: any = { enemy: en };
    if (row.say) order.say = row.say;
    if (row.act === "call") return { ...order, type: "call", enemyId: Number(row.enemyId) || 0 };
    if (row.act) return { ...order, type: row.act };
    order.skill = skillOf(row.skillId);
    order.type = order.skill ? "skill" : "attack";
    if (row.aim) order.aim = row.aim;
    return row.ready ? { type: "ready", enemy: en, next: order } : order;
  }
  function stopReadying(en: any): void {
    if (!en.readying) return;
    delete en.readying;
    if (show) show.readying(en, false);
  }

  // ---- doing it ----
  async function obey(c: any): Promise<void> {
    const en = c.enemy;
    if (c.say) await say(String(c.say).split("{name}").join(foeName(en)), 750);
    if (c.type === "ready") {
      en.readying = c.next;
      if (show) show.readying(en, true);
      await say((c.next.skill ? phrase("{foeName} is getting ready for {name}!", { foeName: foeName(en), name: c.next.skill.name }) : phrase("{foeName} is getting ready for a mighty blow!", { foeName: foeName(en) })), 800);
      return;
    }
    if (c.type === "guard") {
      host.guards().add(en);
      if (show) {
        show.burst(en, "status", { color: "#9ab8f0", count: 10, radius: 30 });
        show.float(en, phrase("GUARD"), "state");
      }
      await say(phrase("{foeName} guards.", { foeName: foeName(en) }), 450);
      return;
    }
    if (c.type === "wait") {
      if (!c.say) await say(phrase("{foeName} waits and watches.", { foeName: foeName(en) }), 550);
      return;
    }
    if (c.type === "call") return callFor(en, c.enemyId);
    if (c.type === "flee") return slipAway(en, phrase("{foeName} runs away!", { foeName: foeName(en) }));

    let skill = c.skill || null;
    if (skill && !c.forced) { // forced actions skip their costs (MZ, M3·C)
      const tc = host.tpActive ? Number(skill.tpCost) || 0 : 0;
      if (tc) en.tp = Math.max(0, host.tp(en) - tc);
      const mc = mpCost(en, skill);
      if (mc) en.mp = Math.max(0, host.mp(en) - mc);
    }
    if (!skill) { // the "Attack uses a skill" trait
      const own = rows(en, "special", "attackSkill");
      const s = own.length ? skillOf(own[own.length - 1].value) : null;
      if (s && s.type !== "heal") skill = s;
    }
    // M3·C: an enemy escape-effect skill (MZ effect 41) — THAT enemy flees: no
    // rewards from it, the battle goes on (or ends as a win when nobody is left).
    if (skill && skill.escapeBattle) return slipAway(en, phrase("{foeName} uses {name} and slips away!", { foeName: foeName(en), name: skill.name }));
    if (skill && skill.type === "heal") await help(en, skill);
    else await strike(en, skill, c);
    if (skill && skill.commonEventId) {
      await host.commonEvent(Number(skill.commonEventId));
      if (show) show.refresh();
    }
  }

  async function slipAway(en: any, words: string): Promise<void> {
    if (show) show.step(en);
    en.escaped = true;
    stopReadying(en);
    if (show) {
      show.float(en, phrase("FLED"), "state");
      show.refresh();
    }
    await say(words, 650);
  }

  /** Heals and other help for its own side. */
  async function help(en: any, skill: any): Promise<void> {
    const on = helpTargets(en, skill);
    if (!on.length) return;
    if (show) {
      show.announce(en, skill);
      if (show.hasAnimation(skill)) show.step(en);
      if (!(await show.animation(en, on, skill))) await show.spell(en, on, skill);
    }
    for (const b of on) {
      const wasDown = !b.alive;
      const fBase = host.formulaBase(skill, en, b);
      let amount =
        fBase != null
          ? mzDamageValue({
              base: fBase, elementRate: 1, critical: host.formulaCrit(skill, en, b), variance: Number(skill.variance) || 0,
              guarding: false, dmgRate: rate(b, "recovery"), randomInt: rnd,
            }) + (Number(skill.power) || 0)
          : host.variance((Number(skill.power) || 0) + host.stat(en, "mat") * 1.2);
      if (fBase == null) {
        const rec = rate(b, "recovery");
        if (rec !== 1) amount = Math.max(0, Math.floor(amount * rec));
      }
      const mp = skill.dmgType === "mp" && !wasDown;
      if (mp) b.mp = Math.min(host.stat(b, "mmp"), host.mp(b) + amount);
      else {
        if (skill.powerPct) amount += Math.floor((host.stat(b, "mhp") * skill.powerPct) / 100);
        if (wasDown) {
          amount = Math.max(1, amount);
          b.alive = true;
          b.states = [];
        }
        b.hp = Math.min(host.stat(b, "mhp"), b.hp + amount);
      }
      if (show) {
        show.refresh();
        show.burst(b, "heal", { color: skill.color, count: 14 });
        if (amount) show.float(b, "+" + amount + (mp ? " " + phrase("MP") : ""), "heal");
      }
      const words = host.uses(foeName(en), skill);
      if (!amount) await say((b === en ? words + "!" : phrase("{words} on {foeName}!", { words, foeName: foeName(b) })), 550);
      else if (wasDown) await say(phrase("{words} — {foeName} gets back up!", { words, foeName: foeName(b) }), 650);
      else await say((mp ? phrase("{words} — {foeName} recovers {amount} MP!", { words, foeName: foeName(b), amount }) : phrase("{words} — {foeName} recovers {amount} HP!", { words, foeName: foeName(b), amount })), 550);
      await states.applySkillState(skill, b, en);
      await host.skillExtras(skill, b, en);
    }
  }

  /** An attack or an attacking skill, on one hero or on all of them. */
  async function strike(en: any, skill: any, c: any): Promise<void> {
    const pool = heroes();
    if (!pool.length) return;
    const everyone = !!skill && skill.scope === "enemies";
    let targets = pool;
    if (!everyone) {
      // M3·B: the Target Rate trait (tgr) weighs the pick, on top of the rows.
      let t = pool.includes(c.target) ? c.target
        : c.aim ? aimAt(pool, c.aim, (b) => host.stat(b, "mat"), (b) => !!skill && states.statesOf(b).some((st: any) => st.id === skill.stateId))
          : pool[weightedTargetIndex(pool, rndf(), (b: any) => rate(b, "targetRate"))];
      // M3·C substitute: a healthy ally with the trait takes the hit for a dying one.
      const cover = host.substitute(t, pool);
      if (cover) {
        await say(phrase("{name} covers {name2}!", { name: cover.name, name2: t.name }), 550);
        t = cover;
      }
      targets = [t];
    }
    const phys = !skill || skill.type === "phys", spell = !phys;
    const own = !!show && !!skill && show.hasAnimation(skill);
    let shown = false; // does everybody already see what is coming at them?
    if (show) {
      show.announce(en, skill);
      if (own || !spell) show.step(en);
      if (everyone && own) shown = await show.animation(en, targets, skill);
      else if (everyone && spell) {
        await show.spell(en, targets, skill);
        shown = true;
      }
    }
    // Something that is already falling (its last act) can't be struck back.
    const fights = () => en.alive || !!c.last;
    const hits = Math.max(1, Math.floor(Number(skill && skill.hits) || 1));
    const struck: Struck[] = [], elements = host.hitElements(en, skill);
    for (const t of targets) {
      if (!fights()) break;
      if (t.hp <= 0) continue;
      if (en.alive && (phys ? await countered(en, t) : await reflected(en, t, skill))) continue;
      let landed = false, dodged = false, blows = 0, total = 0;
      for (let n = 0; n < hits && t.hp > 0 && fights(); n++) {
        // M3·A: heroes dodge only when they have a trait for it: no trait, no dice.
        if (phys ? host.physToHit(en, t) !== "hit" : host.magicEvaded(t)) {
          dodged = true;
          if (show) {
            show.float(t, phrase("EVADED"), "state");
            show.miss();
          }
          await say((skill ? phrase("{act} — {name} evades!", { act: host.uses(foeName(en), skill), name: t.name }) : phrase("{foeName} attacks — {name} evades!", { foeName: foeName(en), name: t.name })), 550);
          continue;
        }
        landed = true;
        const { dmg, critical } = damage(en, t, skill);
        if (show && !(shown && !n)) {
          if (own) await show.animation(en, [t], skill);
          else if (spell) await show.spell(en, [t], skill, n > 0);
          else await show.blow(en, t, skill, critical);
        }
        const line = (skill ? host.uses(foeName(en), skill) + " — " : phrase("{foeName} attacks", { foeName: foeName(en) }) + " — ");
        // MP damage/drain (MZ types 2/6) lands on MP and never KOs.
        const kind = skill && skill.dmgType;
        if (kind === "mp" || kind === "mpDrain") {
          const dealt = Math.min(t.mp, dmg);
          t.mp -= dealt;
          if (kind === "mpDrain") en.mp = Math.min(host.stat(en, "mmp"), host.mp(en) + dealt);
          if (show) {
            show.flash(t);
            show.float(t, "-" + dealt + " " + phrase("MP"), "damage");
            show.refresh();
          }
          await say(line + phrase("{name} loses {dealt} MP!", { name: t.name, dealt }), 550);
          continue;
        }
        if (await states.drinksIn(t, dmg, host.hitElements(en, skill))) continue;
        const had = t.hp;
        const took = host.hurtHero(t, dmg, en, skill);
        if (show && took > 0) show.landed(t, host.elementRate(en, t, skill), critical);
        total += took;
        if (++blows > 1 && show) show.float(t, phrase("{blows} HITS  {total}", { blows, total }), "combo");
        await say(line + takes(t, took), 550); // with the blow, not before it
        if (t.hp <= 0) await say(phrase("{name} falls!", { name: t.name }), 500);
        await host.afterHpDamage(t, took, host.hitElements(en, skill));
        const drained = kind === "hpDrain" ? Math.min(had, took) : 0;
        if (drained > 0 && en.alive) { // HP drain (MZ type 5)
          en.hp = Math.min(host.stat(en, "mhp"), en.hp + drained);
          if (show) show.float(en, "+" + drained, "heal");
          await say(phrase("{foeName} absorbs {drained} HP!", { foeName: foeName(en), drained }), 450);
        }
        if (phys) await states.afterBlow(en, t, Math.min(had, took));
      }
      if (landed || dodged) struck.push({ hero: t, phys, elements, dodged: !landed, fell: t.hp <= 0, guarding: host.guarding(t) });
      if (!landed) continue;
      if (skill) await states.applySkillState(skill, t, en);
      // On-attack states (M3·B): basic attacks always roll them, skills only when flagged.
      if (!skill || !c.skill || skill.attackStates) await states.applyAttackStates(en, t);
      if (skill) await host.skillExtras(skill, t, en);
    }
    await host.struck(en, struck);
  }

  function damage(en: any, t: any, skill: any): { dmg: number; critical: boolean } {
    const phys = !skill || skill.type === "phys";
    const fBase = skill ? host.formulaBase(skill, en, t) : null;
    let dmg: number, critical = false;
    if (fBase != null) {
      critical = host.formulaCrit(skill, en, t);
      dmg = mzDamageValue({
        base: fBase, elementRate: host.elementRate(en, t, skill), critical, variance: Number(skill.variance) || 0,
        guarding: host.guarding(t), grd: rate(t, "guardEffect"), dmgRate: host.dmgRate(t, skill), randomInt: rnd,
      });
    } else {
      dmg = !skill
        ? host.variance(host.stat(en, "atk") * 2 - host.stat(t, "def") * 1.2)
        : phys
          ? host.variance((Number(skill.power) || 0) + host.stat(en, "atk") * 2 - host.stat(t, "def"))
          : host.variance((Number(skill.power) || 0) + host.stat(en, "mat") * 2 - host.stat(t, "mdf") * 1.5);
      dmg = scaleDamage(dmg, actorIncomingRate(t, skill ? skillElement(skill) : "physical", host.guarding(t), phys ? "phys" : "magic"));
      // Attack elements (M3·B trait 31) against the hero's rates.
      if (!skill || skill.attackElement) {
        const ae = host.elementRate(en, t, skill);
        if (ae !== 1 && dmg > 0) dmg = scaleDamage(dmg, ae);
      }
      // A critical hit, for an enemy with the trait for it.
      const crit = phys ? sum(en, "critChance") * (1 - sum(t, "critEvade") / 100) : 0;
      if (crit > 0 && rnd(100) < crit) {
        critical = true;
        dmg = Math.max(1, Math.floor(dmg * 1.5));
      }
    }
    if (phys) dmg = applyRowScale(dmg, rowTakenScale(rowOf(t)));
    return { dmg, critical };
  }

  /** M3·B: a hero's counterattack stops the blow. */
  async function countered(en: any, t: any): Promise<boolean> {
    const cnt = sum(t, "counterAttack");
    if (!(cnt > 0 && rndf() < cnt / 100)) return false;
    await say(phrase("{name} counters {foeName}'s attack!", { name: t.name, foeName: foeName(en) }), 600);
    let dmg = host.variance(host.stat(t, "atk") * 2 - host.stat(en, "def") * 1.2);
    const mult = host.elementRate(t, en, null) * host.dmgRate(en, null) * host.guardFactor(en);
    if (mult !== 1) dmg = scaleDamage(dmg, mult);
    await hitBack(en, dmg, host.hitElements(t, null));
    return true;
  }
  /** Magic that bounces off a hero hits the one who cast it. */
  async function reflected(en: any, t: any, skill: any): Promise<boolean> {
    const mrf = sum(t, "magicReflect");
    if (!(mrf > 0 && rndf() < mrf / 100)) return false;
    await say(phrase("{name} reflects {name2}!", { name: t.name, name2: skill.name }), 600);
    const base = host.formulaBase(skill, en, en);
    const dmg = base != null
      ? mzDamageValue({
          base, elementRate: host.elementRate(en, en, skill), critical: false, variance: Number(skill.variance) || 0,
          guarding: host.guarding(en), grd: rate(en, "guardEffect"), dmgRate: host.dmgRate(en, skill), randomInt: rnd,
        })
      : Math.max(1, host.variance((Number(skill.power) || 0) + host.stat(en, "mat") * 2 - host.stat(en, "mdf") * 1.5));
    await hitBack(en, dmg, host.hitElements(en, skill), skill);
    return true;
  }
  async function hitBack(en: any, dmg: number, elements: string[], skill?: any): Promise<void> {
    if (await states.drinksIn(en, dmg, elements)) return;
    const took = await host.hurtFoe(en, dmg, skill);
    await say(takes(en, took), 550);
    await host.afterHpDamage(en, took, elements);
    if (!en.alive) await say(phrase("{foeName} is defeated!", { foeName: foeName(en) }), 450);
  }

  // ---- newcomers ----
  /** Put a new enemy on the field: the next free place, or that of a fallen helper. */
  function join(d: any, hp: number): any {
    const free = enemies.length < MOST_PLACES ? -1 : enemies.findIndex((e) => e.called && !e.alive);
    if (enemies.length >= MOST_PLACES && free < 0) return null;
    // `called`: helpers give no rewards, or a slime would be a gold mine.
    const en: any = { d, hp, alive: true, called: true, i: free < 0 ? enemies.length : free };
    enemies[en.i] = en;
    letterTwins(enemies);
    wear(en);
    if (show) show.joined(en);
    return en;
  }
  async function callFor(en: any, enemyId: number): Promise<void> {
    if (show) show.step(en);
    const d = RA.byId(proj.enemies, enemyId);
    const helper = d && hasRoom() ? join(d, Number(d.stats.mhp) || 1) : null;
    await say((helper ? phrase("{foeName} calls for help!", { foeName: foeName(en) }) : phrase("{foeName} calls for help, but nobody comes.", { foeName: foeName(en) })), 600);
    if (!helper) return;
    if (show) show.burst(helper, "status", { color: "#e8d078", count: 14, radius: 40 });
    await say(phrase("{foeName} joins the fight!", { foeName: foeName(helper) }), 650);
  }
  /** After an enemy was hurt: some split in two, each with half of what is left. */
  async function afterHurt(en: any, dmg: number): Promise<void> {
    if (dmg <= 0 || !en.d || !en.alive) return;
    const chance = sum(en, "splitChance");
    if (chance <= 0 || en.hp < 2 || !hasRoom() || rndf() * 100 >= chance) return;
    const half = Math.floor(en.hp / 2), was = foeName(en);
    const twin = join(en.d, half);
    if (!twin) return;
    en.hp -= half;
    if (show) {
      show.burst(twin, "status", { color: en.d.color, count: 14, radius: 40 });
      show.refresh();
    }
    await say(phrase("{was} splits in two!", { was }), 700);
  }

  // ---- the start of the battle, and the last thing some do ----
  /** States a fighter's traits give it for the whole battle. */
  function wear(b: any): void {
    for (const row of rows(b, "state", null)) {
      if (!String(row.key).startsWith("start:")) continue;
      const id = Number(String(row.key).slice(6)) || 0, d = states.stateDef(id), list = states.statesOf(b);
      if (d && !list.some((st: any) => st.id === id)) list.push({ id, turns: Math.max(1, d.maxTurns || 1), stays: true });
    }
  }
  function begin(party: any[]): void {
    for (const b of [...party.filter((a) => a.hp > 0), ...enemies]) wear(b);
  }
  /** Whoever has fallen since the last look and has a skill for that moment uses it. */
  async function lastActs(): Promise<void> {
    for (let i = 0; i < enemies.length; i++) {
      const en = enemies[i];
      if (en.alive || en.escaped || en.lastAct) continue;
      en.lastAct = true;
      stopReadying(en);
      const own = rows(en, "special", "fallSkill"), skill = own.length ? skillOf(own[own.length - 1].value) : null;
      if (!skill || !heroes().length || (skill.type === "heal" && !foes().length)) continue;
      await say((skill.type === "heal" ? phrase("With its last strength, {foeName} helps its friends!", { foeName: foeName(en) }) : phrase("With its last strength, {foeName} strikes back!", { foeName: foeName(en) })), 700);
      await obey({ type: "skill", skill, enemy: en, forced: true, last: true });
    }
  }

  return { choose, obey, afterHurt, begin, wear, lastActs };
}
