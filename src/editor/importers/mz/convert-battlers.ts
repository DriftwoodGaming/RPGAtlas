/* RPGAtlas — src/editor/importers/mz/convert-battlers.ts
   Project Compass M1·A / M3·B: the battler DB — Classes (curve fit + traits +
   learnings), Actors (every equipment slot, their own traits and story text),
   Enemies (stats + actions + condition kinds + their own trait carrier, M3·B),
   States (restrict / turns / `hpTurn` from the hrg trait, plus M3·B removal
   timing and live state traits). Up to 2.10 actor and equipment traits moved
   onto classes (D6); since 2.11 heroes, weapons and armor carry their own.
   Matrix §2/§5/§8. Copyright (C) 2026 RPGAtlas
   contributors — GPL-3.0-or-later (see LICENSE). */

import type {
  Actor,
  ClassDef,
  Enemy,
  EquipType,
  EnemyAction,
  EnemyActionCond,
  Learning,
  Params,
  StateDef,
} from "../../../shared/schema";
import type { ImportReport } from "./report";
import type {
  RmActor,
  RmClass,
  RmEnemy,
  RmEnemyAction,
  RmList,
  RmState,
  RmTrait,
} from "./raw-types";
import { setGear, slotDefs, type GearLimits } from "../../../shared/equip-slots";
import { paramsFromArray } from "./convert-system";
import { slugKey, PARAM_KEYS } from "./slug";
import { convertTraits, type TraitConvertCtx } from "./traits";

const round2 = (x: number): number => Math.round(x * 100) / 100;
const notNull = <T>(x: T | null): x is T => x != null;

/** Fit one MZ param curve (`params[p]`, levels at indices 1..L) to Atlas
 *  base(level 1) + linear growth(per level). */
function fitCurve(row: number[] | undefined): { base: number; growth: number } {
  const r = Array.isArray(row) ? row : [];
  const base = Number(r[1]) || 0;
  const last = r.length - 1;
  const growth = last > 1 ? round2((Number(r[last]) - base) / (last - 1)) : 0;
  return { base, growth };
}

// ---------------------------------------------------------------------------
// Classes
// ---------------------------------------------------------------------------

