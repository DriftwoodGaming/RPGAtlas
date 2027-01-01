/* RPGAtlas — src/engine/state/game-state.ts
   The live game state `G` and the actor/param/exp/inventory helpers, extracted
   verbatim from the js/engine.js monolith's "game state" section (Phase 1
   Stage B), plus the quest-runtime wiring. Logic unchanged: only the closure
   references were converted — the live project is read through ctx.proj and
   refreshAllPages (which lives with the map runtime) is reached through the
   fns forward-ref registry. The quest runtime is created by initQuestRuntime(),
   called from the engine body at the same point the monolith created it; the
   quest exports are live `let` bindings assigned there.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "../../shared/words.js";
import { RA, RPGAtlasQuests } from "../../shared/deps.js";
import { clamp, sysSe } from "../util.js";
import {
  gearId, pieceAllowed, pieceById, setGear, slotBlocked, slotDefs, tidyGear,
  type GearKind, type LoosePiece, type SlotDef,
} from "../../shared/equip-slots.js";
import { traitsAt, traitsBetween } from "../../shared/level-traits.js";
import { traitWords } from "../../shared/trait-words.js";
import { asNumber, findValue, valueOfAll } from "../../shared/custom-values.js";
import { baseIdOf, giveInv, ownedCount, takeInv } from "./made-gear.js";
import { ctx, fns } from "./engine-context.js";
import { defaultWorld } from "./default-world.js";

// Project Beacon MP1·A: the game state now LIVES on the default world
// instance — the initial shape moved verbatim to createInitialGameState() in
// src/shared/sim/world.ts. `G` stays the same const object reference for the
// life of the session, so every stable-identity assumption holds unchanged:
// the quest runtime closes over it, saves and New Game mutate its fields in
// place, and no reader can tell the difference. Multiplayer code reaches
// OTHER worlds' state as `world.g`; this binding is the solo session's.
export const G: any = defaultWorld.g;

export function expForLevel(lv: any): number {
  let t = 0;
  for (let l = 2; l <= lv; l++)
    t += Math.floor(20 * Math.pow(l - 1, 1.75) + 30);
  return t;
}
export function actorClass(a: any): any {
  return RA.byId(ctx.proj.classes, a.classId) || ctx.proj.classes[0];
}
export function skillElement(skill: any): any {
  return RA.elementOfSkill(skill);
}
// ---- effective traits (Project Compass M3·B) ----
// A battler's live trait list = its class (or enemy record) traits plus the
// traits of every state currently on it (imported Silence/Blind-style states
// carry rows). Native projects: states/enemies have no traits, so every read
// below returns the exact pre-M3·B value.
/** Trait rows carried by a battler's active states (`{id,turns}` entries;
 *  stray numeric entries from pre-fix saves are read too). */
export function stateTraitRows(states: any): any[] {
  if (!states || !states.length) return [];
  const out: any[] = [];
  for (const st of states) {
    const d = RA.byId(ctx.proj.states || [], st && st.id != null ? st.id : st);
    if (d && d.traits && d.traits.length) out.push(...d.traits);
  }
  return out;
}
/** The hero's own entry in Database ▸ Actors. Its traits stay with them
 *  whatever class they change to. */
export function actorRecord(a: any): any {
  return RA.byId(ctx.proj.actors || [], a.actorId) || {};
}
const withRows = (c: any, extra: any[]): any => (extra.length ? { traits: [...(c.traits || []), ...extra] } : c);
/** Traits of the hero themselves: class, actor and states, without gear. What
 *  slots they have and what they may wear is decided by these. */
export function ownCarrier(a: any): any {
  const cls = actorClass(a) || {}, now = traitsAt(cls.traits, a.level);
  return withRows(now === cls.traits ? cls : { traits: now }, [...traitsAt(actorRecord(a).traits, a.level), ...stateTraitRows(a.states)]);
}
/** The traits the hero's class and they themselves bring after level `from`, up to
 *  `to`, lowest level first. */
