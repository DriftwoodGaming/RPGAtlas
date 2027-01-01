/* RPGAtlas — src/engine/scenes/map-hero.ts
   The heroes' side of a fight on the map: the strokes of their weapon, the stronger move
   after holding the button, guarding, dodging, skills and items on the quick slots,
   changing to another hero, and friends who strike along. How a weapon moves comes from
   shared/weapon-moves.ts, what a blow does from fight-rules.ts.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say as phrase } from "../../shared/words.js";
import { RA } from "../../shared/deps.js";
import { FACING, facingOf, reachOf, type Shape } from "../../shared/fight-shapes.js";
import { inFight } from "../../shared/foe-brain.js";
import { effectForSkill } from "../../shared/battle-effects.js";
import { skillSound, weaponSound } from "../../shared/sound-picks.js";
import { strokeTicks, styleOfWeapon, type Shot, type Stroke, type WeaponStyle } from "../../shared/weapon-moves.js";
import { sysSe } from "../util.js";
import { ctx, fns } from "../state/engine-context.js";
import { G, activeGear, dbFor, invCount, learnedSkills, param, skillBlocked, skillMpCost } from "../state/game-state.js";
import { playMapEffect } from "../anim-glue.js";
import { ownSide } from "./battle-logic.js";
import {
  absHas, absSettings, between, clearBetween, fight, hitStop, hop, inShape, say, shake, sound, unit, usesActionCombat, type Flying,
} from "./fight-state.js";
import { foeStruck, foes, joinFight, reel, type MapFoe } from "./map-foes.js";
import { dirTo, refreshPlayerCharset, syncFollowers } from "./map-runtime.js";

/** What the hero is doing with their hands: a stroke, or a skill. */
export interface HeroAct {
  stroke: Stroke;
  style: WeaponStyle;
  index: number;
  charged: boolean;
  t: number;
  ux: number; uy: number;
  met: Set<any>;
  skill?: any;
}
export interface QuickSlot { k: "skill" | "item"; id: number }
type Order = "attack" | "dodge" | "switchHero" | "quick1" | "quick2" | "quick3" | "quick4";

/** After so many times, the display stops naming the key of a move. */
export const KNOWN_AFTER = 4;
const know = (move: string): void => {
  const known = (G.fightKnown ||= {});
  if ((known[move] || 0) < KNOWN_AFTER) known[move] = (known[move] || 0) + 1;
};
const PERFECT = 12;
const ROLL = 15;
export const hero = {
  act: null as HeroAct | null,
  /** The last thing asked for, and how long it still counts. */
  want: null as Order | null,
  wantT: 0,
  /** Which stroke comes next, and how long that is remembered. */
  combo: 0,
  comboT: 0,
  /** Ticks the button is held for the charged move. */
  held: 0,
  /** Ticks since the guard went up; -1 = down. */
  guard: -1,
  /** Ticks left of a dodge, and until the next one. */
  roll: 0,
  rollRest: 0,
  /** Nothing hurts for this long. */
  safe: 0,
  /** Reeling from a blow. */
  stagger: 0,
  /** Kept from acting by a state, so far. */
  bound: 0,
  /** The leader has fallen: ticks since then. */
  fallen: 0,
  /** The chosen quick slot. */
  slot: 0,
  cool: new Map<string, { left: number; total: number }>(),
};
export function forgetHero(): void {
  Object.assign(hero, { act: null, want: null, wantT: 0, combo: 0, comboT: 0, held: 0, guard: -1, roll: 0, rollRest: 0, safe: 0, stagger: 0, bound: 0, fallen: 0 });
  hero.cool.clear();
  if (G.player) G.player.nudge = null;
}

export const weaponOf = (a: any): any => {
  const worn = activeGear(a).find((g) => g.slot.kind === "weapon");
  return worn ? worn.piece : null;
};
export const styleOf = (a: any): WeaponStyle => styleOfWeapon(ctx.proj, weaponOf(a));
/** Can the player take a step right now? */
export const heroBusy = (): boolean => !!hero.act || hero.guard >= 0 || hero.stagger > 0 || hero.bound > 0 || hero.fallen > 0;

// ---- what the player asks for ----
export function press(what: Order): void {
  hero.want = what;
  hero.wantT = 16;
}
const ORDERS: Order[] = ["attack", "dodge", "switchHero", "quick1", "quick2", "quick3", "quick4"];

