/* RPGAtlas — src/shared/foe-brain.ts
   What an enemy on the map has on its mind: it dawdles, notices the hero, fights, runs
   away, and goes home again. One small step a tick, from what it can see and nothing
   else: no map, no dice, no DOM. The map runtime turns the wishes into steps and blows.
   GPL-3.0-or-later (see LICENSE). */

import type { Foe, FoeAttack } from "./map-foe.js";

export type Mood = "idle" | "hidden" | "alert" | "fight" | "flee" | "home";
export interface Mind {
  mood: Mood;
  /** Ticks in this mood, and ticks since the hero was last seen. */
  t: number;
  unseen: number;
}
export interface Senses {
  /** Tiles to the hero, and whether nothing is in between. */
  dist: number;
  clear: boolean;
  /** Tiles from its own place. */
  strayed: number;
  /** Percent of its HP left. */
  share: number;
  /** Somebody hit it, or a friend called, since the last tick. */
  roused: boolean;
}
/** Where it would like to go. */
export type Wish = "rest" | "idle" | "near" | "apart" | "away" | "home";

/** Ticks it stands and stares before it does anything, so that players see it coming. */
export const NOTICE = 24;
/** Ticks it goes on looking for somebody who is out of sight. */
export const FORGET = 200;
const KEEP_NEAR = 3.2, KEEP_FAR = 5.2;

export const newMind = (foe: Foe): Mind => ({ mood: foe.idle === "hide" ? "hidden" : "idle", t: 0, unseen: 0 });
export const inFight = (m: Mind): boolean => m.mood === "alert" || m.mood === "fight" || m.mood === "flee";

/** One tick. Changes `m` and answers with what it wants; `said` tells what just happened. */
export function think(m: Mind, foe: Foe, s: Senses): { wish: Wish; said: "" | "noticed" | "lost" } {
  m.t++;
  const calm: Mood = foe.idle === "hide" ? "hidden" : "idle";
  const sees = s.dist <= foe.sight && (s.clear || !foe.walls);
  // Once it knows about somebody it follows them further than it would notice them.
  const keeps = s.dist <= foe.sight * 1.6 + 1 && (s.clear || !foe.walls);
  const go = (mood: Mood): void => { m.mood = mood; m.t = 0; };
  if (foe.fight === "ignore") return { wish: "idle", said: "" };

  if (m.mood === "idle" || m.mood === "hidden" || m.mood === "home") {
    // On its way home it doesn't turn around for somebody it can only just see.
    if (s.roused || (sees && (m.mood !== "home" || s.dist <= foe.sight / 2) && !tooFar(foe, s))) {
      go("alert");
      m.unseen = 0;
      return { wish: "rest", said: "noticed" };
    }
    if (m.mood === "home") {
      if (s.strayed > 0) return { wish: "home", said: "" };
      go(calm);
    }
    return { wish: m.mood === "hidden" ? "rest" : "idle", said: "" };
  }
  m.unseen = keeps ? 0 : m.unseen + 1;
  if (m.unseen > FORGET || (m.unseen > 30 && s.dist > foe.sight * 2 + 3) || (tooFar(foe, s) && !s.roused)) {
    go("home");
    return { wish: "home", said: "lost" };
  }
  if (m.mood === "alert") {
    if (m.t < NOTICE) return { wish: "rest", said: "" };
    go("fight");
  }
  if (foe.fight === "flee" || (foe.fleeAt > 0 && s.share <= foe.fleeAt)) m.mood = "flee";
  if (m.mood === "flee") {
    if (foe.fight === "stay") return { wish: "rest", said: "" };
    return { wish: s.dist > foe.sight + 2 ? "rest" : "away", said: "" };
  }
  if (foe.fight === "stay") return { wish: "rest", said: "" };
  if (foe.fight === "distance") return { wish: s.dist < KEEP_NEAR ? "apart" : s.dist > KEEP_FAR || !s.clear ? "near" : "rest", said: "" };
  return { wish: "near", said: "" };
}
const tooFar = (foe: Foe, s: Senses): boolean => foe.leash > 0 && foe.fight !== "stay" && s.strayed > foe.leash;

/** The attack to use now, or null to go on walking. `roll` is 0 to 1. A storming charge
 *  needs a free way, and so does anything thrown. */
export function pickAttack(list: FoeAttack[], dist: number, clear: boolean, roll: number, last: string): FoeAttack | null {
  const fits = list.filter((a) => dist >= a.from && dist <= a.to && (clear || (!a.shot && !a.dash && a.id !== "skill")));
  if (!fits.length) return null;
  const fresh = fits.length > 1 ? fits.filter((a) => a.id !== last) : fits;
  return fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
}

/** Where a patrol or a stroll leads next, in tiles from its place. */
export function patrolStep(idle: string, roam: number, leg: number): { x: number; y: number; next: number } {
  const r = Math.max(1, roam);
  const stops: [number, number][] = idle === "sides" ? [[r, 0], [-r, 0]] : idle === "updown" ? [[0, r], [0, -r]] : [[0, 0], [r, 0], [r, r], [0, r]];
  const [x, y] = stops[leg % stops.length];
  return { x, y, next: (leg + 1) % stops.length };
}

/** Is the straight line between two tiles free? `open` says whether one can see over a tile. */
export function lineClear(x0: number, y0: number, x1: number, y1: number, open: (x: number, y: number) => boolean): boolean {
  const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2);
  let lx = Math.round(x0), ly = Math.round(y0);
  for (let i = 1; i < steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps), y = Math.round(y0 + ((y1 - y0) * i) / steps);
    if (x === lx && y === ly) continue;
    lx = x; ly = y;
    if (x === Math.round(x1) && y === Math.round(y1)) return true;
    if (!open(x, y)) return false;
  }
  return true;
}
/** Shortest way from a to b on a map that may loop round. */
export const around = (d: number, size: number, loops: boolean): number => (loops ? d - Math.round(d / size) * size : d);