export function traitsGained(a: any, from: number, to?: number): any[] {
  return traitsBetween([...((actorClass(a) || {}).traits || []), ...(actorRecord(a).traits || [])], from, to);
}
/** After a change of level: gear a trait of that level rules out goes back in the bag. */
export function regear(a: any): void {
  for (const loose of [...sanitizeEquipment(a), ...dropSealed(a)]) addInv(loose.kind, loose.id, 1);
}
/** Effective trait carrier for an ACTOR (class, actor, states and the gear they
 *  wear) — a plain `{traits}` object usable with RA.traitRate/traitSum/traitsOf. */
export function actorEffCarrier(a: any): any {
  return withRows(ownCarrier(a), activeGear(a).flatMap((g) => g.piece.traits || []));
}

// ---- equipment slots (shared/equip-slots.ts) ----
const gearLimits = (a: any): any[] => [(actorClass(a) || {}).cannotWear, actorRecord(a).cannotWear];
/** The slots this hero has, in the order of Database ▸ Types. */
export function slotsOf(a: any): SlotDef[] {
  const limits = gearLimits(a);
  return slotDefs(ctx.proj, canDualWield(a)).filter((s) => !slotBlocked(limits, s.typeId));
}
/** Does one of these traits seal the slot, or (`rule` "lock") hold it as it is? */
export function slotRuled(carrier: any, slot: SlotDef, rule: "seal" | "lock"): boolean {
  return RA.traitsOf(carrier, "equip", rule + ":" + slot.kind).length > 0 ||
    RA.traitsOf(carrier, "equip", rule + ":slot:" + slot.typeId).length > 0;
}
export interface WornPiece { slot: SlotDef; piece: any }
/** What the hero wears that counts. A sealed slot gives nothing (trait 54): one
 *  the hero has sealed, or one another piece needs, as a two-handed sword does. */
export function activeGear(a: any): WornPiece[] {
  const own = ownCarrier(a);
  const worn = slotsOf(a)
    .map((slot) => ({ slot, piece: pieceById(ctx.proj, slot.kind, gearId(a, slot.key)) }))
    .filter((g) => g.piece && !slotRuled(own, g.slot, "seal"));
  return worn.filter((g) => !sealingPiece(worn, g.slot));
}
/** The worn piece that keeps this slot empty, if there is one. */
export function sealingPiece(worn: WornPiece[], slot: SlotDef): WornPiece | null {
  return worn.find((g) => g.slot.typeId !== slot.typeId && (g.piece.traits || []).length && slotRuled(g.piece, slot, "seal")) || null;
}
export function skillMpCost(a: any, skill: any): number {
  return Math.max(
    0,
    Math.ceil(
      (skill.mp || 0) * RA.traitRate(actorEffCarrier(a), "special", "mpCost", 1),
    ),
  );
}
export function skillPowerRate(a: any, skill: any): number {
  return RA.traitRate(actorEffCarrier(a), "skill", skill.type, 1);
}
export function actorIncomingRate(
  a: any,
  element: any,
  guarding: any,
  kind?: "phys" | "magic" | null,
): number {
  const c = actorEffCarrier(a);
  let rate = RA.traitRate(c, "element", element, 1);
  rate *= RA.traitRate(c, "special", "damageTaken", 1);
  // M3·B: MZ pdr/mdr fold in when the caller knows the damage kind (absent
  // traits ⇒ ×1, byte-identical natively).
  if (kind === "phys") rate *= RA.traitRate(c, "special", "physDamage", 1);
  else if (kind === "magic") rate *= RA.traitRate(c, "special", "magicDamage", 1);
  if (guarding) {
    rate *= RA.traitRate(c, "special", "guardDamage", 0.55);
    // MZ grd (guardEffect) deepens the guard — ÷grd, default 1 (M3·B).
    const grd = RA.traitRate(c, "special", "guardEffect", 1);
    if (grd > 0 && grd !== 1) rate /= grd;
  }
  return rate;
}
/** Is this skill sealed / type-gated for the actor (M3·B trait codes
 *  41/42/44)? Reads `stype || type` so imported heal skills keep their MZ
 *  skill type for gating. Native classes carry none of these keys ⇒ false. */