export function heroTick(control: boolean): void {
  const p = G.player, a = G.party[0];
  for (const c of hero.cool.values()) if (c.left > 0) c.left--;
  if (hero.safe > 0) hero.safe--;
  if (hero.roll > 0) hero.roll--;
  if (hero.rollRest > 0) hero.rollRest--;
  if (hero.stagger > 0) hero.stagger--;
  if (hero.comboT > 0 && --hero.comboT === 0) hero.combo = 0;
  if (hero.wantT > 0 && --hero.wantT === 0) hero.want = null;
  if (!p || !a || !usesActionCombat()) return;
  if (hero.fallen || (a.hp <= 0 && fight.on)) return standUp();
  if (!control || G.vehicle) {
    hero.want = null;
    hero.guard = -1;
    hero.held = 0;
    if (!hero.act) return;
  }
  const I = ctx.Input;
  if (control && !G.vehicle) {
    for (const o of ORDERS) if (I.consume(o)) press(o);
    if (absHas("slots")) {
      // The shoulder buttons choose a slot and use it, for players with a gamepad.
      if (I.consume("pagePrev")) { hero.slot = (hero.slot + 1) % 4; sysSe("cursor"); }
      if (I.consume("pageNext")) press(("quick" + (hero.slot + 1)) as Order);
    }
  }
  if (bound(a)) return;
  if (p.jumping || hero.stagger > 0) return;
  if (hero.act) return actTick(a, hero.act, control);

  // Guarding: hold the button. Turning is allowed, walking isn't.
  const guards = control && !G.vehicle && absHas("guard") && I.pressed("guard") && !p.moving;
  if (guards) {
    if (hero.guard < 0) { hero.guard = 0; know("guard"); sound("equip", p, 0.35, 1.5); }
    else hero.guard++;
    const d = I.dir(!!ctx.proj.system.eightDirectionMovement);
    if (d >= 0) p.dir = d;
    hero.held = 0;
    p.route = null;
  } else hero.guard = -1;

  const want = hero.want;
  if (want && doIt(a, want)) hero.want = null;
  if (hero.act || !control) return;
  // Holding the attack button gathers strength for the charged move.
  const style = styleOf(a);
  if (I.pressed("attack") && !guards && absHas("charge")) {
    hero.held++;
    if (hero.held === 12) sound("charge", p, 0.35);
    if (hero.held === style.charge) {
      sound("notify", p, 0.5, 1.3);
      playMapEffect("sparkle", p, { scale: 0.7 });
    }
  } else {
    const full = hero.held >= style.charge;
    hero.held = 0;
    if (full) know("charge");
    if (full) swing(a, style.charged, style, 0, true);
  }
}
function doIt(a: any, want: Order): boolean {
  const p = G.player;
  if (want === "attack") {
    know("attack");
    const style = styleOf(a), i = hero.combo % style.strokes.length;
    p.route = null;
    swing(a, style.strokes[i], style, i, false);
    return true;
  }
  if (want === "dodge") return dodge();
  if (want === "switchHero") return changeHero();
  return useSlot(a, Number(want.slice(5)) - 1);
}

// ---- where the blow goes ----
/** Turn towards an enemy that is nearly where the hero looks anyway, so that players who
 *  walk in four directions can still hit somebody who stands in between. */
function aimFor(reach: number, cone: number): [number, number] {
  const p = G.player, d = ctx.Input.dir(!!ctx.proj.system.eightDirectionMovement);
  if (d >= 0 && !p.moving) p.dir = d;
  const [fx, fy] = facingOf(p.dir);
  let best: any = null, most = -Infinity;
  for (const rt of foes()) {
    const { dx, dy, dist } = between(p, rt);
    if (dist > reach + 0.4 + rt.combat.body || !clearBetween(p, rt)) continue;
    const [ux, uy] = unit(dx, dy), ahead = ux * fx + uy * fy;
    // Somebody behind only counts when no direction is held.
    if (ahead < cone && (d >= 0 || dist > 3.5)) continue;
    const score = ahead * 2 - dist * 0.5;
    if (score > most) { most = score; best = [ux, uy]; }
  }
  if (!best) return [fx, fy];
  if (!p.moving) p.dir = turnedTo(best[0], best[1]);
  return best;
}
function turnedTo(ux: number, uy: number): number {
  if (!ctx.proj.system.eightDirectionMovement) return dirTo(0, 0, ux, uy);
  let best = 0, most = -2;
  FACING.forEach((f, d) => { const dot = f[0] * ux + f[1] * uy; if (dot > most) { most = dot; best = d; } });
  return best;
}
const reachOfStroke = (s: Stroke): number => (s.shape ? reachOf(s.shape) : s.shots ? s.shots[0].shot.range : 3);

