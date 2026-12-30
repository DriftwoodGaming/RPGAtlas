/* RPGAtlas — src/engine/scenes/battle-memory.ts
   What a hero chose last time: with "Remember Last Choice" on (Options > Combat) the
   lists of a battle open there again, so OK, OK, OK does the same thing once more.
   Off, every turn starts at the top of each list.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { ctx } from "../state/engine-context.js";

export const remembersChoices = (): boolean => ctx.playerOptions.rememberChoice !== false;

/** What outlives one battle: ids, because the next battle has other objects. A failed
 *  escape or a step back is not something to begin the next battle with. */
export interface CarriedChoice { command?: number; skillId?: number; itemId?: number }
const ATTACK = 0, SKILLS = 1, ITEMS = 2;
const carried = new Map<string | number, CarriedChoice>();

export function carriedChoice(who: string | number): CarriedChoice {
  return { ...carried.get(who) };
}
export function carryChoice(who: string | number, choice: CarriedChoice): void {
  const command = choice.command === SKILLS || choice.command === ITEMS ? choice.command : ATTACK;
  carried.set(who, { ...choice, command });
}
/** The row a list opens on: the remembered one, or the top when it is gone or can't
 *  be chosen now. */
export function openAt(rows: { disabled?: boolean }[], at: number | undefined): number {
  return at != null && at >= 0 && rows[at] && !rows[at].disabled ? at : 0;
}