export function skillBlocked(a: any, skill: any): boolean {
  const c = actorEffCarrier(a);
  if (!((c.traits || []).length)) return false;
  const gateType = String(skill.stype || skill.type || "");
  if (RA.traitsOf(c, "skill", "seal:" + skill.id).length) return true;
  if (gateType && RA.traitsOf(c, "skill", "sealType:" + gateType).length) return true;
  // Add-Skill-Type gating: once a battler has ANY granted types, project
  // skill types it wasn't granted are unusable (MZ). Types outside the
  // project's skillTypes list (Atlas natives like "heal") stay ungated.
  const grants = (c.traits || []).filter(
    (t: any) => t && t.type === "skill" && String(t.key).startsWith("addType:"),
  );
  if (grants.length && gateType) {
    const listed = RA.typeList(ctx.proj, "skillTypes").some((s: any) => s.key === gateType);
    if (listed && !grants.some((t: any) => String(t.key) === "addType:" + gateType))
      return true;
  }
  return false;
}
export function canActorEquip(a: any, kind: GearKind, itemId: any): boolean {
  if (!itemId) return true;
  const piece = pieceById(ctx.proj, kind, itemId);
  return !!piece && pieceAllowed(ctx.proj, gearLimits(a), kind, piece) && RA.canEquip(ownCarrier(a), kind, baseIdOf(itemId));
}
/** Two-weapon fighting (post-1.1): the `special`/`dualWield` trait opens a
 *  second weapon slot (`a.weapon2Id`). Native classes never carry the key. */
export function canDualWield(a: any): boolean {
  return RA.traitsOf(ownCarrier(a), "special", "dualWield").length > 0;
}
/** Moves every piece to a slot it belongs in, takes off what this hero can't
 *  wear (any more) and answers with it, for the bag. */
export function sanitizeEquipment(a: any): LoosePiece[] {
  return tidyGear(ctx.proj, a, slotsOf(a), (kind, piece) => canActorEquip(a, kind, piece.id));
}
/** Takes off what another worn piece leaves no room for, and answers with it. */
export function dropSealed(a: any): LoosePiece[] {
  const active = new Set(activeGear(a).map((g) => g.slot.key)), own = ownCarrier(a);
  return slotsOf(a).flatMap((slot) => {
    const id = gearId(a, slot.key);
    if (!id || active.has(slot.key) || slotRuled(own, slot, "seal")) return [];
    setGear(a, slot.key, 0);
    return [{ kind: slot.kind, id }];
  });
}
export function param(a: any, stat: any): number {
  const c = actorClass(a);
  let v = Math.floor(
    (c.base[stat] || 0) + (c.growth[stat] || 0) * (a.level - 1),
  );
  // Permanent per-actor bonus from the Change Parameters command (Project
  // Compass M2·C). Absent on every actor that never ran it → identical value.
  if (a.paramPlus) v += a.paramPlus[stat] || 0;
  const gear = activeGear(a);
  for (const g of gear) if (g.piece.params) v += g.piece.params[stat] || 0;
  const eff = withRows(ownCarrier(a), gear.flatMap((g) => g.piece.traits || []));
  v = Math.floor(v * RA.traitRate(eff, "param", stat, 1));
  // Luck floors at 0 (a missing Luck must read as neutral 0, not 1); the
  // classic seven keep their ≥1 floor.
  return Math.max(stat === "luk" ? 0 : 1, v);
}
/** Read-only battler facade for the sandboxed damage-formula evaluator
 *  (Project Compass M3·A, decision D1) — a plain snapshot of exactly the
 *  whitelisted stats, nothing else reachable. */
export function actorFormulaFacade(a: any): any {
  return {
    atk: param(a, "atk"), def: param(a, "def"), mat: param(a, "mat"),
    mdf: param(a, "mdf"), agi: param(a, "agi"), mhp: param(a, "mhp"),
    mmp: param(a, "mmp"), hp: a.hp, mp: a.mp, level: a.level || 1,
    luk: param(a, "luk"),
    custom: (id: number) => asNumber(customValue(a, id)),
  };
}
/** What a Custom Value (by number or name) comes to for a fighter: their own entry,
 *  their class, what they wear and their states together. For anything else, such as
 *  a weapon from the Database, what that entry says. */
