/* RPGAtlas — src/engine/scenes/party-info.ts
   The thinking half of the Skills, Equip, Status and Items menus: which stats
   to show, what a piece of gear would change, which gear suits a hero best,
   who knows which skill, and what a spell or an item does outside a battle.
   No page access, so tests-unit/party-info.test.ts can check it.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA } from "../../shared/deps.js";
import { getFormula, mzApplyVariance } from "../../shared/formula.js";
import type { ChartAxis } from "../../shared/stat-chart.js";
import { clamp, rnd } from "../util.js";
import { ctx } from "../state/engine-context.js";
import {
  G, actorClass, actorEffCarrier, actorFormulaFacade, addInv, canActorEquip, canDualWield,
  dbFor, invCount, learnedSkills, param, skillBlocked, skillMpCost, skillPowerRate,
} from "../state/game-state.js";
import { useItemStates } from "../state/item-states.js";
import { endsState, takesStates } from "../../shared/state-rules.js";
import { statName } from "./trait-text.js";

// ------------------------------------------------------------------ stats

/** The stats that share one scale, and so fit on the polygon. Luck joins once
 *  somebody in the party has any. */
export function fightStats(): string[] {
  const keys = ["atk", "def", "mat", "mdf", "agi"];
  return G.party.some((a: any) => param(a, "luk") > 0) ? [...keys, "luk"] : keys;
}
export function allStats(): string[] {
  return ["mhp", "mmp", ...fightStats()];
}
export type Stats = Record<string, number>;
export function statsOf(a: any): Stats {
  const out: Stats = {};
  for (const s of [...allStats(), "luk"]) out[s] = param(a, s);
  return out;
}
export function chartAxes(stats: Stats, other: Stats): ChartAxis[] {
  return fightStats().map((s) => ({ label: statName(s), value: stats[s], other: other[s] }));
}

export interface Comparison { label: string; stats: Stats }
/** What the Status menu can hold a hero up against. */
export function comparisons(a: any): Comparison[] {
  const out: Comparison[] = [];
  if (G.party.length > 1) {
    const all = G.party.map(statsOf);
    const mean: Stats = {};
    for (const s of Object.keys(all[0]))
      mean[s] = Math.round(all.reduce((sum: number, one: Stats) => sum + one[s], 0) / all.length);
    out.push({ label: "Party average", stats: mean });
    for (const b of G.party) if (b !== a) out.push({ label: b.name, stats: statsOf(b) });
  }
  out.push({ label: "Without gear", stats: statsOf({ ...a, weaponId: 0, weapon2Id: 0, armorId: 0 }) });
  out.push({ label: "At level " + (a.level + 1), stats: statsOf({ ...a, level: a.level + 1 }) });
  return out;
}

// ------------------------------------------------------------------- gear

export interface GearSlot {
  key: "weaponId" | "weapon2Id" | "armorId";
  kind: "weapon" | "armor";
  label: string;
  icon: number;
  /** A trait or state keeps this slot from being changed. */
  locked: boolean;
}
export type GearChange = Partial<Record<GearSlot["key"], number>>;

export function gearSlots(a: any): GearSlot[] {
  const carrier = actorEffCarrier(a);
  const locked = (kind: string) =>
    RA.traitsOf(carrier, "equip", "lock:" + kind).length > 0 ||
    RA.traitsOf(carrier, "equip", "seal:" + kind).length > 0;
  const slots: GearSlot[] = [{ key: "weaponId", kind: "weapon", label: "Weapon", icon: 48, locked: locked("weapon") }];
  if (canDualWield(a))
    slots.push({ key: "weapon2Id", kind: "weapon", label: "Second weapon", icon: 48, locked: locked("weapon") });
  slots.push({ key: "armorId", kind: "armor", label: "Armor", icon: 56, locked: locked("armor") });
  return slots;
}
export function gearIn(a: any, slot: GearSlot): any {
  return RA.byId(dbFor(slot.kind), a[slot.key]);
}
/** The hero's stats as they would be with other gear on. */
export function statsWith(a: any, change: GearChange): Stats {
  return statsOf({ ...a, ...change });
}

/** How much a piece does for this hero: each stat counts for as much as the
 *  hero's class is good at it, so a mage values Magic over Attack. */
export function gearWorth(a: any, piece: any): number {
  const cls = actorClass(a);
  const natural = (s: string) => (cls.base[s] || 0) + (cls.growth[s] || 0) * (a.level - 1);
  const typical = ["atk", "def", "mat", "mdf", "agi"].reduce((sum, s) => sum + natural(s), 0) / 5;
  let worth = 0;
  for (const [s, v] of Object.entries((piece && piece.params) || {})) {
    const weight = s === "mhp" || s === "mmp" ? typical / 5 : s === "luk" ? typical / 4 : natural(s);
    worth += (Number(v) || 0) * weight;
  }
  return worth;
}

/** What the bag holds for this slot: pieces the hero can wear, best first, and
 *  how many others do not suit their class. */
