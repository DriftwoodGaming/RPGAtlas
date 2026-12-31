/* RPGAtlas — src/engine/scenes/fight-state.ts
   What is going on in a fight on the map right now, shared by the heroes' side
   (map-hero.ts), the enemies' side (map-foes.ts) and whoever draws it (fight-draw.ts,
   combat-hud.ts): numbers floating up, things flying about, the short stop when a blow
   lands. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, Sfx } from "../../shared/deps.js";
import type { AbsSettings } from "../../shared/schema.js";
import type { Shape } from "../../shared/fight-shapes.js";
import { BODY, reaches } from "../../shared/fight-shapes.js";
import { LINE_RISE, lineLift, type MapLine } from "../../shared/float-lanes.js";
import { around, lineClear } from "../../shared/foe-brain.js";
import type { Shot } from "../../shared/weapon-moves.js";
import { tileId } from "../../shared/tile-flags.js";
import { mapSlant } from "../camera.js";
import { ctx } from "../state/engine-context.js";
import { G } from "../state/game-state.js";
import { motionReduced } from "../state/player-options.js";
import { billboardOf } from "../billboards.js";
import { blockingEventAt, noteFollowerCrumb, stepLevel, tilePassable } from "./map-runtime.js";
import { wrapX, wrapY } from "./tile-behavior.js";
import type { FightRules } from "./fight-rules.js";

export interface FloatText {
  text: string;
  color: string;
  icon?: number;
  size: number;
  rx: number; ry: number; up: number;
  billboard: any;
  /** Is it only a number, and how far does it stand to the side? */
  number: boolean; aside: number;
  /** Ticks until it appears, left, and in all. */
  wait: number; life: number; total: number;
}
export interface Flying {
  shot: Shot;
  x: number; y: number;
  ux: number; uy: number;
  left: number;
  color: string;
  /** The hero it belongs to, or the enemy's running event. */
  hero?: any;
  foe?: any;
  /** What happens when it meets somebody. */
  land(target: any): void;
  met: Set<any>;
  age: number;
  /** Turned back by a perfect guard. */
  back?: boolean;
}
/** A mark on the ground: somebody is about to hit this place. */
export interface GroundMark { x: number; y: number; ux: number; uy: number; shape: Shape; done: number; friendly?: boolean; color?: string }

/** A flash where a blow landed. */
export interface Spark { rx: number; ry: number; who: any; t: number; big: boolean; color: string; turn: number }

export const fight = {
  rules: null as FightRules | null,
  floats: [] as FloatText[],
  flying: [] as Flying[],
  /** Everything stands still for this many ticks, so that a blow is felt. */
  stop: 0,
  /** An enemy knows about the hero, and ticks since the last one did. */
  on: false,
  calm: 0,
  /** Ticks until the next round (states tick, buffs wear off). */
  round: 0,
  /** What played before the boss's music. */
  music: null as string | null,
  sparks: [] as Spark[],
  /** The big one whose health is shown at the top. */
  boss: null as any,
};

export const absSettings = (): AbsSettings => (ctx.proj && ctx.proj.system && ctx.proj.system.abs) || {};
/** Guarding, dodging and so on are there unless the author turned them off. */
export const absHas = (what: "guard" | "dodge" | "charge" | "slots" | "switch"): boolean => absSettings()[what] !== false;

let usedFor: any = null, used = false;
/** Does this game have enemies on its maps at all? Without any, the keys, the display
 *  and the touch buttons for fighting stay away. */
export function usesActionCombat(): boolean {
  if (usedFor !== ctx.proj) {
    usedFor = ctx.proj;
    used = (ctx.proj.maps || []).some((m: any) => (m.events || []).some((ev: any) =>
      (ev.pages || []).some((pg: any) => pg.combat && pg.combat.enabled)));
  }
  return used;
}

// ---- words and numbers over people ----
/** Where a line is on the screen and how long it still shows, for keeping lines apart. */
const lineOf = (f: Omit<FloatText, "color" | "number" | "aside">): MapLine => {
  const { row, up } = mapSlant(f);
  return {
    x: f.rx, y: f.up * up - f.ry * row, wide: (f.text.length * f.size * 0.56 + (f.icon == null ? 6 : 50)) / 48, tall: (f.size * 1.1) / 48,
    from: f.wait + f.life - f.total, life: f.total, rise: LINE_RISE * up,
  };
};
/** A line that floats up from a character: `up` tiles above their tile. */
export function say(who: any, text: string, color: string, more: Partial<FloatText> = {}): void {
  if (fight.floats.length > 40) fight.floats.shift();
  // Lines over the same head push each other up instead of covering each other, and a
  // number beside an older one steps to the side.
  const number = /^[-+]?\d+[!]?$/.test(text), life = more.life || 46;
  const billboard = billboardOf(who);
  let up = more.up == null ? 0.25 : more.up, aside = 0;
  const near = (f: FloatText) => Math.abs(f.rx - who.rx) <= 0.9 && Math.abs(f.ry - who.ry) <= 0.6 && f.wait === (more.wait || 0);
  if (number) {
    for (const f of fight.floats) {
      if (!near(f)) continue;
      const high = f.up + (1 - f.life / f.total) * LINE_RISE;
      if (f.number) aside = f.aside > 0 ? -0.42 : 0.42;
      else if (Math.abs(high - up) < 0.3) up = high + 0.32;
    }
  } else up += lineLift(fight.floats.filter((f) => !f.number || near(f)).map(lineOf), lineOf({ text, size: 15, rx: who.rx, ry: who.ry, billboard, wait: 0, ...more, up, life, total: life })) / mapSlant({ billboard }).up;
  fight.floats.push({ text, color, size: 15, number, aside, rx: who.rx + aside, ry: who.ry, billboard, wait: 0, ...more, up, life, total: life });
}
export function tickFloats(): void {
  const list = fight.floats;
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].wait > 0) { list[i].wait--; continue; }
    if (--list[i].life <= 0) list.splice(i, 1);
  }
}

