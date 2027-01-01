/* RPGAtlas — src/engine/scenes/map-foes.ts
   Enemies on the map at work: they stroll about, notice the hero, come after them (or
   run), warn before they strike, change when they are hurt, call their friends, fall and
   come back. What each of them wants comes from shared/foe-brain.ts, what it is like
   from shared/map-foe.ts, and what a blow does from fight-rules.ts.

   A running event that is an enemy carries all of this in `rt.combat`.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say as phrase } from "../../shared/words.js";
import { Assets, Music, RA } from "../../shared/deps.js";
import type { ActionCombat, FoePhase } from "../../shared/schema.js";
import { BODY, FACING, reaches, type Shape } from "../../shared/fight-shapes.js";
import { inFight, newMind, patrolStep, pickAttack, think, type Mind, type Wish } from "../../shared/foe-brain.js";
import { attacksOf, foeAttack, foeOf, foeSpeed, paceOf, phaseNow, type Foe, type FoeAttack } from "../../shared/map-foe.js";
import { skillSound } from "../../shared/sound-picks.js";
import type { Shot } from "../../shared/weapon-moves.js";
import { findPath } from "../../shared/pathfind.js";
import { rnd, rndf, sysSe } from "../util.js";
import { ctx, fns } from "../state/engine-context.js";
import {
  G, actorEffCarrier, addCurrency, currencyName, currencyRewardTotals, dbFor, gainExp,
} from "../state/game-state.js";
import { giveInv } from "../state/made-gear.js";
import { rarityColor } from "../../shared/rarity.js";
import { playMapEffect } from "../anim-glue.js";
import { rollDrops } from "./battle-logic.js";
import {
  between, clearBetween, fight, hitStop, hop, inShape, say, shake, sound, unit, type GroundMark,
} from "./fight-state.js";
import {
  DIRD, blockingEventAt, canEntityPass, dirTo, makeEvRT, refreshPage, startMove, stepLevel, tilePassable,
} from "./map-runtime.js";

/** Bumping into the hero: a short warning, for an enemy that only hurts by touching. */
const BUMP: FoeAttack = {
  id: "bump", get name() { return phrase("Bump"); }, hint: "", from: 0, to: 1.2, warn: 16, live: 7, rest: 42, power: 0.8, push: 1, shape: { kind: "lane", r: 1.15, w: 0.25 },
};
/** No more than this many get ready at the same time, so that there is a way out. */
const MOST_AT_ONCE = 2;
const FADE = 26;

export interface FoeAct {
  a: FoeAttack;
  t: number;
  live: boolean;
  warn: number;
  ux: number; uy: number;
  order: any;
  shape?: Shape;
  shot?: Shot;
  /** The middle of a place it aims at, away from itself. */
  at?: { rx: number; ry: number };
  met: boolean;
  tiles: number;
  color?: string;
}
export interface MapFoe {
  pageIndex: number;
  enemyId: number;
  cfg: ActionCombat;
  /** The fighter the battle rules know: { d, hp, alive, … }. */
  en: any;
  base: Foe;
  foe: Foe;
  phase: number;
  mind: Mind;
  home: { x: number; y: number };
  body: number;
  boss: boolean;
  hidden: boolean;
  called: boolean;
  dead: boolean;
  deadT: number;
  act: FoeAct | null;
  rest: number;
  stun: number;
  /** Can't be hurt for this long. */
  solid: number;
  flash: number;
  barT: number;
  roused: boolean;
  leg: number;
  pause: number;
  last: string;
  lost: boolean;
}

// ---- becoming an enemy ----
export const enemyOf = (cfg: any): any => RA.byId(ctx.proj.enemies || [], Number(cfg && cfg.enemyId) || 0);
export const goneKey = (rt: any): string => G.mapId + ":" + rt.ev.id + ":*";

