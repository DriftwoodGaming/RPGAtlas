/* RPGAtlas — src/shared/chase.ts
   Map events that walk after the player (page.moveType "chase"). One rule for the
   game's map and for the online server's: who is seen, which way to go, and when the
   player has been caught. No DOM, no dice.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

/** How many tiles away a chaser notices somebody when its page doesn't say. */
export const CHASE_RANGE = 5;
/** Ticks a chaser stands still after its event has run, so that somebody who ran
 *  away from a battle gets a head start (2.5 seconds). */
export const CHASE_REST = 150;

const STEP = [[0, 1], [-1, 0], [1, 0], [0, -1]];

export const chases = (page: any): boolean => !!page && page.moveType === "chase";

/** What a chaser does about somebody at `to`: null = has not seen them, or can't get
 *  any closer; otherwise the direction to go, or to look once it has caught them. */
export function chaseStep(
  rt: any, to: { x: number; y: number } | null | undefined, canStep: (x: number, y: number) => boolean,
): { dir: number; caught: boolean } | null {
  if (!to) return null;
  const dx = to.x - rt.x, dy = to.y - rt.y, far = Math.abs(dx) + Math.abs(dy);
  if (far > (Number(rt.page.chaseRange) || CHASE_RANGE)) return null;
  const across = dx > 0 ? 2 : 1, along = dy > 0 ? 0 : 3;
  if (far <= 1) return { dir: dx ? across : far ? along : rt.dir || 0, caught: true };
  const ways = Math.abs(dx) >= Math.abs(dy) ? [across, ...(dy ? [along] : [])] : [along, ...(dx ? [across] : [])];
  for (const dir of ways) if (canStep(rt.x + STEP[dir][0], rt.y + STEP[dir][1])) return { dir, caught: false };
  return null;
}