// ---- feeling a blow ----
export function hitStop(ticks: number): void {
  if (!motionReduced()) fight.stop = Math.max(fight.stop, ticks);
}
export function shake(power: number, ticks: number): void {
  if (ctx.shakeTimer > 0 && ctx.shakePower > power) return;
  ctx.shakePower = power;
  ctx.shakeSpeed = 6;
  ctx.shakeTimer = ctx.shakeDuration = ticks;
}

/** A sound from where it happens: left or right of the hero. */
export function sound(name: string, who?: any, vol = 1, rate = 1): void {
  const pan = who && G.player && who !== G.player ? Math.max(-0.7, Math.min(0.7, between(G.player, who).dx / 9)) : 0;
  Sfx.playAt(name, pan, vol, rate);
}

// ---- where things are ----
/** The way from one character to another in tiles, the short way round on a looping map. */
export function between(a: any, b: any): { dx: number; dy: number; dist: number } {
  const m = ctx.map, loop = m.loop || {};
  const dx = around(b.rx - a.rx, m.width, !!loop.h), dy = around(b.ry - a.ry, m.height, !!loop.v);
  return { dx, dy, dist: Math.hypot(dx, dy) };
}
export function unit(dx: number, dy: number): [number, number] {
  const l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
}
/** How big a target somebody is: a dragon is hit where a slime would be missed. */
export const bodyOf = (who: any): number => (who.combat && who.combat.body) || BODY;
export const inShape = (from: { rx: number; ry: number }, ux: number, uy: number, shape: Shape, who: any): boolean => {
  const { dx, dy } = between(from, who);
  return reaches(shape, ux, uy, dx, dy, bodyOf(who));
};
/** Can one look (and shoot) over this tile? Walls no, water yes. */
export function seeOver(x: number, y: number): boolean {
  x = wrapX(x); y = wrapY(y);
  if (tilePassable(x, y)) return true;
  const m = ctx.map;
  if (!m || x < 0 || y < 0 || x >= m.width || y >= m.height) return false;
  const i = y * m.width + x;
  if (m.layers.decor[i] || m.layers.decor2[i]) return false;
  const t = Assets.tiles[tileId(m.layers.ground[i])];
  return !!t && /water|lava/.test(String(t.key || ""));
}
export function clearBetween(a: any, b: any): boolean {
  const { dx, dy } = between(a, b);
  return lineClear(a.rx, a.ry, a.rx + dx, a.ry + dy, seeOver);
}
/** May somebody be pushed from one tile onto the next? */
export const freeStep = (x: number, y: number, nx: number, ny: number, who: any): boolean => {
  const p = G.player;
  return tilePassable(nx, ny) && stepLevel(x, y, nx, ny) && !blockingEventAt(nx, ny, who) &&
    (who === p || !p || !((p.x === wrapX(nx) && p.y === wrapY(ny)) || (p.moving && p.tx === nx && p.ty === ny)));
};
/** Send a character over up to `tiles` tiles in a hurry: a dodge, or a push. Stops at
 *  the first tile that isn't free; a dodge may pass by somebody but not end on them.
 *  Answers with the number of tiles. */
export function hop(who: any, dx: number, dy: number, tiles: number, ticks: number, arc: number, past = false): number {
  const sx = Math.abs(dx) > 0.38 ? Math.sign(dx) : 0, sy = Math.abs(dy) > 0.38 ? Math.sign(dy) : 0;
  if (!sx && !sy) return 0;
  // In the middle of a step: carry on from the tile that step leads to.
  const x0 = who.moving ? who.tx : who.x, y0 = who.moving ? who.ty : who.y;
  let go = 0;
  for (let n = 1; n <= tiles; n++) {
    const x = x0 + sx * (n - 1), y = y0 + sy * (n - 1), nx = x + sx, ny = y + sy;
    if (!tilePassable(nx, ny) || !stepLevel(x, y, nx, ny)) break;
    if (sx && sy && !(tilePassable(nx, y) && tilePassable(x, ny))) break;
    if (freeStep(x, y, nx, ny, who)) go = n;
    else if (!past) break;
  }
  if (!go) return 0;
  if (who === G.player) for (let n = 0; n < go; n++) noteFollowerCrumb(x0 + sx * n, y0 + sy * n, who.dir);
  who.moving = false;
  who.x = x0; who.y = y0;
  who.jumping = { fx: who.rx, fy: who.ry, tx: x0 + sx * go, ty: y0 + sy * go, t: 0, total: Math.max(5, Math.round((ticks * go) / tiles)), arc };
  return go;
}