/** Read the page an event has turned to: is it an enemy now, and which one? */
export function refreshFoe(rt: any): void {
  const cfg: ActionCombat | null = rt.page && rt.page.combat && rt.page.combat.enabled ? rt.page.combat : null;
  const enemy = cfg && enemyOf(cfg), old: MapFoe | null = rt.combat;
  if (!cfg || !enemy) {
    rt.combat = null;
    return;
  }
  if (old && old.pageIndex === rt.pageIndex && old.enemyId === enemy.id) return;
  const foe = foeOf(enemy, cfg);
  const d = foe.hp ? { ...enemy, stats: { ...enemy.stats, mhp: foe.hp } } : enemy;
  rt.combat = freshFoe(rt, cfg, foe, { d, hp: Math.max(1, Number(d.stats.mhp) || 1), alive: true });
  if (cfg.gone === "ever" && G.selfSw[goneKey(rt)]) rt.erased = true;
}
function freshFoe(rt: any, cfg: ActionCombat, foe: Foe, en: any): MapFoe {
  const shown = rt.charsetIdx >= 0 ? Assets.charFrameCanvas(rt.charsetIdx, 0, 1).shown : null;
  const c: MapFoe = {
    pageIndex: rt.pageIndex, enemyId: Number(en.d.id), cfg, en, base: foe, foe, phase: -1,
    mind: newMind(foe), home: { x: rt.x, y: rt.y },
    body: shown ? Math.max(BODY, Math.min(1, (shown.w / Assets.TILE) * 0.4)) : BODY,
    boss: !!en.d.boss || foe.kind === "boss", hidden: foe.idle === "hide", called: false, dead: false, deadT: 0,
    act: null, rest: 20 + rnd(30), stun: 0, solid: 0, flash: 0, barT: 0, roused: false, leg: 0, pause: rnd(90), last: "", lost: false,
  };
  en.rt = rt;
  return c;
}
export const foes = (): any[] => ctx.evRTs.filter((rt: any) => rt.combat && !rt.erased && !rt.combat.dead && !rt.combat.hidden);

/** An enemy comes running to help. `en` = the rules already made one (it was called, or
 *  another one split in two). */
let helpers = 0;
export function spawnFoe(enemyId: number, by: any, en?: any): any {
  const enemy = en ? en.d : RA.byId(ctx.proj.enemies || [], enemyId);
  if (!enemy || !by) return null;
  const spots: [number, number][] = [];
  for (let r = 1; r <= 3 && !spots.length; r++)
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const nx = by.x + x, ny = by.y + y, p = G.player;
      if (Math.max(Math.abs(x), Math.abs(y)) === r && tilePassable(nx, ny) && !blockingEventAt(nx, ny) && !(p.x === nx && p.y === ny)) spots.push([nx, ny]);
    }
  const [x, y] = spots.length ? spots[rnd(spots.length)] : [by.x, by.y];
  const walks = ((window as any).AtlasArt || { battlers: { WALKS: {} } }).battlers.WALKS;
  // The other half of one that split is set up like the first half.
  const twin = !!by.combat && by.combat.enemyId === enemy.id;
  const charset = twin ? by.page.charset : walks[enemy.sprite] || by.page.charset;
  const page = {
    cond: {}, charset, dir: 0, moveType: "fixed", trigger: "action", priority: "same", through: false, commands: [],
    combat: { enabled: true, enemyId: enemy.id, own: { ...(twin && by.combat.cfg.own), leash: 0, idle: "stand" } },
  };
  const rt = makeEvRT({ id: -++helpers, name: enemy.name, x, y, pages: [page] });
  if (en) {
    rt.combat.en = en;
    en.rt = rt;
  }
  rt.combat.called = rt.combat.roused = true;
  ctx.evRTs.push(rt);
  playMapEffect("smoke", rt, {});
  return rt;
}

// ---- a tick ----
/** How fast it walks at this moment, in tiles a tick. */
export function foePace(rt: any): number {
  const c: MapFoe = rt.combat;
  if (c.act && c.act.a.dash) return 0.15;
  if (!inFight(c.mind)) return Math.min(foeSpeed(c.foe.speed), 0.04) * (c.mind.mood === "home" ? 1.6 : 1);
  return foeSpeed(c.foe.speed);
}
const standing = (rt: any): boolean => !rt.moving && !rt.jumping;