function swing(_a: any, stroke: Stroke, style: WeaponStyle, index: number, charged: boolean, skill?: any): void {
  const [ux, uy] = aimFor(reachOfStroke(stroke), stroke.shots ? 0.8 : 0.25);
  hero.act = { stroke, style, index, charged, t: 0, ux, uy, met: new Set(), skill };
  hero.guard = -1;
  G.player.route = null;
  if (skill) {
    playMapEffect("cast", G.player, { color: skill.color });
    sound("magic", G.player, 0.6);
  }
}
function actTick(a: any, act: HeroAct, control: boolean): void {
  const p = G.player, { stroke } = act;
  act.t++;
  if (act.t === stroke.wind) release(a, act);
  const live = act.t >= stroke.wind && act.t < stroke.wind + stroke.live;
  if (live && stroke.shape) reach(a, act, stroke.shape);
  const k = (act.t - stroke.wind) / (stroke.live + 4);
  const lean = stroke.shape && !act.skill ? (k < 0 ? -0.06 : k < 1 ? 0.17 * Math.sin(k * Math.PI) : 0) : 0;
  p.nudge = lean ? { x: act.ux * lean, y: act.uy * lean } : null;
  // The next stroke of the row may start before the hero has quite calmed down.
  const eager = hero.want === "attack" && !act.charged && !act.skill && act.t >= stroke.wind + stroke.live + stroke.rest * 0.35;
  const away = hero.want === "dodge" && !live;
  if (act.t < strokeTicks(stroke) && !eager && !away) return;
  hero.act = null;
  p.nudge = null;
  if (!act.skill && !act.charged) {
    hero.combo = act.index + 1 >= act.style.strokes.length ? 0 : act.index + 1;
    hero.comboT = 26;
  }
  if (control && hero.want && doIt(a, hero.want)) hero.want = null;
}
/** The moment the stroke begins to count. */
function release(a: any, act: HeroAct): void {
  const p = G.player, { stroke, skill } = act;
  const color = (skill && skill.color) || (act.style.magic ? "#a8b4ff" : "#f4e8c0");
  if (skill && (ownSide(skill) || skill.escapeBattle)) {
    void fns.fightRules().use(a, skill);
    return;
  }
  if (skill) {
    // A ring of light around the hero. The picture of the skill belongs to those it hits:
    // on the hero it looks as if their own lightning struck them.
    if (stroke.shape && stroke.shape.kind === "arc" && stroke.shape.deg >= 360) playMapEffect("aura", p, { scale: 1.4, color: skill.color });
    sound(skillSound(skill), p, 0.8);
    if (skill.commonEventId) void fns.runHudCommonEvent(Number(skill.commonEventId));
  } else if (stroke.shots) sound(act.style.magic ? "magic" : "arrow", p, 0.5, act.charged ? 0.8 : 1.15);
  else sound("miss", p, act.charged ? 0.9 : 0.6, act.charged ? 0.75 : 1 + act.index * 0.12);
  for (const { shot, turn } of stroke.shots || []) {
    const r = (turn * Math.PI) / 180, cos = Math.cos(r), sin = Math.sin(r);
    shoot(a, p, shot, act.ux * cos - act.uy * sin, act.ux * sin + act.uy * cos, color, (rt, f) => land(a, [rt], act, f.ux, f.uy));
  }
  if (stroke.lunge && !p.moving) {
    const near = foes().some((rt: any) => between(p, rt).dist < 1.4);
    if (!near) hop(p, act.ux, act.uy, 1, 7, 0.06);
  }
}
function shoot(a: any, from: any, shot: Shot, ux: number, uy: number, color: string, meets: (rt: any, f: Flying) => void): void {
  const f: Flying = {
    shot, x: from.rx + ux * 0.3, y: from.ry - 0.15 + uy * 0.3, ux, uy, left: shot.range, color, hero: a, met: new Set(), age: 0,
    land: (rt) => meets(rt, f),
  };
  fight.flying.push(f);
}
/** Everybody inside the stroke who hasn't felt it yet. */
function reach(a: any, act: HeroAct, shape: Shape): void {
  const p = G.player, list: any[] = [];
  for (const rt of ctx.evRTs) {
    const c: MapFoe | null = rt.combat;
    if (!c || rt.erased || c.dead || !c.en.alive || c.solid > 0 || act.met.has(rt) || !inShape(p, act.ux, act.uy, shape, rt)) continue;
    if (!clearBetween(p, rt)) continue; // not through a wall
    act.met.add(rt);
    list.push(rt);
  }
  if (list.length) land(a, list, act, act.ux, act.uy);
}
/** A stroke, an arrow or a skill meets these enemies. */
function land(a: any, list: any[], act: HeroAct, ux: number, uy: number): void {
  const { stroke, style, skill } = act, p = G.player;
  const sh = stroke.shape, around = !!sh && (sh.kind === "circle" || (sh.kind === "arc" && sh.deg >= 300));
  let power = stroke.power;
  for (const rt of list) joinFight(rt);
  if (style.sneak && !skill && list.length === 1 && fromBehind(list[0], ux, uy)) {
    power *= style.sneak;
    say(list[0], phrase("FROM BEHIND"), "#d9b8ff", { size: 12, up: 0.6 });
  }
  strike(a, list, { power, magic: style.magic && !skill, skill }, (rt, out) => {
    const { dx, dy } = between(p, rt), [vx, vy] = around ? unit(dx, dy) : [ux, uy];
    foeStruck(rt, out, stroke.stun, stroke.push, vx, vy);
    hitStop(out.critical || !rt.combat.en.alive || act.charged ? 5 : 3);
    if (act.charged || out.critical) shake(2, 8);
  });
}
const fromBehind = (rt: any, ux: number, uy: number): boolean => {
  const [fx, fy] = facingOf(rt.dir);
  return !rt.combat.act && fx * ux + fy * uy > 0.6;
};
function strike(
  a: any, list: any[], how: { power: number; magic?: boolean; skill?: any }, felt: (rt: any, out: { dmg: number; critical: boolean }) => void,
): void {
  const weapon = weaponOf(a), color = (how.skill && how.skill.color) || (how.magic ? "#b8c4ff" : "#fff4d0");
  void fns.fightRules().strike(a, list.map((rt) => rt.combat.en), {
    ...how,
    done(en: any, out: { landed: boolean; dmg: number; critical: boolean }) {
      const rt = en.rt;
      if (!rt || !rt.combat) return;
      if (!out.landed) {
        rt.combat.roused = true;
        return;
      }
      sound(how.skill ? skillSound(how.skill, out.critical) : how.magic && !out.critical ? "magic" : weaponSound(weapon, out.critical, ctx.proj), rt, 0.85);
      fight.sparks.push({ rx: rt.rx, ry: rt.ry, who: rt, t: 0, big: out.critical || how.power >= 1.5, color, turn: (ctx.globalT * 1.7) % 3 });
      if (how.skill) playMapEffect(how.skill.animationId ? effectForSkill(how.skill) : how.skill, rt, { scale: 0.8, color: how.skill.color });
      felt(rt, out);
    },
  });
}

