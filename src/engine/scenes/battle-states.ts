/* RPGAtlas — src/engine/scenes/battle-states.ts
   States at work in a battle: landing, wearing off, hurting or healing each round,
   spreading, taking over a fighter's turn, soaking up damage. The battle scene and
   the online server's battles both use this one copy; what differs between them (words
   on screen, pictures, sounds, how somebody falls) comes in through `host`.

   Dice are only rolled for what a state really has, so a project that uses none of the
   newer abilities plays exactly as before. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say as phrase } from "../../shared/words.js";
import { RA } from "../../shared/deps.js";
import {
  endsState, hitPercent, holdOf, isGoodState, replaceStates, rollHold, stateLine, sureHold, takeLoss, takeStates, takesStates, type Hold,
} from "../../shared/state-rules.js";
import { actorIncomingRate } from "../state/game-state.js";
import { isPureHelp, lukEffectRate, tickBuffDurations } from "./battle-logic.js";

export interface StateHost {
  proj: any;
  /** 0 to n-1, and 0 to 1, from the battle's own dice. */
  rnd(n: number): number;
  rndf(): number;
  isEnemy(b: any): boolean;
  alive(b: any): boolean;
  name(b: any): string;
  /** Everybody still standing, the party first; and those on b's side. */
  everyone(): any[];
  friends(b: any): any[];
  /** Traits of the fighter's class, enemy entry and states together. */
  carrier(b: any): any;
  stat(b: any, key: string): number;
  clampVitals(b: any): void;
  say(text: string, ms: number): Promise<void>;
  /** Take HP away (through lose()) and show it; answers with what got through. */
  hurt(b: any, amount: number, look?: { kind?: string; color?: string }): Promise<number>;
  heal(b: any, amount: number, color?: string): void;
  addMp(b: any, amount: number): void;
  addTp(b: any, amount: number): void;
  /** Pictures and sounds; the server leaves these out. */
  landed?(b: any, d: any): void;
  left?(b: any, d: any): void;
  ticked?(b: any, d: any): void;
  note?(b: any, text: string): void;
  refresh?(): void;
}