/** One tick of one enemy, unless the player is held by an event or a menu. */
export function foeTick(rt: any): void {
  const c: MapFoe = rt.combat;
  if (c.flash > 0) c.flash--;
  if (c.solid > 0) c.solid--;
  if (c.barT > 0) c.barT--;
  if (c.dead) return fadeAway(rt);
  // Nobody has hit the training dummy for a while: it is as good as new.
  if (c.foe.kind === "dummy" && c.barT === 1 && c.en.alive) c.en.hp = Number(c.en.d.stats.mhp) || 1;
  if (!c.en.alive) return fall(rt);
  if (c.en.escaped) return slipAway(rt);
  if (c.rest > 0) c.rest--;
  const p = G.player, { dx, dy, dist } = between(rt, p);
  const share = (c.en.hp / Math.max(1, Number(c.en.d.stats.mhp) || 1)) * 100;
  if (share < 100) changePhase(rt, share);

  const near = dist < 16 && !G.vehicle && !!G.party[0] && G.party[0].hp > 0;
  const far = near ? dist : 999;
  const clear = near && dist <= c.foe.sight * 1.6 + 1 && clearBetween(rt, p);
  const was = c.mind.mood;
  const { wish, said } = think(c.mind, c.foe, {
    dist: c.en.lost || c.lost ? 999 : far, clear, strayed: Math.max(Math.abs(rt.x - c.home.x), Math.abs(rt.y - c.home.y)), share, roused: c.roused,
  });
  c.roused = false;
  if (c.en.lost) { c.en.lost = false; c.lost = true; }
  if (c.lost && c.mind.mood !== "home") c.lost = false;
  if (said === "noticed") notice(rt, was === "hidden");
  if (said === "lost") c.act = null;

  if (c.stun > 0) {
    c.stun--;
    setNudge(rt, 0, 0);
    return;
  }
  if (rt.jumping) return;
  const held = fight.rules && fight.rules.holdOf(c.en);
  if (held) {
    c.act = null;
    setNudge(rt, 0, 0);
    if (ctx.globalT % 70 === 0) say(rt, held.name, held.color || "#c8d0ff", { size: 12 });
    return;
  }
  if (c.act) return actTick(rt, c.act);
  setNudge(rt, 0, 0);
  if (!standing(rt)) return;
  if (inFight(c.mind) && c.mind.mood !== "alert" || c.foe.fight === "ignore") {
    if (near && !c.rest && startAttack(rt, dx, dy, dist, clear)) return;
  }
  go(rt, wish, dx, dy, dist);
}

/** It has seen the hero (or was hit). */
let lastAlarm = -99;
function notice(rt: any, hid: boolean): void {
  const c: MapFoe = rt.combat;
  c.hidden = false;
  joinFight(rt);
  if (hid) {
    playMapEffect("smoke", rt, {});
    c.rest = 6;
  }
  say(rt, "!", "#ffdf5a", { size: 26, up: 0.75, life: 34 });
  if (ctx.globalT - lastAlarm > 40) {
    lastAlarm = ctx.globalT;
    sound(c.boss ? "roar" : "notify", rt);
  }
  if (c.foe.call > 0)
    for (const other of ctx.evRTs) if (other !== rt && other.combat && !other.erased && !inFight(other.combat.mind) && between(rt, other).dist <= c.foe.call) other.combat.roused = true;
  if (c.foe.music && fight.music == null) {
    fight.music = Music.current || "none";
    Music.play(c.foe.music, 400);
  }
}
/** It counts from now on: states tick, it can be healed by its friends, and so on. */
export function joinFight(rt: any): void {
  fns.fightRules().join(rt.combat.en);
}