// ---- skills and items on the quick slots ----
const cooled = (key: string): boolean => !(hero.cool.get(key)?.left);
const cool = (key: string, ticks: number): void => void hero.cool.set(key, { left: ticks, total: ticks });
export const coolKey = (a: any, s: QuickSlot): string => (s.k === "item" ? "item" : a.actorId + ":" + s.id);
/** Ticks until a skill can be used again: what the author says, or longer the more it costs. */
export const coolTicks = (skill: any): number =>
  Math.round(60 * (Number(skill.mapCooldown) > 0 ? Number(skill.mapCooldown) : Math.min(8, 1.2 + (Number(skill.mp) || 0) * 0.14)));

const itemHeals = (it: any): boolean => !!it && !it.keyItem && !!(it.hp || it.mp || it.hpPct || it.mpPct || it.revive || it.stateId || it.stateOp || it.formula);
export const usableItem = (it: any): boolean => itemHeals(it) || (!!it && !!it.escapeBattle);
/** The four slots of a hero: chosen in the menu, or filled by themselves. */
export function slotsOf(a: any): (QuickSlot | null)[] {
  const own = G.quickSlots && G.quickSlots[a.actorId];
  if (own) return own;
  const skills = learnedSkills(a).filter((s: any) => !skillBlocked(a, s));
  const worth = (s: any): number => (Number(s.power) || 0) * (s.scope === "enemies" ? 1.3 : 1) - (skillMpCost(a, s) > param(a, "mmp") * 0.4 ? 1000 : 0);
  const strikes = skills.filter((s: any) => !ownSide(s) && !s.escapeBattle).sort((x: any, y: any) => worth(y) - worth(x));
  const cures = skills.filter((s: any) => ownSide(s) && !s.revive && (Number(s.power) || 0) > 0).sort((x: any, y: any) => worth(y) - worth(x));
  const item = Object.keys(G.inv.item || {}).map((id) => RA.byId(ctx.proj.items, Number(id)))
    .filter((it: any) => itemHeals(it) && !it.revive && it.hp && invCount("item", it.id) > 0).sort((x: any, y: any) => (x.price || 0) - (y.price || 0))[0];
  const list: (QuickSlot | null)[] = [...strikes.slice(0, cures.length ? 2 : 3), ...cures.slice(0, 1)].map((s: any) => ({ k: "skill", id: s.id }));
  if (item) list.push({ k: "item", id: item.id });
  while (list.length < 4) list.push(null);
  return list.slice(0, 4);
}
const no = (words: string): boolean => {
  sysSe("buzzer");
  say(G.player, words, "#ffd0c0", { size: 12, up: 0.5 });
  return true;
};
/** Answers true once the press is dealt with, even when nothing could be done. */
function useSlot(a: any, i: number): boolean {
  if (!absHas("slots")) return true;
  hero.slot = i;
  const s = slotsOf(a)[i], p = G.player;
  if (!s) return no(phrase("Empty slot"));
  const key = coolKey(a, s);
  if (!cooled(key)) return no(phrase("Not ready yet"));
  if (s.k === "item") return useQuickItem(a, RA.byId(dbFor("item"), s.id), key);
  const skill = RA.byId(ctx.proj.skills, s.id);
  if (!skill || !learnedSkills(a).includes(skill)) return no(phrase("Forgotten"));
  if (skillBlocked(a, skill)) return no(phrase("Can't use that now"));
  const rules = fns.fightRules();
  if (ownSide(skill) && !skill.commonEventId && !rules.helped(a, skill)) return no(phrase("Nobody needs it"));
  if (!rules.heroTurns.pay(a, skill)) return no(phrase("Not enough MP"));
  cool(key, coolTicks(skill));
  const style = styleOf(a), last = style.strokes[style.strokes.length - 1];
  let stroke: Stroke;
  if (ownSide(skill) || skill.escapeBattle) stroke = { wind: 14, live: 2, rest: 10, power: 1, push: 0, stun: 0 };
  else if (skill.scope === "enemies") stroke = { wind: 18, live: 8, rest: 16, power: 1, push: 1, stun: 24, shape: { kind: "arc", r: 3.4, deg: 360 } };
  else if (skill.type === "phys") stroke = { ...last, wind: 8, live: Math.max(6, last.live), rest: 14, power: 1, push: 1, stun: 24, shape: last.shape && { ...last.shape, r: last.shape.r + 0.25 } };
  else stroke = { wind: 14, live: 2, rest: 14, power: 1, push: 0, stun: 20, shots: [{ shot: { look: "orb", speed: 0.17, range: 8, size: 0.4 }, turn: 0 }] };
  swing(a, stroke, style, 0, false, skill);
  say(p, skill.name, skill.color || "#ffffff", { size: 13, up: 0.55, life: 40 });
  return true;
}
function useQuickItem(a: any, it: any, key: string): boolean {
  if (!it || !invCount("item", it.id)) return no(phrase("None left"));
  const wants = (m: any): boolean => (it.revive ? m.hp <= 0 : m.hp > 0 && (
    ((it.hp || it.hpPct || it.formula) && m.hp < param(m, "mhp")) || ((it.mp || it.mpPct) && m.mp < param(m, "mmp")) ||
    (!!(it.stateId || it.stateOp) && (it.stateOp ? (m.states || []).length > 0 : true)) || !!it.buffs));
  const who = wants(a) ? a : G.party.find(wants);
  if (it.escapeBattle) {
    for (const rt of foes()) rt.combat.lost = true;
  } else if (!who) return no(phrase("Nobody needs it"));
  const out = fns.useItemOn(it, who || a);
  if (!out) return true;
  cool(key, 90);
  const at = entityOf(who || a);
  if (out.hp) say(at, "+" + out.hp, "#8af0a0", { size: 17 });
  if (out.mp) say(at, "+" + out.mp + " " + phrase("MP"), "#8ac8ff", { size: 14, up: 0.5 });
  playMapEffect("potion", at, {});
  return true;
}

