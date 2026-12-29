/* RPGAtlas — src/engine/scenes/skill-extras.ts
   What a skill or an item does besides damage, healing and states: stats that rise or
   fall for a while, stats that grow for good, skills learned, TP. The battle screen,
   online battles and fights on the map share it. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA } from "../../shared/deps.js";
import { learnedSkills } from "../state/game-state.js";
import { applyBuffOp, lukEffectRate } from "./battle-logic.js";
import type { FighterMath } from "./fighter-math.js";

export interface ExtrasHost {
  proj: any;
  rndf(): number;
  math: FighterMath;
  alive(b: any): boolean;
  name(b: any): string;
  clampVitals(b: any): void;
  gainTp(b: any, amount: number): void;
  say(text: string, ms: number): Promise<void>;
  /** Pictures: a stat changed ("ATK↑"), and everything about a hero is done. */
  changed?(b: any, words: string): void;
  done?(b: any): void;
}

export function createSkillExtras(host: ExtrasHost) {
  const { math, name, say } = host;
  return async function applySkillExtras(eff: any, target: any, user?: any): Promise<void> {
    if (!eff || !host.alive(target)) return;
    for (const be of eff.buffs || []) {
      const stat = be.stat.toUpperCase();
      if (be.op === "debuff") {
        // Debuff Rate (trait 12) and Luck: dice only when one of them is there.
        const hasRate = math.effHas(target, "param", "debuff:" + be.stat);
        const dr = hasRate ? math.effRate(target, "param", "debuff:" + be.stat, 1) : 1;
        const lr = user ? lukEffectRate(math.lukOf(user), math.lukOf(target)) : 1;
        if ((hasRate || lr !== 1) && host.rndf() >= dr * lr) {
          await say(name(target) + " shrugs off the " + stat + " drop!", 500);
          continue;
        }
      }
      const outcome = applyBuffOp(target.buffs || (target.buffs = {}), be.stat, be.op, Number(be.turns) || 1);
      if (!outcome) continue;
      host.clampVitals(target);
      if (host.changed) host.changed(target, stat + (outcome === "buff" ? "↑" : outcome === "debuff" ? "↓" : "—"));
      await say(name(target) + "'s " + stat + (outcome === "buff" ? " rises!" : outcome === "debuff" ? " falls!" : " returns to normal."), 500);
    }
    if (!target.d) {
      for (const g of eff.grow || []) {
        const plus = target.paramPlus || (target.paramPlus = {});
        plus[g.stat] = (plus[g.stat] || 0) + (Number(g.amount) || 0);
        await say(name(target) + "'s " + g.stat.toUpperCase() + " grew by " + g.amount + "!", 550);
      }
      for (const id of eff.learn || []) {
        const s = RA.byId(host.proj.skills, Number(id) || 0);
        if (!s) continue;
        const skills = target.skills || (target.skills = []), forgot = target.forgot, fi = forgot ? forgot.indexOf(s.id) : -1;
        if (fi >= 0) forgot.splice(fi, 1);
        if (!skills.includes(s.id) && !learnedSkills(target).some((k: any) => k.id === s.id)) skills.push(s.id);
        await say(name(target) + " learned " + s.name + "!", 550);
      }
      if (host.done) host.done(target);
    }
    if (eff.gainTp) host.gainTp(target, Number(eff.gainTp) || 0);
  };
}