export function gearChoices(a: any, slot: GearSlot): { fits: any[]; others: number } {
  const owned = dbFor(slot.kind).filter((e: any) => invCount(slot.kind, e.id) > 0);
  const fits = owned.filter((e: any) => canActorEquip(a, slot.kind, e.id));
  const worth = new Map<any, number>(fits.map((e: any) => [e, gearWorth(a, e)]));
  fits.sort((x: any, y: any) => worth.get(y)! - worth.get(x)!);
  return { fits, others: owned.length - fits.length };
}

export function bestGear(a: any): GearChange {
  const slots = gearSlots(a).filter((s) => !s.locked);
  const left: Record<string, Record<number, number>> = {
    weapon: { ...G.inv.weapon }, armor: { ...G.inv.armor },
  };
  for (const s of slots) if (a[s.key]) left[s.kind][a[s.key]] = (left[s.kind][a[s.key]] || 0) + 1;
  const change: GearChange = {};
  for (const s of slots) {
    let best = 0, worth = 0;
    for (const piece of dbFor(s.kind)) {
      if (!(left[s.kind][piece.id] > 0) || !canActorEquip(a, s.kind, piece.id)) continue;
      const w = gearWorth(a, piece);
      if (w > worth || (w === worth && w > 0 && piece.id === a[s.key])) { best = piece.id; worth = w; }
    }
    if (best) left[s.kind][best]--;
    change[s.key] = best;
  }
  return change;
}
export function noGear(a: any): GearChange {
  const change: GearChange = {};
  for (const s of gearSlots(a)) if (!s.locked) change[s.key] = 0;
  return change;
}
export function changesGear(a: any, change: GearChange): boolean {
  return Object.entries(change).some(([key, id]) => (a[key] || 0) !== id);
}
/** Swap gear between the hero and the bag. */
export function wear(a: any, change: GearChange): void {
  const slots = gearSlots(a).filter((s) => !s.locked && change[s.key] != null);
  for (const s of slots) if (a[s.key]) addInv(s.kind, a[s.key], 1);
  for (const s of slots) {
    const id = change[s.key]!;
    if (id) addInv(s.kind, id, -1);
    a[s.key] = id;
  }
  a.hp = Math.min(a.hp, param(a, "mhp"));
  a.mp = Math.min(a.mp, param(a, "mmp"));
}

// ----------------------------------------------------------------- skills

export interface KnownSkill { skill: any; owners: any[] }
/** Every skill somebody in `party` knows, grouped by kind, with who knows it. */
export function knownSkills(party: any[]): KnownSkill[] {
  const found = new Map<number, KnownSkill>();
  for (const a of party) {
    for (const skill of learnedSkills(a)) {
      const known = found.get(skill.id) || { skill, owners: [] };
      known.owners.push(a);
      found.set(skill.id, known);
    }
  }
  const kinds = RA.typeList(ctx.proj, "skillTypes").map((t: any) => t.key);
  const rank = (k: KnownSkill) => (kinds.indexOf(k.skill.type) + 1 || 99) * 1e6 + ctx.proj.skills.indexOf(k.skill);
  return [...found.values()].sort((x, y) => rank(x) - rank(y));
}
/** The level at which the class teaches something this hero does not know. */
export function nextSkillLevel(a: any): number {
  const known = learnedSkills(a).map((s: any) => s.id);
  const levels = (actorClass(a).learnings || [])
    .filter((l: any) => l.level > a.level && !known.includes(l.skillId))
    .map((l: any) => l.level);
  return levels.length ? Math.min(...levels) : 0;
}
export function usesTp(): boolean {
  const p = ctx.proj;
  return !!p.system.displayTp ||
    (p.skills || []).some((s: any) => s && (s.tpCost || s.gainTp)) ||
    (p.items || []).some((it: any) => it && it.gainTp);
}

const stateOf = (id: any): any => RA.byId(ctx.proj.states || [], Number(id));
/** The states this would take from `target`. */
function curedBy(eff: any, target: any): number[] {
  if (!takesStates(eff)) return [];
  return (target.states || []).map((st: any) => Number(st && st.id != null ? st.id : st)).filter(endsState(eff, stateOf));
}
/** Does it give a state for the road (Quiet Steps), one that wears off by walking? */
function givesRoadState(s: any): boolean {
  const d = !takesStates(s) && s.stateId && stateOf(s.stateId);
  return !!d && Number(d.stepsToRemove) > 0 && !d.removeAtEnd;
}
/** Healing spells work in the menu. One that heals nothing (Levitate) has no
 *  use outside a battle. */
export function worksInMenu(s: any): boolean {
  if (s.type !== "heal") return false;
  return !(String(s.formula || "").trim() === "0" && !s.power && !s.powerPct) || (takesStates(s) && s.stateOp !== "dispel") || givesRoadState(s);
}
/** Why this hero cannot cast the skill right now, or "". */
export function castProblem(a: any, s: any): string {
  if (a.hp <= 0) return a.name + " has fallen.";
  if (skillBlocked(a, s)) return a.name + " can't use this skill right now.";
  if (a.mp < skillMpCost(a, s)) return a.name + " needs more MP.";
  if (usesTp() && (Number(a.tp) || 0) < (Number(s.tpCost) || 0)) return a.name + " needs more TP.";
  return "";
}