// ---- keeping out of trouble ----
function dodge(): boolean {
  if (!absHas("dodge")) return true;
  if (hero.rollRest > 0) return false;
  const p = G.player, d = ctx.Input.dir(!!ctx.proj.system.eightDirectionMovement);
  const [ux, uy] = facingOf(d >= 0 ? d : p.dir);
  know("dodge");
  p.route = null;
  hero.guard = -1;
  hero.held = 0;
  if (d >= 0) p.dir = d;
  if (!hop(p, ux, uy, 2, ROLL, 0.18, true)) p.jumping = { fx: p.rx, fy: p.ry, tx: p.moving ? p.tx : p.x, ty: p.moving ? p.ty : p.y, t: 0, total: 10, arc: 0.22 };
  p.moving = false;
  hero.roll = ROLL + 3;
  hero.rollRest = 42;
  sound("jump", p, 0.45, 1.2);
  return true;
}
const facesBlow = (dx: number, dy: number): boolean => {
  const [fx, fy] = facingOf(G.player.dir), [ux, uy] = unit(dx, dy);
  return fx * ux + fy * uy < -0.2;
};
export const guardsAgainst = (dx: number, dy: number): "" | "guard" | "perfect" =>
  hero.guard < 0 || !facesBlow(dx, dy) ? "" : hero.guard <= PERFECT ? "perfect" : "guard";