export function customValue(b: any, which: any): number | string | boolean | null {
  const v = findValue(ctx.proj, which);
  if (!v) return null;
  if (!b || (!b.d && !b.actorId)) return valueOfAll([b], v);
  const states = (b.states || []).map((st: any) => RA.byId(ctx.proj.states || [], st && st.id != null ? st.id : st));
  return valueOfAll(b.d ? [b.d, ...states] : [actorRecord(b), actorClass(b), ...activeGear(b).map((g) => g.piece), ...states], v);
}
export function learnedSkills(a: any): any[] {
  const c = actorClass(a);
  // Class learnings by level, plus any skill taught via Change Skills, minus
  // any suppressed via forget (Project Compass M2·C). Both lists are absent on
  // untouched actors → the exact class-learning set as before.
  const ids: number[] = (c.learnings || [])
    .filter((l: any) => l.level <= a.level)
    .map((l: any) => l.skillId);
  if (a.skills) for (const id of a.skills) if (!ids.includes(id)) ids.push(id);
  // Add-Skill traits (M3·B, `skill`/`add:<id>`) grant for real — from the
  // class, the actor, their gear and active states. M1's inert numeric-key
  // rows never match.
  for (const t of actorEffCarrier(a).traits || []) {
    if (t && t.type === "skill" && String(t.key).startsWith("add:")) {
      const id = Number(String(t.key).slice(4)) || 0;
      if (id && !ids.includes(id)) ids.push(id);
    }
  }
  const forgot = a.forgot;
  return ids
    .filter((id: number) => !(forgot && forgot.includes(id)))
    .map((id: number) => RA.byId(ctx.proj.skills, id))
    .filter(Boolean);
}
export function makeActor(actorId: any): any {
  const d = RA.byId(ctx.proj.actors, actorId);
  if (!d) return null;
  const a: any = {
    actorId,
    name: d.name,
    classId: d.classId,
    charset: d.charset,
    level: d.level || 1,
    exp: expForLevel(d.level || 1),
    weaponId: d.weaponId || 0,
    armorId: d.armorId || 0,
    weapon2Id: d.weapon2Id || 0,
    equips: { ...(d.equips || {}) },
    hp: 1,
    mp: 1,
    // battle row (Phase 5): "front" unless the actor is authored back-row
    row: d.row === "back" ? "back" : "front",
  };
  if (d.nickname) a.nickname = d.nickname;
  if (d.profile) a.profile = d.profile;
  sanitizeEquipment(a);
  dropSealed(a);
  a.hp = param(a, "mhp");
  a.mp = param(a, "mmp");
  return a;
}
/** The highest level this hero can reach, or 0 for no limit. */
export function topLevel(a: any): number {
  return Number(actorRecord(a).maxLevel) || 0;
}
/** `quiet` leaves out the level-up sound: the victory screen plays its own. */
export function gainExp(a: any, amount: any, log: any, quiet = false): void {
  a.exp += amount;
  const top = topLevel(a);
  // A hero at their highest level keeps no EXP for later.
  if (top) a.exp = Math.min(a.exp, Math.max(expForLevel(top), expForLevel(a.level)));
  const start = a.level;
  while (a.exp >= expForLevel(a.level + 1)) {
    const before = learnedSkills(a).map((s: any) => s.id);
    a.level++;
    a.hp = Math.min(a.hp + 10, param(a, "mhp"));
    if (log) log(say("{name} reached level {level}!", { name: a.name, level: a.level }));
    if (!quiet) sysSe("levelup");
    for (const s of learnedSkills(a)) {
      if (!before.includes(s.id) && log)
        log(say("{name} learned {name2}!", { name: a.name, name2: s.name }));
    }
    if (log) for (const t of traitsGained(a, a.level - 1, a.level)) {
      const words = traitWords(ctx.proj, t);
      if (words) log(say("{name} gained a trait: {words}!", { name: a.name, words }));
    }
  }
  if (a.level > start && traitsGained(a, start, a.level).length) regear(a);
}
export function addInv(kind: any, id: any, n: any): void {
  const bag = G.inv[kind];
  bag[id] = clamp((bag[id] || 0) + n, 0, 99);
  if (!bag[id]) delete bag[id];
}
export function invCount(kind: any, id: any): number {
  return G.inv[kind][id] || 0;
}
export function dbFor(kind: any): any {
  return kind === "item"
    ? ctx.proj.items
    : kind === "weapon"
      ? ctx.proj.weapons
      : ctx.proj.armors;
}