// ---- walking ----
function go(rt: any, wish: Wish, dx: number, dy: number, dist: number): void {
  const c: MapFoe = rt.combat, p = G.player;
  if (wish === "near") {
    const closest = c.foe.fight === "distance" ? 4 : 1.05;
    if (dist > closest || (Math.abs(dx) > 0.5 && Math.abs(dy) > 0.5)) {
      if (stepTowards(rt, p.moving ? p.tx : p.x, p.moving ? p.ty : p.y)) return;
    }
    rt.dir = dirTo(0, 0, dx, dy);
  } else if (wish === "apart" || wish === "away") {
    if (!stepAway(rt)) rt.dir = dirTo(0, 0, dx, dy);
  } else if (wish === "home") {
    if (!stepTowards(rt, c.home.x, c.home.y) && ++c.pause > 240) {
      c.home = { x: rt.x, y: rt.y }; // there is no way back: it settles here
      c.pause = 0;
    }
  } else if (wish === "idle") dawdle(rt);
  else if (inFight(c.mind)) rt.dir = dirTo(0, 0, dx, dy);
}
function dawdle(rt: any): void {
  const c: MapFoe = rt.combat, { idle, roam } = c.foe;
  if (idle === "stand" || idle === "hide") {
    if (idle === "hide") c.hidden = true;
    if (rt.x !== c.home.x || rt.y !== c.home.y) { stepTowards(rt, c.home.x, c.home.y); return; }
    rt.dir = rt.page.dir || 0;
    return;
  }
  if (c.pause > 0) { c.pause--; return; }
  if (idle === "wander") {
    c.pause = 40 + rnd(100);
    const d = rnd(4), nx = rt.x + DIRD[d][0], ny = rt.y + DIRD[d][1];
    if (Math.abs(nx - c.home.x) > roam || Math.abs(ny - c.home.y) > roam || !canEntityPass(rt, nx, ny)) rt.dir = d;
    else startMove(rt, d);
    return;
  }
  const to = patrolStep(idle, roam, c.leg), x = c.home.x + to.x, y = c.home.y + to.y;
  if ((rt.x === x && rt.y === y) || !stepTowards(rt, x, y)) {
    c.leg = to.next;
    c.pause = 30 + rnd(20);
  }
}
const STEP_DIR: Record<string, number> = { down: 0, left: 1, right: 2, up: 3 };
function stepTowards(rt: any, x: number, y: number): boolean {
  const open = (nx: number, ny: number, fx: number, fy: number): boolean =>
    tilePassable(nx, ny) && stepLevel(fx, fy, nx, ny) && !blockingEventAt(nx, ny, rt);
  const steps = findPath(open, rt.x, rt.y, x, y, { near: true, maxNodes: 240 });
  if (!steps || !steps.length) return false;
  const dir = STEP_DIR[steps[0]];
  if (dir == null || !canEntityPass(rt, rt.x + DIRD[dir][0], rt.y + DIRD[dir][1])) return false;
  startMove(rt, dir);
  return true;
}
/** The step that leads furthest from the hero, looking two tiles ahead so that it
 *  doesn't run into the first corner. */
function stepAway(rt: any): boolean {
  const p = G.player, away = (x: number, y: number): number => between({ rx: x, ry: y }, p).dist;
  let best = -1, most = away(rt.x, rt.y) + 0.2;
  for (let d = 0; d < 4; d++) {
    const x = rt.x + DIRD[d][0], y = rt.y + DIRD[d][1];
    if (!canEntityPass(rt, x, y)) continue;
    let far = away(x, y);
    for (let e = 0; e < 4; e++) {
      const nx = x + DIRD[e][0], ny = y + DIRD[e][1];
      if ((nx !== rt.x || ny !== rt.y) && tilePassable(nx, ny) && !blockingEventAt(nx, ny, rt)) far = Math.max(far, away(nx, ny) - 0.1);
    }
    if (far > most) { most = far; best = d; }
  }
  if (best < 0) return false;
  startMove(rt, best);
  return true;
}
function setNudge(rt: any, x: number, y: number): void {
  if (x || y) rt.nudge = { x, y };
  else if (rt.nudge) rt.nudge = null;
}

// ---- attacking ----
const busy = (): number => ctx.evRTs.filter((o: any) => o.combat && o.combat.act && !o.combat.act.live && !o.combat.boss).length;

