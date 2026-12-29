/* RPGAtlas — src/engine/state/window-tone.ts
   Live window-colour override for the Change Window Color command (Project
   Compass M2·C, RM 138). Writes the same four CSS variables play.css reads as
   boot's applyScreenSettings, so a recolour takes effect immediately and a
   reset (tone null) restores the project's System-tab window colour. The
   override lives on the save (G.windowTone) so a loaded game looks right.
   A color or transparency the player chose in Options wins over both, and
   goes on the map's HUD boxes too.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA } from "../../shared/deps.js";
import { ctx } from "./engine-context.js";

const hex2 = (n: any): string =>
  ("0" + Math.max(0, Math.min(255, Math.round(Number(n) || 0))).toString(16)).slice(-2);
export const toHex = (rgb: number[]): string => "#" + rgb.map(hex2).join("");

let live: any = null; // what Change Window Color last asked for

/** The color windows have without the player's own choice. */
export function gameWindowColor(): string {
  return RA.normalizeWindowColor(Array.isArray(live) ? toHex(live.slice(0, 3)) : ctx.proj && ctx.proj.system.windowColor);
}
/** The color windows have now. */
export function windowColor(): string {
  const own = ctx.playerOptions && ctx.playerOptions.windowColor;
  return own ? RA.normalizeWindowColor(own) : gameWindowColor();
}
/** How solid windows are, 0 to 1. */
export function windowOpacity(): number {
  const own = ctx.playerOptions && ctx.playerOptions.windowOpacity;
  const set = own != null ? own : ctx.proj && ctx.proj.system.windowOpacity;
  const n = set == null ? 93 : Number(set);
  return Math.max(0, Math.min(100, Number.isFinite(n) ? n : 93)) / 100;
}

/** Put the window color and transparency on the stage. No-op before it exists
 *  (e.g. Node tests). */
export function applyWindowLook(): void {
  const stage = ctx.stage;
  if (!stage || !stage.style || !RA || typeof RA.windowColorPalette !== "function") return;
  const set = (name: string, value: string | null) =>
    value == null ? stage.style.removeProperty(name) : stage.style.setProperty(name, value);
  const pal = RA.windowColorPalette(windowColor());
  set("--win-top-rgb", pal.top);
  set("--win-bottom-rgb", pal.bottom);
  set("--win-name-top-rgb", pal.nameTop);
  set("--win-name-bottom-rgb", pal.nameBottom);
  const solid = windowOpacity(), mine = ctx.playerOptions || {};
  set("--win-op", String(solid));
  set("--own-panel", mine.windowColor ? pal.hex : null);
  set("--own-op", mine.windowOpacity != null ? solid * 100 + "%" : null);
  if (stage.classList) stage.classList.toggle("see-through", solid < 0.6);
}

/** Apply a live `[r,g,b]` window-colour, or restore the project default when
 *  `tone` is null/absent. */
export function applyWindowTone(tone: any): void {
  live = tone;
  applyWindowLook();
}