/** How hard a skill hits before the target's defense, or null when a formula
 *  decides and needs a target to answer. */
export function skillStrength(a: any, s: any): number | null {
  if (s.type === "heal" || (s.formula && getFormula(s.formula))) return null;
  const stat = param(a, s.type === "phys" ? "atk" : "mat");
  return Math.max(1, Math.floor(((Number(s.power) || 0) + stat * 2) * skillPowerRate(a, s)));
}

export interface Effect { hp: number; mp: number; revives: boolean; cures: number[]; extra: boolean }

/** Formula rolls sit in the middle for a preview, and are real for a cast. */
const middle = (n: number): number => Math.floor(n / 2);

/** What a healing spell does for `target`: the battle rules, without the
 *  battle's random spread on ordinary spells. */
export function spellEffect(a: any, s: any, target: any, roll: (n: number) => number = middle): Effect {
  const rec = RA.traitRate(actorEffCarrier(target), "special", "recovery", 1);
  const f = s.formula ? getFormula(s.formula) : null;
  let amount: number;
  if (f) {
    const base = f.eval({
      a: actorFormulaFacade(a), b: actorFormulaFacade(target),
      v: (n: any) => Number(G.vars[n]) || 0, randomInt: roll,
    });
    amount = Math.max(0, Math.round(mzApplyVariance(base, Number(s.variance) || 0, roll) * rec)) + (Number(s.power) || 0);
  } else {
    amount = Math.max(1, Math.floor(((Number(s.power) || 0) + param(a, "mat") * 1.2) * skillPowerRate(a, s) * rec));
  }
  const mp = s.dmgType === "mp" ? amount : 0;
  const hp = (mp ? 0 : amount) + (s.powerPct ? Math.floor((param(target, "mhp") * s.powerPct) / 100) : 0);
  return { hp, mp, revives: !!s.revive, cures: curedBy(s, target), extra: givesRoadState(s) };
}

/** What an item does for `target`, for the preview; useItemOn does the real thing. */
export function itemEffect(it: any, target: any): Effect {
  const carrier = actorEffCarrier(target);
  const rec = RA.traitRate(carrier, "special", "recovery", 1) * RA.traitRate(carrier, "special", "itemEffect", 1);
  const f = it.formula ? getFormula(it.formula) : null;
  const me = f ? actorFormulaFacade(target) : null;
  const flat = (Number(it.hp) || 0) + Math.floor((param(target, "mhp") * (it.hpPct || 0)) / 100) +
    (f ? Math.max(0, Math.round(f.eval({ a: me, b: me, v: (n: any) => Number(G.vars[n]) || 0, randomInt: middle }))) : 0);
  const mp = (Number(it.mp) || 0) + Math.floor((param(target, "mmp") * (it.mpPct || 0)) / 100);
  return {
    hp: Math.floor(flat * rec), mp: Math.floor(mp * rec), revives: !!it.revive,
    cures: curedBy(it, target),
    extra: !!((it.stateId && !takesStates(it)) || (it.buffs || []).length || (it.grow || []).length ||
      (it.learn || []).length || it.gainTp),
  };
}

export function hasState(a: any, id: number): boolean {
  return (a.states || []).some((st: any) => (st && st.id != null ? st.id : st) === id);
}
/** Why using this on `target` would be a waste, or "". */
export function wasteReason(e: Effect, target: any): string {
  const fallen = target.hp <= 0;
  if (e.revives) return fallen ? "" : target.name + " is still standing.";
  if (fallen) return target.name + " has fallen. This can't bring them back.";
  if (e.extra || e.cures.some((id) => hasState(target, id))) return "";
  if (e.hp > 0 && target.hp < param(target, "mhp")) return "";
  if (e.mp > 0 && target.mp < param(target, "mmp")) return "";
  return target.name + " doesn't need this right now.";
}

/** HP and MP as they would be afterwards. */
export function vitalsAfter(e: Effect, target: any): { hp: number; mp: number } {
  const hp = e.revives ? Math.max(1, e.hp) : target.hp + e.hp;
  return { hp: clamp(hp, 0, param(target, "mhp")), mp: clamp(target.mp + e.mp, 0, param(target, "mmp")) };
}

/** Cast a healing spell from the menu. The cost is paid once, however many
 *  heroes it reaches. */
export function castFromMenu(a: any, s: any, targets: any[]): void {
  a.mp -= skillMpCost(a, s);
  if (usesTp() && s.tpCost) a.tp = Math.max(0, (Number(a.tp) || 0) - Number(s.tpCost));
  for (const t of targets) {
    const e = spellEffect(a, s, t, rnd);
    Object.assign(t, vitalsAfter(e, t));
    if (e.cures.length || e.extra) useItemStates(s, t, rnd);
  }
}