// ---- Multi-currency wallet ----
// Currency ids come from system.types.currencyTypes. Id 1 (the list's first
// entry, the classic money) is an alias for G.gold — one purse, every legacy
// reader (battle rewards, HUD, plugins, startGold) untouched. Ids ≥ 2 live in
// G.wallet with the same 0–9,999,999 clamp as gold.
export function currencyBalance(id: any): number {
  const cid = Number(id) || 0;
  if (cid <= 1) return G.gold;
  return (G.wallet && G.wallet[cid]) || 0;
}
export function addCurrency(id: any, n: any): void {
  const cid = Number(id) || 0;
  if (cid <= 1) {
    G.gold = clamp(G.gold + n, 0, 9999999);
    return;
  }
  if (!G.wallet) G.wallet = {};
  G.wallet[cid] = clamp((G.wallet[cid] || 0) + n, 0, 9999999);
}
/** Display name for a currency: id ≤ 1 = the system.currency unit ("G");
 *  ids ≥ 2 = the Currency Types list entry's name. */
export function currencyName(id: any): string {
  const cid = Number(id) || 0;
  if (cid <= 1) return ctx.proj.system.currency;
  const t = RA.typeList(ctx.proj, "currencyTypes").find((c: any) => c.id === cid);
  return t ? t.name : "?";
}
/** Sum the `currencyRewards` rows of the given enemy DEFINITIONS into one
 *  total per currency, ordered by first appearance. Malformed rows (missing
 *  id, zero/negative amount) pay nothing — rewards only ever add. Pure, so
 *  the battle scene's victory payout is unit-testable without a DOM. */
export function currencyRewardTotals(
  enemyDefs: any[],
): { currencyId: number; amount: number }[] {
  const totals = new Map<number, number>();
  for (const d of enemyDefs || []) {
    for (const r of (d && d.currencyRewards) || []) {
      const cid = Number(r && r.currencyId) || 0;
      const amt = Math.floor(Number(r && r.amount) || 0);
      if (cid < 1 || amt <= 0) continue;
      totals.set(cid, (totals.get(cid) || 0) + amt);
    }
  }
  return [...totals.entries()].map(([currencyId, amount]) => ({ currencyId, amount }));
}

// Quest runtime (js/quests.js): created by the engine body at the same point
// the monolith created it, so timing is identical. Project Beacon MP1·B: the
// runtime now LIVES on the world instance (defaultWorld.questRuntime) — it
// closes over `g`, so it is world-scoped state, exactly what the MP0·B audit
// classed it. The module-level exports below are the solo session's live
// mirrors of that world's runtime (the same pattern as `G = defaultWorld.g`):
// the destructured pieces are live exports — import sites always see the
// assigned values, unchanged.
export let questRuntime: any;
export let Quests: any;
export let questState: any;
export let objectiveDone: any;
export let evaluateQuestFailures: any;
export let noteBattleFailure: any;
export let onEnemyKilled: any;

export function initQuestRuntime(): void {
  defaultWorld.questRuntime = RPGAtlasQuests.create({
    say,
    G,
    RA,
    clamp,
    gainExp,
    // A quest that wants an Iron Sword takes a Jagged one too, plain ones first.
    addInv: (kind: any, id: any, n: any, how?: any) => (n < 0 ? takeInv(kind, id, -n) : giveInv(kind, id, n, how)),
    invCount: ownedCount,
    dbFor,
    refreshAllPages: (...args: any[]) => fns.refreshAllPages(...args),
    getProj: () => ctx.proj,
    now: () => Date.now(),
  });
  questRuntime = defaultWorld.questRuntime;
  ({
    Quests,
    questState,
    objectiveDone,
    evaluateQuestFailures,
    noteBattleFailure,
    onEnemyKilled,
  } = questRuntime);
}