function startAttack(rt: any, dx: number, dy: number, dist: number, clear: boolean): boolean {
  const c: MapFoe = rt.combat;
  // Somebody big reaches further than its attacks say.
  const gap = Math.max(0, dist - (c.body - BODY));
  const list = attacksOf(c.foe).filter((a) => !a.dash || chargeAim(rt, dx, dy, a));
  if (c.foe.touch) list.push(BUMP);
  const a = pickAttack(list, gap, clear, rndf(), c.last);
  if (!a) return false;
  if (!c.boss && busy() >= MOST_AT_ONCE) {
    c.rest = 12;
    return false;
  }
  const [ux, uy] = a.dash ? chargeAim(rt, dx, dy, a)! : unit(dx, dy);
  const act: FoeAct = {
    a, t: 0, live: false, warn: Math.round(a.warn * paceOf(c.foe.pace)), ux, uy, order: { type: "attack" },
    shape: a.shape, shot: a.shot, met: false, tiles: a.dash || 0,
  };
  if (a.id === "skill" && !skillPlan(rt, act, gap)) {
    c.rest = 24;
    return false;
  }
  c.act = act;
  c.last = a.id;
  rt.dir = dirTo(0, 0, ux, uy);
  if (c.foe.fight === "ignore") joinFight(rt);
  if (act.warn > 34) sound("charge", rt, 0.35);
  return true;
}
/** A charge goes in one of eight directions, and only when that meets the hero. */
function chargeAim(rt: any, dx: number, dy: number, a: FoeAttack): readonly [number, number] | null {
  let best = FACING[0], most = -2;
  const [ux, uy] = unit(dx, dy);
  for (const f of FACING) {
    const dot = f[0] * ux + f[1] * uy;
    if (dot > most) { most = dot; best = f; }
  }
  return a.shape && reaches(a.shape, best[0], best[1], dx, dy) ? best : null;
}
/** One of its own skills from Database: what it does decides how it looks here. */
function skillPlan(rt: any, act: FoeAct, dist: number): boolean {
  const c: MapFoe = rt.combat, order = fns.fightRules().foeTurns.choose(c.en);
  const what = order && order.type === "ready" ? order.next : order;
  if (!what || what.type === "wait") return false;
  if (what.say) say(rt, String(what.say).split("{name}").join(c.en.d.name), "#ffffff", { size: 13, up: 0.9, life: 110 });
  act.order = { ...what, say: "" };
  const s = what.skill;
  act.color = s && s.color;
  if (!s && what.type !== "attack") return true; // guards, calls for help, runs away
  if (!s || s.type === "phys") {
    if (dist > 1.7) return false;
    act.shape = foeAttack("strike")!.shape;
  } else if (s.type !== "heal") {
    if (s.scope === "enemies") {
      act.shape = { kind: "circle", r: 1.6, at: 0 };
      act.at = { rx: G.player.rx, ry: G.player.ry };
      act.warn = Math.round(act.warn * 1.25);
    } else act.shot = { look: "orb", speed: 0.1, range: 9, size: 0.34 };
  }
  if (order.type === "ready") act.warn = Math.round(act.warn * 1.6);
  return true;
}
function actTick(rt: any, act: FoeAct): void {
  const p = G.player, { a } = act;
  act.t++;
  if (!act.live) {
    const k = act.t / act.warn;
    // It leans back before it strikes, and trembles when a lot is coming.
    const shiver = act.warn > 34 && k > 0.5 ? Math.sin(act.t * 1.9) * 0.03 : 0;
    setNudge(rt, -act.ux * 0.16 * k + shiver, -act.uy * 0.16 * k);
    if (act.t < act.warn) return;
    act.live = true;
    act.t = 0;
    release(rt, act);
    return;
  }
  if (a.dash) return chargeOn(rt, act);
  if (act.shape && !act.shot && !act.at) setNudge(rt, act.ux * 0.3 * Math.sin((act.t / (a.live + 4)) * Math.PI), act.uy * 0.3 * Math.sin((act.t / (a.live + 4)) * Math.PI));
  if (act.shape && !act.shot && !act.met && inShape(act.at || rt, act.ux, act.uy, act.shape, p)) {
    act.met = true;
    blowOnHero(rt, act.order, a.power, a.push, act.at ? between(act.at, p).dx : act.ux, act.at ? between(act.at, p).dy : act.uy);
  }
  if (act.t >= a.live) finish(rt, a.rest);
}
function finish(rt: any, rest: number): void {
  const c: MapFoe = rt.combat;
  c.act = null;
  c.rest = Math.round(rest * paceOf(c.foe.pace)) + rnd(16);
  setNudge(rt, 0, 0);
}
/** The warning is over. */
function release(rt: any, act: FoeAct): void {
  const c: MapFoe = rt.combat, { a } = act, s = act.order.skill;
  if (act.shot) {
    sound(s ? skillSound(s) : "magic", rt, 0.6);
    for (const turn of a.turns || [0]) {
      const r = (turn * Math.PI) / 180, cos = Math.cos(r), sin = Math.sin(r);
      fight.flying.push({
        shot: act.shot, x: rt.rx, y: rt.ry - 0.15, ux: act.ux * cos - act.uy * sin, uy: act.ux * sin + act.uy * cos,
        left: act.shot.range, color: act.color || c.en.d.color || "#ff9a5a", foe: rt, met: new Set(), age: 0,
        land: () => blowOnHero(rt, act.order, a.power, a.push, act.ux, act.uy, true),
      });
    }
    return;
  }
  if (act.shape) {
    if (a.id === "slam" || act.at) {
      sound(s ? skillSound(s) : "blunt", rt);
      shake(a.id === "slam" ? 4 : 2, 14);
      if (s) playMapEffect(s, { ...rt, rx: act.at ? act.at.rx : rt.rx, ry: act.at ? act.at.ry : rt.ry }, { color: s.color });
      else playMapEffect("quake", rt, { scale: 0.8 });
    } else sound(a.dash ? "wind" : "miss", rt, 0.7);
    return;
  }
  // For its own side, or nothing to do with fighting.
  void fight.rules!.act(c.en, act.order, null, 1);
}
function chargeOn(rt: any, act: FoeAct): void {
  const c: MapFoe = rt.combat, p = G.player, { a } = act;
  setNudge(rt, 0, 0);
  if (!act.met && between(rt, p).dist < 0.85 + c.body - BODY + 0.2) {
    act.met = true;
    blowOnHero(rt, act.order, a.power, a.push, act.ux, act.uy);
    act.tiles = 0;
  }
  if (rt.moving) return;
  const sx = Math.round(act.ux * 1.2), sy = Math.round(act.uy * 1.2), x = rt.x + sx, y = rt.y + sy;
  if (act.tiles > 0) {
    if (canEntityPass(rt, x, y) && (!sx || !sy || (canEntityPass(rt, x, rt.y) && canEntityPass(rt, rt.x, y)))) {
      act.tiles--;
      startMove(rt, DIR8[sx + "," + sy]);
      if (act.tiles % 2) playMapEffect("smoke", rt, { scale: 0.4 });
      return;
    }
    if (p.x === x && p.y === y) return; // the hero is right there: the blow comes next tick
    // Into a wall: dizzy, and a good moment to hit back.
    if (!tilePassable(x, y)) {
      sound("blunt", rt);
      shake(3, 12);
      c.stun = 80;
      say(rt, phrase("DIZZY"), "#ffe27a", { size: 13 });
      playMapEffect("stun", rt, {});
    }
  }
  finish(rt, a.rest);
}
const DIR8: Record<string, number> = Object.fromEntries(Object.entries(DIRD).map(([d, v]: any) => [v.join(","), Number(d)]));