export function createBattleStates(host: StateHost) {
  const { proj, rnd, rndf, name, say, alive, isEnemy } = host;
  const stateDef = (id: any) => RA.byId(proj.states || [], id);
  const rate = (b: any, type: string, key: any, fb = 1) => RA.traitRate(host.carrier(b), type, key, fb);
  const sum = (b: any, type: string, key: any) => RA.traitSum(host.carrier(b), type, key, 0);
  const has = (b: any, type: string, key: any) => RA.traitsOf(host.carrier(b), type, key).length > 0;
  const refresh = () => host.refresh && host.refresh();

  function statesOf(b: any): any[] {
    const list = b.states || (b.states = []);
    // M3·B: normalize stray numeric entries (pre-fix Change State saves)
    // into the {id, turns} shape the battle has always used.
    for (let i = 0; i < list.length; i++) {
      if (typeof list[i] === "number") {
        const d = stateDef(list[i]);
        list[i] = { id: list[i], turns: Math.max(1, (d && d.maxTurns) || 3) };
      }
    }
    return list;
  }
  const defsOf = (b: any): any[] => statesOf(b).map((st: any) => stateDef(st.id)).filter(Boolean);

  /** Would this helpful skill do anything for this fighter now? `mp` is what they have. */
  function helps(skill: any, b: any, mp: number): boolean {
    if (skill.dmgType === "mp" ? mp < host.stat(b, "mmp") : !isPureHelp(skill) && b.hp < host.stat(b, "mhp")) return true;
    const on = statesOf(b).map((st: any) => Number(st.id));
    if (takesStates(skill))
      return skill.stateOp === "remove"
        ? on.includes(Number(skill.stateId))
        : on.some((id: number) => { const d = stateDef(id); return !!d && !d.stays && !isGoodState(d); });
    if (skill.stateId && !on.includes(Number(skill.stateId))) return true;
    return (skill.buffs || []).some((f: any) => !(b.buffs && b.buffs[f.stat] && b.buffs[f.stat].level >= 2));
  }

  // ---- whose turn is it really? ----
  /** The state that surely keeps this fighter from choosing, or null. */
  const heldBy = (b: any) => sureHold(defsOf(b));
  const cannotAct = (b: any) => holdOf(heldBy(b)) === "act";
  /** The same at the moment they act, with the dice for "half of the time" states. */
  function holdNow(b: any): { hold: Hold; state: any } | null {
    const state = rollHold(defsOf(b), rndf);
    return state ? { hold: holdOf(state)!, state } : null;
  }

  // ---- landing and leaving ----
  async function addStateTo(b: any, stateId: any): Promise<void> {
    const d = stateDef(stateId);
    if (!d || !alive(b)) return;
    // State Resist (M3·B trait 14): full immunity, no roll consumed.
    if (has(b, "state", "resist:" + stateId)) {
      if (host.note) host.note(b, phrase("IMMUNE"));
      await say(phrase("{name} resists {name2}!", { name: name(b), name2: d.name }), 550);
      return;
    }
    const min = Math.max(1, d.minTurns || 1);
    const max = Math.max(min, d.maxTurns || min);
    const turns = min + rnd(max - min + 1);
    const list = statesOf(b);
    replaceStates(list, d);
    const ex = list.find((st: any) => st.id === stateId);
    if (ex) {
      ex.turns = Math.max(ex.turns, turns);
      delete ex.left; // a barrier cast again is whole again
    } else list.push({ id: stateId, turns });
    host.clampVitals(b);
    if (host.landed) host.landed(b, d);
    refresh();
    await say(stateLine(d, "add", name(b)), 600);
    // M3·B state timing: a restricting state sheds flagged states.
    if (d.restrict === "act") {
      for (const st of list.slice()) {
        const sd = stateDef(st.id);
        if (sd && sd.removeByRestriction && st.id !== stateId) await removeStateFrom(b, st.id);
      }
    }
  }
  async function removeStateFrom(b: any, stateId: any): Promise<void> {
    const gone = takeStates(statesOf(b), (id) => id === stateId);
    if (!gone.length) return;
    const d = stateDef(stateId);
    host.clampVitals(b);
    if (host.left) host.left(b, d);
    refresh();
    if (d) await say(d.msgEnd ? stateLine(d, "end", name(b)) : phrase("{name} is cured of {name2}.", { name: name(b), name2: d.name }), 600);
  }

  /** Roll a skill's state effect against a target. */
  async function applySkillState(skill: any, target: any, user?: any): Promise<void> {
    if (!skill || !alive(target)) return;
    if (takesStates(skill)) {
      const goes = endsState(skill, stateDef);
      for (const st of statesOf(target).slice()) if (goes(st.id)) await removeStateFrom(target, st.id);
      return;
    }
    if (!skill.stateId || skill.stateOp === "remove") return;
    let chance = skill.stateChance == null ? 100 : skill.stateChance;
    chance *= rate(target, "state", String(skill.stateId));
    // Luck (post-1.1): ×1 exactly when neither side has Luck.
    if (user) chance *= lukEffectRate(host.stat(user, "luk"), host.stat(target, "luk"));
    if (rnd(100) < chance) await addStateTo(target, skill.stateId);
  }
  /** Roll the attacker's on-attack states (trait 32) against a landed hit: dice only
   *  when such traits exist, each chance shaved by the target's state rate. */
  async function applyAttackStates(attacker: any, target: any): Promise<void> {
    for (const row of RA.traitsOf(host.carrier(attacker), "state", null)) {
      if (!String(row.key).startsWith("attack:")) continue;
      if (!alive(target)) return;
      const id = Number(String(row.key).slice(7)) || 0;
      if (!id) continue;
      const chance = (Number(row.value) || 0) * rate(target, "state", String(id)) *
        lukEffectRate(host.stat(attacker, "luk"), host.stat(target, "luk"));
      if (rnd(100) < chance) await addStateTo(target, id);
    }
  }

  // ---- damage ----
  /** Take HP away: barriers and last chances first. Changes b.hp and nothing else;
   *  tell() says afterwards what became of them. Answers with the damage that got
   *  through the barriers. */
  const untold = new Map<any, string[]>();
  const risen = new Set<any>();
  function lose(b: any, dmg: number): number {
    const list = statesOf(b);
    const had = b.hp, out = takeLoss(list, stateDef, b.hp, host.stat(b, "mhp"), dmg);
    b.hp = out.hp;
    const lines = untold.get(b) || [];
    if (out.soaked && !out.broken.length) lines.push(phrase("{name}'s barrier soaks up {soaked}!", { name: name(b), soaked: out.soaked }));
    for (const d of out.broken) lines.push(d.msgEnd ? stateLine(d, "end", name(b)) : phrase("{name}'s {name2} breaks!", { name: name(b), name2: d.name }));
    if (out.saved) lines.push(out.saved.msgHeld ? stateLine(out.saved, "held", name(b)) : phrase("{name} refuses to fall!", { name: name(b) }));
    // The "gets back up once" trait: like a last chance, but the fighter's own.
    const rise = had > 0 && b.hp <= 0 && !risen.has(b) ? sum(b, "special", "riseAgain") : 0;
    if (rise > 0) {
      risen.add(b);
      b.hp = Math.max(1, Math.floor((host.stat(b, "mhp") * Math.min(100, rise)) / 100));
      lines.push(phrase("{name} gets back up!", { name: name(b) }));
    }
    if (lines.length) untold.set(b, lines);
    return Math.max(0, dmg) - out.soaked;
  }
  async function tell(b: any): Promise<void> {
    const lines = untold.get(b);
    if (!lines) return;
    untold.delete(b);
    refresh();
    for (const line of lines) await say(line, 550);
  }
  /** After a hit: what a barrier did, and the states that a blow or an element ends. */
  async function afterHit(b: any, dmg: number, elements: string[] = []): Promise<void> {
    await tell(b);
    if (dmg <= 0) return;
    for (const st of statesOf(b).slice()) {
      const d = stateDef(st.id);
      if (!d) continue;
      const melts = (d.endedBy || []).some((e: string) => elements.includes(e));
      if (melts || (d.removeByDamage && rnd(100) < d.removeByDamage)) await removeStateFrom(b, st.id);
    }
  }
  /** Damage of an element this fighter feeds on (trait `element`/`absorb:fire`)
   *  heals it instead. Answers whether that happened. */
  async function drinksIn(b: any, dmg: number, elements: string[]): Promise<boolean> {
    let share = 0;
    for (const e of elements) share = Math.max(share, sum(b, "element", "absorb:" + e));
    if (share <= 0 || dmg <= 0) return false;
    const amt = Math.min(host.stat(b, "mhp") - b.hp, Math.max(1, Math.floor((dmg * share) / 100)));
    if (amt > 0) host.heal(b, amt);
    else if (host.note) host.note(b, phrase("ABSORBED"));
    await say((amt > 0 ? phrase("{name} drinks it in and recovers {amt} HP!", { name: name(b), amt }) : phrase("{name} drinks it all in!", { name: name(b) })), 600);
    return true;
  }
  /** Life stealing, thorns and states caught by touching, after a physical blow
   *  that took `dmg` HP. */
  async function afterBlow(attacker: any, target: any, dmg: number): Promise<void> {
    if (dmg <= 0) return;
    const steal = alive(attacker) ? sum(attacker, "special", "lifeSteal") : 0;
    if (steal > 0) {
      const amt = Math.min(host.stat(attacker, "mhp") - attacker.hp, Math.max(1, Math.floor((dmg * steal) / 100)));
      if (amt > 0) {
        host.heal(attacker, amt);
        await say(phrase("{name} drains {amt} HP!", { name: name(attacker), amt }), 450);
      }
    }
    const thorns = alive(attacker) ? sum(target, "special", "thorns") : 0;
    if (thorns > 0) {
      const amt = await host.hurt(attacker, Math.max(1, Math.floor((dmg * thorns) / 100)));
      if (amt > 0) await say(phrase("{name} is pricked for {amt}!", { name: name(attacker), amt }), 450);
      await tell(attacker);
      await fell(attacker);
    }
    for (const row of RA.traitsOf(host.carrier(target), "state", null)) {
      if (!String(row.key).startsWith("touch:") || !alive(attacker)) continue;
      const id = Number(String(row.key).slice(6)) || 0;
      if (!id || statesOf(attacker).some((st: any) => st.id === id)) continue;
      if (rnd(100) < (Number(row.value) || 0) * rate(attacker, "state", String(id))) await addStateTo(attacker, id);
    }
  }
  async function fell(b: any): Promise<void> {
    if (!alive(b)) await say((isEnemy(b) ? phrase("{name} is defeated!", { name: name(b) }) : phrase("{name} falls!", { name: name(b) })), isEnemy(b) ? 450 : 500);
  }
  /** Hit chance from the attacker's traits, null = always hits. */
  const hitPct = (b: any) => hitPercent(RA.traitsOf(host.carrier(b), "special", "hitChance"));

  // ---- the end of a round ----
  /** The element of a state's damage. Poison was the first state and names none. */
  const tickElement = (d: any): string => d.element || (d.id === 1 ? "poison" : "magic");

  async function tickOne(b: any, d: any): Promise<void> {
    let amt = Math.max(1, Math.floor((host.stat(b, "mhp") * Math.abs(d.hpTurn)) / 100));
    if (d.hpTurn > 0) {
      host.heal(b, amt, d.color);
      await say(phrase("{name} recovers {amt} HP from {name2}!", { name: name(b), amt, name2: d.name }), 550);
      return;
    }
    const el = tickElement(d);
    // Enemies take it by element only where the state names one, as they always did.
    const r = isEnemy(b) ? (d.element ? rate(b, "element", el) * rate(b, "special", "damageTaken") : 1) : actorIncomingRate(b, el, false);
    if (r <= 0) return;
    if (sum(b, "element", "absorb:" + el) > 0) {
      await drinksIn(b, amt, [el]);
      return;
    }
    if (host.ticked) host.ticked(b, d);
    if (r !== 1) amt = Math.max(1, Math.floor(amt * r));
    amt = await host.hurt(b, amt, { kind: el === "poison" ? "poison" : "hit", color: d.color });
    if (amt > 0) await say(phrase("{name} takes {amt} damage from {name2}!", { name: name(b), amt, name2: d.name }), 550);
    await tell(b);
    await fell(b);
  }
  /** The time is up: say so, then whatever comes after (Doom, a bomb, Frozen). */
  async function runOut(b: any, d: any): Promise<void> {
    host.clampVitals(b);
    refresh();
    await say(stateLine(d, "end", name(b)), 500);
    const end = Number(d.endHp) || 0;
    if (end) {
      const amt = Math.max(1, Math.floor((host.stat(b, "mhp") * Math.abs(end)) / 100));
      if (end > 0) {
        host.heal(b, amt, d.color);
        await say(phrase("{name} recovers {amt} HP!", { name: name(b), amt }), 550);
      } else {
        // Doom takes everything that is left, whatever the fighter's biggest HP is now.
        const lost = await host.hurt(b, end <= -100 ? Math.max(b.hp, amt) : amt, { kind: "hit", color: d.color });
        if (end > -100 && lost > 0) await say(phrase("{name} takes {lost} damage!", { name: name(b), lost }), 550);
        await tell(b);
        await fell(b);
      }
    }
    if (Number(d.becomes) > 0 && alive(b)) await addStateTo(b, Number(d.becomes));
  }

  async function tickStates(): Promise<void> {
    const caught: [any, any][] = [];
    for (const b of host.everyone()) {
      for (const st of statesOf(b).slice()) {
        const d = stateDef(st.id);
        const list = statesOf(b);
        // This loop waits (the lines above), and a cure meanwhile may have taken the
        // state away: never splice at -1, that would remove an unrelated one.
        if (!list.includes(st)) continue;
        if (!d) { list.splice(list.indexOf(st), 1); continue; }
        if (d.hpTurn && alive(b)) await tickOne(b, d);
        if (d.spread && alive(b))
          for (const o of host.friends(b)) {
            if (o === b || statesOf(o).some((s: any) => s.id === d.id)) continue;
            if (rnd(100) < d.spread * rate(o, "state", String(d.id))) caught.push([o, d]);
          }
        if (!d.forever && !st.stays) st.turns--;
        if (st.turns > 0) continue;
        const at = list.indexOf(st);
        if (at < 0) continue;
        list.splice(at, 1);
        if (alive(b)) await runOut(b, d);
      }
    }
    // Whoever catches something does so once the round is over, not half way through it.
    for (const [b, d] of caught) if (!statesOf(b).some((s: any) => s.id === d.id)) await addStateTo(b, d.id);

    // ---- M3·B round-end effects: trait regen, TP regen, buff expiry ----
    for (const b of host.everyone()) {
      if (!alive(b)) continue;
      const hr = sum(b, "special", "hpRegen");
      if (hr) {
        const amt = Math.max(1, Math.floor((host.stat(b, "mhp") * Math.abs(hr)) / 100));
        if (hr > 0) {
          host.heal(b, amt);
          await say(phrase("{name} recovers {amt} HP.", { name: name(b), amt }), 500);
        } else {
          const lost = await host.hurt(b, amt);
          await say(phrase("{name} takes {lost} damage.", { name: name(b), lost }), 500);
          await tell(b);
          await fell(b);
        }
      }
      const mr = sum(b, "special", "mpRegen");
      if (mr) {
        const amt = Math.floor((host.stat(b, "mmp") * mr) / 100);
        if (amt) host.addMp(b, amt);
      }
      const tr = sum(b, "special", "tpRegen");
      if (tr) host.addTp(b, tr);
      if (b.buffs)
        for (const stat of tickBuffDurations(b.buffs)) {
          host.clampVitals(b);
          await say(phrase("{name}'s {stat} returns to normal.", { name: name(b), stat: stat.toUpperCase() }), 450);
        }
    }
    refresh();
  }

  /** The battle is over: what ends with it goes, and HP fits its limit again. */
  function afterBattle(b: any): void {
    if (b.states) b.states = b.states.filter((st: any) => { const d = stateDef(st && st.id); return d && !d.removeAtEnd && !st.stays; });
    delete b.buffs;
  }

  return {
    stateDef, statesOf, defsOf, heldBy, cannotAct, holdNow, addStateTo, removeStateFrom, applySkillState,
    applyAttackStates, lose, tell, afterHit, afterBlow, drinksIn, hitPct, tickStates, afterBattle, helps,
  };
}
