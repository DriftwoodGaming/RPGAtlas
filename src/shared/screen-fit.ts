/* RPGAtlas — src/shared/screen-fit.ts
   How big the game picture is in its window. Pure sums, so vitest can check
   every window shape; src/engine/screen.ts puts the answer on the page.
   GPL-3.0-or-later (see LICENSE). */

/** The author's choice (system.screenFit), for windows bigger than the game:
 *  - "fit": as big as the window allows, bars where the shapes differ
 *  - "wide": the same, but a wider window shows more at the sides, not bars
 *  - "whole": only 2x, 3x, 4x..., so every pixel stays a perfect square
 *  - "limit": stop growing at system.screenScale */
export type ScreenFit = "fit" | "wide" | "whole" | "limit";
/** The player's choice (Options > Picture Size). "auto" leaves it to the author. */
export type PictureSize = "auto" | "fit" | "whole" | "original";

/** Past this shape (a 21:9 monitor) a "wide" game gets bars after all. */
export const WIDEST = 2.4;

export interface FitInput {
  winW: number;
  winH: number;
  /** Screen pixels per CSS pixel (Windows display scaling). */
  dpr: number;
  gameW: number;
  gameH: number;
  fit?: unknown;
  limit?: unknown;
  picture?: unknown;
}
export interface FitResult {
  /** The game's width in game pixels: more than gameW only when "wide". */
  width: number;
  /** CSS pixels per game pixel, the same both ways, so nothing is stretched. */
  scale: number;
  left: number;
  top: number;
}

export function fitScreen(o: FitInput): FitResult {
  const dpr = o.dpr > 0 ? o.dpr : 1;
  const most = Math.min(o.winW / o.gameW, o.winH / o.gameH) || 1;
  const wide = o.fit === "wide" && o.picture !== "original";
  const how = o.picture === "fit" || o.picture === "whole" || o.picture === "original" ? o.picture : o.fit;
  let scale = most;
  if (how === "original") scale = Math.min(most, 1);
  else if (how === "limit") scale = Math.min(most, Number(o.limit) || 1.6);
  // Counted in real screen pixels. A window too small for 1x still shows it all.
  else if (how === "whole" && most * dpr >= 1) scale = Math.floor(most * dpr + 1e-6) / dpr;

  let width = o.gameW;
  if (wide) {
    // Rounded up to an even number: a sliver past the window beats a thin bar.
    const room = Math.ceil(o.winW / scale / 2 - 1e-6) * 2;
    width = Math.max(o.gameW, Math.min(room, Math.floor((o.gameH * WIDEST) / 2) * 2, 3840));
  }
  // Start on a whole screen pixel, or the picture is smeared over two.
  const at = (space: number) => Math.round((space / 2) * dpr) / dpr;
  return { width, scale, left: at(o.winW - width * scale), top: at(o.winH - o.gameH * scale) };
}

/** Most pixels the 3D picture is ever drawn with (a 4K screen). */
const MOST_PIXELS = 3840 * 2160;

/** How many pixels the 3D picture gets per game pixel, each way. Never less
 *  than one: that is the picture every game had before windows could grow. */
export function pictureDetail(scale: number, dpr: number, width: number, height: number, share = 1): number {
  const full = Math.min(scale * dpr, Math.sqrt(MOST_PIXELS / (width * height)));
  return Math.max(1, full * share);
}

const SHARES = [1, 0.75, 0.5, 0];
const FRAMES = 90;
/** Slower than about 45 pictures a second. */
const SLOW_MS = 22;

/** Watches how fast frames come and draws the 3D picture with fewer pixels on a
 *  computer that can't keep up. If even the smallest picture is no faster, the
 *  pixels were not the problem, so the full picture comes back for good. */
export class DetailKeeper {
  private step = 0;
  private sum = 0;
  private n = 0;
  private before = 0;
  private settled = false;

  get share(): number {
    return SHARES[this.step];
  }
  /** A new window size: what was too much before may be fine now. */
  reset(): void {
    this.step = this.sum = this.n = this.before = 0;
    this.settled = false;
  }
  /** One frame took `ms`. */
  frame(ms: number): void {
    if (this.settled || !(ms > 0) || ms > 250) return; // a pause or a loading hitch
    this.sum += ms;
    if (++this.n < FRAMES) return;
    const avg = this.sum / this.n;
    this.sum = this.n = 0;
    if (avg <= SLOW_MS) return;
    if (!this.step) this.before = avg;
    if (this.step < SHARES.length - 1) {
      this.step++;
      return;
    }
    if (avg > this.before * 0.9) this.step = 0;
    this.settled = true;
  }
}