/** Something an enemy did reaches the hero. The hero's side says what comes of it. */
function blowOnHero(rt: any, order: any, power: number, push: number, dx: number, dy: number, thrown = false): void {
  const c: MapFoe = rt.combat;
  if (c) fns.heroStruck(rt, order, (power * c.foe.power) / 100, c.foe.damage, push, dx, dy, thrown);
}

// ---- being hurt ----
/** After a hero's blow: it flinches, is pushed, and knows who did it. */
export function foeStruck(rt: any, out: { dmg: number; critical: boolean }, stun: number, push: number, dx: number, dy: number): void {
  const c: MapFoe = rt.combat;
  c.flash = 9;
  c.barT = 240;
  c.roused = true;
  c.hidden = false;
  if (c.foe.solid) c.solid = c.foe.solid;
  if (!c.en.alive) return;
  // Light blows don't stop an attack that is on its way; heavy ones do.
  if (!c.foe.steady) {
    if (!c.act || stun >= 16) {
      c.act = null;
      c.stun = Math.max(c.stun, stun);
    }
    const far = push > 0 ? push - 1 + c.foe.push : 0;
    if (far > 0 && !c.act) hop(rt, dx, dy, far, 5 + far * 4, 0.1);
  }
  if (out.critical) c.rest = Math.max(c.rest, 20);
}
/** A perfect guard sends it reeling. */
export function reel(rt: any): void {
  const c: MapFoe = rt.combat;
  if (!c || c.dead) return;
  c.act = null;
  c.rest = 40;
  c.stun = c.boss ? 45 : 80;
  setNudge(rt, 0, 0);
  playMapEffect("stun", rt, {});
}
function changePhase(rt: any, share: number): void {
  const c: MapFoe = rt.combat, now = phaseNow(c.base, share);
  if (now.index === c.phase || now.index < 0) return;
  const phase: FoePhase = c.base.phases[now.index];
  c.phase = now.index;
  c.foe = now.foe;
  c.act = null;
  c.rest = 40;
  c.solid = 45;
  c.stun = 45;
  if (phase.say) say(rt, phase.say.split("{name}").join(c.en.d.name), "#ffffff", { size: 14, up: 0.95, life: 130 });
  sound("roar", rt);
  shake(4, 26);
  playMapEffect("rage", rt, { scale: 1.2 });
  for (let i = 0; phase.helper && i < Math.min(4, phase.count || 1); i++) spawnFoe(phase.helper, rt);
}