export const untouchable = (): boolean => hero.safe > 0 || hero.roll > 0 || hero.fallen > 0;

/** An enemy's blow reaches the hero from direction (dx, dy). */
export function heroStruck(rt: any, order: any, power: number, fixed: number, push: number, dx: number, dy: number, thrown: boolean): void {
  const p = G.player, a = G.party[0], rules = fns.fightRules();
  if (!a || a.hp <= 0) return;
  if (untouchable()) {
    if (hero.roll > 0) say(p, phrase("DODGED"), "#bfe8ff", { size: 12, up: 0.5 });
    return;
  }
  const how = guardsAgainst(dx, dy);
  joinFight(rt);
  if (how === "perfect") {
    hero.safe = 20;
    sound("block", p, 1, 1.25);
    hitStop(6);
    say(p, phrase("PERFECT GUARD"), "#fff2a0", { size: 15, up: 0.6 });
    fight.sparks.push({ rx: p.rx, ry: p.ry, who: p, t: 0, big: true, color: "#fff2a0", turn: 0 });
    if (!thrown) reel(rt);
    return;
  }
  void rules.act(rt.combat.en, order, a, power, fixed, !!how);
  if (how) {
    hero.safe = 16;
    sound("block", p, 0.8);
    hop(p, dx, dy, push > 1 ? 1 : 0, 6, 0);
    return;
  }
  hero.safe = 52;
  hero.stagger = 10;
  hero.act = null;
  hero.held = 0;
  p.nudge = null;
  p.route = null;
  sound("hit", p);
  shake(3, 12);
  hitStop(3);
  if (push > 0) hop(p, dx, dy, push, 5 + push * 4, 0.12);
}
/** A state that keeps the hero from acting does so for a moment only: standing around
 *  for two rounds is part of a battle, but no fun on the map. */
function bound(a: any): boolean {
  const d = fight.rules && fight.rules.holdOf(a);
  if (!d) {
    hero.bound = 0;
    return false;
  }
  hero.act = null;
  hero.guard = -1;
  if (hero.bound++ % 60 === 0) say(G.player, d.name, d.color || "#c8d0ff", { size: 13 });
  if (hero.bound > 100) {
    hero.bound = 0;
    void fight.rules!.states.removeStateFrom(a, d.id);
  }
  return true;
}

