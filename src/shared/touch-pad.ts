/* RPGAtlas — src/shared/touch-pad.ts
   The thinking half of the on-screen buttons (src/engine/touch-controls.ts):
   which directions a thumb on the pad is asking for, and whether the buttons
   should be on screen. No DOM, so it is unit-tested.
   GPL-3.0-or-later (see LICENSE). */

import { say } from "./words.js";

export type PadDirection = "up" | "down" | "left" | "right";
export type TouchSetting = "auto" | "on" | "off";

/** Words on the buttons, also used by "\input[ok]" in messages. */
const PAD_WORDS: Record<string, string> = {
  up: "Up", down: "Down", left: "Left", right: "Right",
  ok: "OK", cancel: "Back", dash: "Run", attack: "Attack",
  guard: "Guard", dodge: "Dodge", switchHero: "Swap",
  pagePrev: "◀", pageNext: "▶",
};
export function touchLabel(action: string): string {
  return PAD_WORDS[action] ? say(PAD_WORDS[action]) : action;
}

/** A thumb this close to the middle (share of the pad's radius) asks for nothing. */
const DEAD_ZONE = 0.22;

/** Directions for a thumb at (dx, dy) from the middle of a pad of this radius.
 *  Two only when `diagonals` is on and the thumb is near a corner. */
export function padDirections(dx: number, dy: number, radius: number, diagonals: boolean): PadDirection[] {
  if (!(radius > 0) || Math.hypot(dx, dy) < radius * DEAD_ZONE) return [];
  const ax = Math.abs(dx), ay = Math.abs(dy);
  const h: PadDirection = dx < 0 ? "left" : "right";
  const v: PadDirection = dy < 0 ? "up" : "down";
  // tan(22.5°): each of the eight directions gets an equal slice of the pad.
  if (diagonals && Math.min(ax, ay) > Math.max(ax, ay) * 0.4142) return [v, h];
  return ax > ay ? [h] : [v];
}

/** Auto shows the buttons on touch-only devices, and elsewhere once the screen
 *  has been touched, until a key is pressed. */
export function touchVisible(setting: unknown, touchOnly: boolean, lastUsedTouch: boolean): boolean {
  if (setting === "on") return true;
  if (setting === "off") return false;
  return touchOnly || lastUsedTouch;
}