// ---- falling ----
function fall(rt: any): void {
  const c: MapFoe = rt.combat;
  if (rt.jumping || c.act && c.act.a.dash && rt.moving) return; // it lands first
  c.dead = true;
  c.act = null;
  setNudge(rt, 0, 0);
  sysSe("enemydown");
  hitStop(c.boss ? 12 : 5);
  if (c.boss) shake(6, 40);
  playMapEffect("smoke", rt, { scale: c.boss ? 1.8 : 1 });
  if (c.cfg.rewards && !c.called) pay(rt);
  void fight.rules?.lastActs();
}
function slipAway(rt: any): void {
  const c: MapFoe = rt.combat;
  c.dead = true;
  playMapEffect("smoke", rt, {});
  say(rt, phrase("GOT AWAY"), "#d8e0ff", { size: 13 });
}
/** EXP, gold and finds for an enemy beaten on the map, the same as a won battle pays,
 *  in lines that float up one after the other. */
function pay(rt: any): void {
  const enemy = rt.combat.en.d;
  const has = (key: string) => G.party.some((a: any) => RA.traitsOf(actorEffCarrier(a), "special", key).length > 0);
  const exp = Number(enemy.exp) || 0, gold = (Number(enemy.gold) || 0) * (has("goldDouble") ? 2 : 1);
  const paid: string[] = [], lines: { text: string; color: string; icon?: number }[] = [];
  if (exp) paid.push(phrase("+{exp} EXP", { exp }));
  if (gold) { addCurrency(1, gold); paid.push("+" + gold + " " + currencyName(1)); }
  for (const r of currencyRewardTotals([enemy])) { addCurrency(r.currencyId, r.amount); paid.push("+" + r.amount + " " + currencyName(r.currencyId)); }
  if (paid.length) lines.push({ text: paid.join("  "), color: "#ffe08a" });
  if (exp) for (const a of G.party)
    if (a.hp > 0) gainExp(a, Math.floor(exp * RA.traitRate(actorEffCarrier(a), "special", "expRate", 1)), (m: string) => lines.push({ text: m, color: "#9fe8ff" }));
  for (const loot of rollDrops(enemy.drops, has("dropDouble") ? 2 : 1, rndf)) {
    if (!RA.byId(dbFor(loot.kind), loot.id)) continue;
    const [id] = giveInv(loot.kind as any, loot.id, 1, loot.parts); // maybe a special one
    const rec = RA.byId(dbFor(loot.kind), id);
    lines.push({ text: rec.name, icon: rec.icon, color: rarityColor(ctx.proj, rec) || "#b8f0a0" });
  }
  lines.forEach((l, i) => say(rt, l.text, l.color, { icon: l.icon, wait: 24 + i * 34, life: 80, up: 0.15 }));
}
/** It fades; then its commands run and the page or the event goes. */
const returning: { rt: any; t: number }[] = [];
function fadeAway(rt: any): void {
  const c: MapFoe = rt.combat;
  if (++c.deadT < FADE || ctx.blockingRun) return;
  const last = (): void => {
    const cfg = c.cfg;
    if (fight.rules) {
      const i = fight.rules.enemies.indexOf(c.en);
      if (i >= 0) fight.rules.enemies.splice(i, 1);
    }
    if (rt.ev.id < 0) {
      ctx.evRTs = ctx.evRTs.filter((o: any) => o !== rt);
      return;
    }
    if (!c.en.escaped) {
      if (cfg.defeatSwitch) G.switches[cfg.defeatSwitch] = true;
      if (cfg.defeatSelfSwitch) G.selfSw[G.mapId + ":" + rt.ev.id + ":" + cfg.defeatSelfSwitch] = true;
      else if (cfg.gone === "ever") G.selfSw[goneKey(rt)] = true;
    }
    if (!cfg.defeatSelfSwitch || c.en.escaped) {
      rt.erased = true;
      if (cfg.gone === "back") returning.push({ rt, t: Math.max(1, Number(cfg.back) || 30) * 60 });
    }
    fns.refreshAllPages();
  };
  if (c.cfg.runs && !c.en.escaped && rt.page.commands.length) {
    const map = G.mapId, page = rt.page;
    void fns.runEvent(rt).then(() => { if (G.mapId === map && rt.page === page && !rt.erased) last(); });
    c.deadT = -99999; // once is enough
  } else last();
}
/** Enemies that come back after a while do so at their place, when nobody stands there. */
export function tickReturning(): void {
  for (let i = returning.length - 1; i >= 0; i--) {
    const r = returning[i], c: MapFoe = r.rt.combat;
    if (!c) { returning.splice(i, 1); continue; }
    if (--r.t > 0 || between(G.player, { rx: c.home.x, ry: c.home.y }).dist < 4 || blockingEventAt(c.home.x, c.home.y)) continue;
    returning.splice(i, 1);
    Object.assign(r.rt, { x: c.home.x, y: c.home.y, tx: c.home.x, ty: c.home.y, rx: c.home.x, ry: c.home.y, prx: c.home.x, pry: c.home.y, moving: false, jumping: null, erased: false, combat: null, pageIndex: -2 });
    refreshPage(r.rt);
    if (r.rt.combat && !r.rt.combat.hidden) playMapEffect("smoke", r.rt, {});
  }
}
export function forgetReturning(): void {
  returning.length = 0;
}

// ---- for drawing ----
/** Where enemies are about to strike. */
export function groundMarks(): GroundMark[] {
  const out: GroundMark[] = [];
  for (const rt of ctx.evRTs) {
    const c: MapFoe | null = rt.combat, act = c && !rt.erased && c.act;
    if (!act || act.live || !act.shape || act.a === BUMP) continue;
    const at = act.at || rt;
    out.push({ x: at.rx, y: at.ry, ux: act.ux, uy: act.uy, shape: act.shape, done: act.t / act.warn });
  }
  return out;
}