export function convertClasses(
  list: RmList<RmClass>,
  report: ImportReport,
  elementKeyByIndex: string[],
  skillTypeKeyByIndex: string[],
): ClassDef[] {
  const out: ClassDef[] = [];
  for (const c of (list || []).filter(notNull)) {
    const base: Params = {};
    const growth: Params = {};
    const params = c.params || [];
    for (let p = 0; p < 7; p++) {
      const key = PARAM_KEYS[p] as keyof Params;
      const fit = fitCurve(params[p]);
      base[key] = fit.base;
      growth[key] = fit.growth;
    }
    // Post-1.1: the luk curve (index 7) fits like the rest — Atlas grew a
    // Luck param. Only set when RM provided one, so the classic seven-key
    // shape is unchanged for hand-fed short arrays.
    if (params.length > 7) {
      const fit = fitCurve(params[7]);
      base.luk = fit.base;
      growth.luk = fit.growth;
    }

    const ctx: TraitConvertCtx = {
      elementKeyByIndex,
      skillTypeKeyByIndex,
      report,
      area: "Classes",
      owner: "the " + c.name + " class",
    };
    const traits = convertTraits(c.traits, ctx);
    const learnings: Learning[] = (c.learnings || [])
      .filter((l) => l && l.skillId)
      .map((l) => ({ level: l.level, skillId: l.skillId }));

    if (params.length) {
      report.bump("curve", () => ({
        area: "Classes",
        kind: "partial",
        what: "class stat curves",
        detail: "detailed level-by-level stat tables were simplified to a base value + steady growth",
      }));
    }

    const cls: ClassDef = { id: c.id, name: c.name, base, growth, traits };
    // RM's second weapon takes the shield's place (slot type 2).
    if (hasDual(traits)) cls.cannotWear = { slots: [2] };
    if (learnings.length) cls.learnings = learnings;
    out.push(cls);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Actors
// ---------------------------------------------------------------------------

const hasDual = (traits: { type: string; key: string }[]): boolean =>
  traits.some((t) => t.type === "special" && t.key === "dualWield");

/** RM's own five, for a project that names none. */
const RM_SLOTS: EquipType[] = ["Weapon", "Shield", "Head", "Body", "Accessory"].map((name, i) => ({ id: i + 1, name }));

export function convertActors(
  list: RmList<RmActor>,
  classes: ClassDef[],
  report: ImportReport,
  elementKeyByIndex: string[],
  skillTypeKeyByIndex: string[],
  equipTypes: EquipType[] = RM_SLOTS,
): Actor[] {
  const byClassId = new Map(classes.map((c) => [c.id, c]));
  const slots = slotDefs({ system: { types: { equipTypes: equipTypes.length ? equipTypes : RM_SLOTS } } });
  const out: Actor[] = [];
  for (const a of (list || []).filter(notNull)) {
    const actor: Actor = {
      id: a.id,
      name: a.name,
      classId: a.classId,
      level: a.initialLevel || 1,
    };
    const charset = slugKey(a.characterName || "") + (a.characterIndex ? "-" + a.characterIndex : "");
    if (charset) actor.charset = charset;

    if (a.traits && a.traits.length) {
      const traits = convertTraits(a.traits, {
        elementKeyByIndex, skillTypeKeyByIndex, report, area: "Actors", owner: a.name,
      });
      if (traits.length) actor.traits = traits;
    }

    // equips[] holds one id for each equipment type, in order. A dual-wield
    // hero's second one is a WEAPON id.
    const cls = byClassId.get(a.classId);
    const dualWield = hasDual(actor.traits || []) || (!!cls && hasDual(cls.traits));
    if (hasDual(actor.traits || [])) actor.cannotWear = { slots: [2] };
    (a.equips || []).forEach((id, i) => {
      if (!id) return;
      const slot = slots.find((s) => s.typeId === i + 1);
      if (i === 1 && dualWield) actor.weapon2Id = id;
      else if (slot) setGear(actor, slot.key, id);
    });

    if (a.nickname) actor.nickname = a.nickname;
    if (a.profile) actor.profile = a.profile;
    if (a.maxLevel && a.maxLevel < 99) actor.maxLevel = a.maxLevel;
    if (a.battlerName) {
      report.bump("sv-battler", () => ({
        area: "Actors",
        kind: "skipped",
        what: "side-view battler art",
        detail: "Atlas uses its own battle effects instead of side-view battler sheets",
      }));
    }
    out.push(actor);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Who can use which weapon and armor types (trait codes 51 and 52)
// ---------------------------------------------------------------------------

const typeRules = (traits: RmTrait[] | undefined, code: number): number[] =>
  (traits || []).filter((t) => t && t.code === code).map((t) => Number(t.dataId));

/** RM lists what a class may use, together with what its hero may; Atlas lists
 *  what a class can't. A class keeps everything its own heroes were allowed,
 *  and whatever they start with. A class without a single rule stays free. */
export function applyTypeRules(
  classes: ClassDef[],
  actors: Actor[],
  raw: { classes: RmList<RmClass>; actors: RmList<RmActor> },
  proj: { weapons: { id: number; wtypeId?: number }[]; armors: { id: number; atypeId?: number }[]; weaponTypes: { id: number }[]; armorTypes: { id: number }[] },
): void {
  for (const cls of classes) {
    const heroes = actors.filter((a) => a.classId === cls.id);
    const sources = [
      ...(raw.classes || []).filter(notNull).filter((c) => c.id === cls.id).map((c) => c.traits),
      ...(raw.actors || []).filter(notNull).filter((a) => a.classId === cls.id).map((a) => a.traits),
    ];
    const rule = (code: number, all: { id: number }[], worn: (number | undefined)[]): number[] => {
      const allowed = sources.flatMap((t) => typeRules(t, code));
      if (!allowed.length) return [];
      return all.map((t) => t.id).filter((id) => !allowed.includes(id) && !worn.includes(id));
    };
    const weapons = heroes.flatMap((a) => [a.weaponId, a.weapon2Id]).map((id) => (proj.weapons.find((w) => w.id === id) || {}).wtypeId);
    const armors = heroes.flatMap((a) => [a.armorId, ...Object.values(a.equips || {})]).map((id) => (proj.armors.find((w) => w.id === id) || {}).atypeId);
    const limits: GearLimits = { ...(cls.cannotWear || {}) };
    const noWeapons = rule(51, proj.weaponTypes, weapons), noArmors = rule(52, proj.armorTypes, armors);
    if (noWeapons.length) limits.weaponTypes = noWeapons;
    if (noArmors.length) limits.armorTypes = noArmors;
    if (Object.keys(limits).length) cls.cannotWear = limits;
  }
}

// ---------------------------------------------------------------------------
// Enemies
// ---------------------------------------------------------------------------

/** Map an MZ enemy action condition to Atlas's `EnemyActionCond` (matrix §8:
 *  always/turn/hp/state landed in M1·A; MP/party-level/switch in M3·C). The
 *  HP/MP range conditions keep only their upper bound — one partial line. */
function enemyCond(a: RmEnemyAction, report: ImportReport): EnemyActionCond | undefined {
  const rangeSimplified = () =>
    report.bump("enemy-cond", () => ({
      area: "Enemies",
      kind: "partial",
      what: "enemy action timing",
      detail: "some enemy action conditions were simplified",
    }));
  switch (a.conditionType) {
    case 0:
      return undefined; // Always.
    case 1:
      return { kind: "turn", a: a.conditionParam1 || 0, b: a.conditionParam2 || 0 };
    case 2:
      // HP rate between p1..p2 (0..1) → fires while HP ≤ the upper bound.
      rangeSimplified();
      return { kind: "hpBelow", pct: Math.round((a.conditionParam2 || 1) * 100) };
    case 3:
      // MP rate between p1..p2 → the same upper-bound simplification (M3·C).
      rangeSimplified();
      return { kind: "mpBelow", pct: Math.round((a.conditionParam2 || 1) * 100) };
    case 4:
      return { kind: "stateSelf", stateId: a.conditionParam1 || 0 };
    case 5:
      // Party level ≥ p1 (M3·C).
      return { kind: "partyLevel", a: a.conditionParam1 || 0 };
    case 6:
      // Switch p1 is ON (M3·C).
      return { kind: "switch", switchId: a.conditionParam1 || 0 };
    default:
      return undefined; // unknown condition type — the row always fires
  }
}

export function convertEnemies(
  list: RmList<RmEnemy>,
  report: ImportReport,
  elementKeyByIndex: string[],
  skillTypeKeyByIndex: string[],
): Enemy[] {
  const out: Enemy[] = [];
  for (const e of (list || []).filter(notNull)) {
    const enemy: Enemy = {
      id: e.id,
      name: e.name,
      stats: paramsFromArray(e.params),
    };
    if (e.battlerName) enemy.sprite = slugKey(e.battlerName);
    if (e.exp) enemy.exp = e.exp;
    if (e.gold) enemy.gold = e.gold;
    if (e.battlerHue) {
      report.bump("enemy-hue", () => ({
        area: "Enemies",
        kind: "partial",
        what: "enemy color tints",
        detail: "recolored enemies keep their base art (Atlas doesn't hue-shift battlers)",
      }));
    }

    const actions: EnemyAction[] = (e.actions || [])
      .filter((a) => a && a.skillId)
      .map((a) => {
        const cond = enemyCond(a, report);
        const act: EnemyAction = { skillId: a.skillId, weight: a.rating || 1 };
        if (cond) act.cond = cond;
        return act;
      });
    if (actions.length) enemy.actions = actions;

    // M3·C: dropItems → the optional `drops` carrier (kind 0 rows = "none").
    const DROP_KIND: Record<number, "item" | "weapon" | "armor"> = { 1: "item", 2: "weapon", 3: "armor" };
    const drops = (e.dropItems || [])
      .filter((d) => d && DROP_KIND[d.kind] && d.dataId)
      .map((d) => ({
        kind: DROP_KIND[d.kind],
        id: d.dataId,
        denominator: Math.max(1, Number(d.denominator) || 1),
      }));
    if (drops.length) enemy.drops = drops;
    // M3·B: enemies carry their own traits (D6 — the enemy IS its effective
    // battler). Element/state rates, counters, and combat specials all ride.
    if (e.traits && e.traits.length) {
      const rows = convertTraits(e.traits, {
        elementKeyByIndex,
        skillTypeKeyByIndex,
        report,
        area: "Enemies",
        owner: e.name,
      });
      if (rows.length) enemy.traits = rows;
    }
    out.push(enemy);
  }
  return out;
}

// ---------------------------------------------------------------------------
// States
// ---------------------------------------------------------------------------

export function convertStates(
  list: RmList<RmState>,
  report: ImportReport,
  elementKeyByIndex: string[],
  skillTypeKeyByIndex: string[],
): StateDef[] {
  const out: StateDef[] = [];
  for (const s of (list || []).filter(notNull)) {
    const st: StateDef = { id: s.id, name: s.name };
    if (s.iconIndex) st.icon = s.iconIndex;
    // Attack an enemy / anyone / an ally by themselves, or can't act at all.
    st.restrict = ["none", "foe", "any", "ally", "act"][Number(s.restriction) || 0] || "act";
    if (s.minTurns != null) st.minTurns = s.minTurns;
    if (s.maxTurns != null) st.maxTurns = s.maxTurns;
    if (s.autoRemovalTiming === 0) st.forever = true; // its turns never count down
    // M3·B: the MZ removeAtBattleEnd field joins auto-removal timing 2 on the
    // Atlas "removed after battle" flag.
    if (s.autoRemovalTiming === 2 || s.removeAtBattleEnd) st.removeAtEnd = true;

    // Slip-damage / regen comes from the hrg ex-param trait (code 22, dataId 7)
    // — kept on the dedicated hpTurn field, NOT duplicated as an hpRegen trait.
    const hrg = (s.traits || []).find((t) => t.code === 22 && t.dataId === 7);
    if (hrg) st.hpTurn = Math.round((Number(hrg.value) || 0) * 100);

    // M3·B: removal timing set (walk-off / damage / restriction).
    if (s.removeByWalking && s.stepsToRemove) st.stepsToRemove = s.stepsToRemove;
    if (s.removeByDamage) st.removeByDamage = Math.max(0, Math.min(100, Number(s.chanceByDamage) || 100));
    if (s.removeByRestriction) st.removeByRestriction = true;

    // Its own lines: "%1 falls asleep!" (MZ) or " falls asleep!" after the name (MV).
    const line = (text?: string) => {
      const own = String(text || "").trimEnd();
      return !own.trim() ? "" : own.includes("%1") ? own.split("%1").join("{name}") : "{name}" + own;
    };
    if (line(s.message1 || s.message2)) st.msgAdd = line(s.message1 || s.message2);
    if (s.restriction && line(s.message3)) st.msgHeld = line(s.message3);
    if (line(s.message4)) st.msgEnd = line(s.message4);

    // M3·B: the remaining state traits ride the state itself and join the
    // battler's effective traits while afflicted (Silence/Blind-style).
    const rest = (s.traits || []).filter((t) => !(t.code === 22 && t.dataId === 7));
    if (rest.length) {
      const rows = convertTraits(rest, {
        elementKeyByIndex,
        skillTypeKeyByIndex,
        report,
        area: "States",
        owner: s.name,
      });
      if (rows.length) st.traits = rows;
    }

    out.push(st);
  }
  return out;
}