// ---- other heroes ----
/** Where a member of the party stands on the map. */
export function entityOf(a: any): any {
  const i = G.party.indexOf(a), f = i > 0 && !G.followersHidden && ctx.proj.system.followers ? (G.followers || [])[i - 1] : null;
  return f || G.player;
}
function lead(turns: number): void {
  for (let i = 0; i < turns; i++) G.party.push(G.party.shift());
  refreshPlayerCharset();
  syncFollowers(false);
  hero.act = null;
  hero.combo = hero.held = 0;
  G.player.nudge = null;
  playMapEffect("sparkle", G.player, {});
}
export function changeHero(): boolean {
  if (!absHas("switch")) return true;
  const i = G.party.findIndex((a: any, k: number) => k > 0 && a.hp > 0);
  if (i < 0 || hero.fallen) return no(phrase("Nobody to change to"));
  know("switchHero");
  lead(i);
  hero.safe = Math.max(hero.safe, 12);
  sysSe("equip");
  say(G.player, G.party[0].name, "#ffffff", { size: 14, up: 0.5 });
  return true;
}
/** The hero has fallen: the next one steps in, or it is over. */
function standUp(): void {
  const p = G.player;
  if (!hero.fallen) {
    hero.act = null;
    hero.guard = -1;
    p.nudge = null;
    p.route = null;
    sysSe("allydown");
    shake(4, 24);
    hitStop(8);
    say(p, phrase("{name} falls!", { name: G.party[0].name }), "#ff9a8a", { size: 16, life: 80 });
  }
  if (++hero.fallen < 55) return;
  const next = G.party.findIndex((a: any) => a.hp > 0);
  if (next < 0) {
    if (hero.fallen === 55) fns.requestGameOver();
    return;
  }
  hero.fallen = 0;
  if (next) lead(next);
  hero.safe = 110;
  say(p, phrase("{name} steps in!", { name: G.party[0].name }), "#ffffff", { size: 14, life: 70 });
}

// ---- friends who help ----
const rested = new WeakMap<any, number>();
/** Friends who walk along strike whoever comes near them, and heal when it gets tight. */
export function friendsTick(): void {
  if (!fight.on || absSettings().helpers !== true || !ctx.proj.system.followers || G.followersHidden || G.vehicle) return;
  (G.followers || []).forEach((f: any, i: number) => {
    const a = G.party[i + 1];
    if (!a || a.hp <= 0) return;
    if (f.lunge) return lunge(a, f);
    const wait = rested.get(a) == null ? 60 + i * 30 : rested.get(a)! - 1;
    rested.set(a, wait);
    if (wait > 0 || (fight.rules && fight.rules.holdOf(a))) return;
    rested.set(a, 20);
    const boss = G.party[0];
    if (boss.hp > 0 && boss.hp < param(boss, "mhp") * 0.5) {
      const s = learnedSkills(a).find((k: any) => k.type === "heal" && !k.revive && k.dmgType !== "mp" && (Number(k.power) || 0) > 0 && k.scope !== "self" && !skillBlocked(a, k));
      if (s && fns.fightRules().heroTurns.pay(a, s)) {
        void fns.fightRules().use(a, s, boss);
        rested.set(a, 420);
        return;
      }
    }
    const style = styleOf(a), stroke = style.strokes[0], far = stroke.shots ? 5.5 : 2.6;
    let near: any = null, least = far;
    for (const rt of foes()) {
      const { dist } = between(f, rt);
      if (dist < least && (inFight(rt.combat.mind) || rt.combat.foe.fight === "ignore") && rt.combat.en.hp > 0 && rt.combat.foe.kind !== "dummy" && clearBetween(f, rt)) { least = dist; near = rt; }
    }
    if (near) f.lunge = { rt: near, t: 0, shots: stroke.shots, magic: style.magic };
  });
}
function lunge(a: any, f: any): void {
  const l = f.lunge, { dx, dy, dist } = between(f, l.rt), [ux, uy] = unit(dx, dy);
  if (!f.moving) f.dir = dirTo(0, 0, dx, dy);
  l.t++;
  if (!l.shots) {
    const far = Math.max(0, dist - 0.85) * Math.sin(Math.min(1, l.t / 26) * Math.PI);
    f.nudge = { x: ux * far, y: uy * far };
  }
  if (l.t === 13 && l.rt.combat && !l.rt.combat.dead && !l.rt.erased) {
    const hit = (rt: any): void => strike(a, [rt], { power: 0.6, magic: l.magic }, (who, out) => foeStruck(who, out, 0, 0, ux, uy));
    joinFight(l.rt);
    if (l.shots) shoot(a, f, l.shots[0].shot, ux, uy, l.magic ? "#a8b4ff" : "#f4e8c0", hit);
    else if (dist < 3) hit(l.rt);
  }
  if (l.t < 26) return;
  f.lunge = f.nudge = null;
  rested.set(a, 100 + (a.actorId * 17) % 50);
}
