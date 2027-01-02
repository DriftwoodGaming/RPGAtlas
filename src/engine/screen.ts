/* RPGAtlas — src/engine/screen.ts
   The game picture in its window: it grows and shrinks with the window (the
   sums are in shared/screen-fit.ts), fills the whole screen on F11, and says how
   finely the 3D picture is drawn. Works the same in a playtest, a Windows game
   and a web page. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { sizeStage, styleStage } from "../shared/stage-style.js";
import { applyWindowLook } from "./state/window-tone.js";
import { DetailKeeper, fitScreen, pictureDetail } from "../shared/screen-fit.js";
import { ctx, fns } from "./state/engine-context.js";
import { setOpt } from "./state/player-options.js";

/** Sent on window when a "wide" game got wider or narrower. */
export const STAGE_RESIZED = "rpgatlas-stage-resized";

let gameW = 816; // the author's own width; ctx.SCREEN_W may be wider
let scale = 1;
const keeper = new DetailKeeper();

const dpr = (): number => window.devicePixelRatio || 1;

/** Screen pixels per game pixel right now. */
export function screenDetail(): number {
  return scale * dpr();
}

/** Fit the game to the window. Runs on every resize. */
export function fitStage(): void {
  const s = ctx.proj.system;
  const at = fitScreen({
    winW: window.innerWidth, winH: window.innerHeight, dpr: dpr(),
    gameW, gameH: ctx.SCREEN_H,
    fit: s.screenFit, limit: s.screenScale, picture: ctx.playerOptions.pictureSize,
  });
  // Game Over shows the last picture of the map, which nothing would draw again.
  if (at.width !== ctx.SCREEN_W && ctx.scene !== "gameover") {
    ctx.SCREEN_W = ctx.canvas.width = at.width;
    ctx.wideShift = Math.floor((at.width - gameW) / 2);
    ctx.g2d.imageSmoothingEnabled = false;
    sizeStage(ctx.stage, ctx.uiLayer, s, at.width);
    window.dispatchEvent(new Event(STAGE_RESIZED));
  }
  if (at.scale !== scale) keeper.reset();
  scale = at.scale;
  const css = ctx.stage.style;
  css.transformOrigin = "0 0";
  css.left = at.left + ((at.width - ctx.SCREEN_W) * scale) / 2 + "px";
  css.top = at.top + "px";
  css.transform = "scale(" + scale + ")";
  // Smaller than its own size, a picture made of hard pixels would lose some.
  ctx.stage.classList.toggle("stage-small", screenDetail() < 1);
  if (ctx.scene === "title" && fns.drawTitle) fns.drawTitle();
}

/** The System tab's screen settings: size, UI area, fonts, windows. */
export function applyScreenSettings(): void {
  const { width, height } = styleStage(ctx.stage, ctx.uiLayer, ctx.proj.system);
  applyWindowLook(); // the player's own color and transparency
  gameW = ctx.SCREEN_W = ctx.canvas.width = width;
  ctx.SCREEN_H = ctx.canvas.height = height;
  ctx.g2d.imageSmoothingEnabled = false;
}

// ---------------------------- 3D detail ----------------------------
/** Options > 3D Detail: "auto" (follow the screen, less on a slow computer),
 *  "high" (always follow the screen) or "low" (the game's own size). */
export function hdDetail(): number {
  const want = ctx.playerOptions.pictureDetail;
  if (want === "low") return 1;
  return pictureDetail(scale, dpr(), ctx.SCREEN_W, ctx.SCREEN_H, want === "high" ? 1 : keeper.share);
}
/** The loop reports how long each frame took. Only Automatic listens: frames drawn
 *  at High or Low say nothing about the step it would pick. */
export function watchFrame(ms: number): void {
  const want = ctx.playerOptions.pictureDetail;
  if (want === "high" || want === "low") return;
  if (ctx.scene === "map" && ctx.hdActive && screenDetail() > 1 && !document.hidden) keeper.frame(ms);
}

// ---------------------------- full screen ----------------------------
let wanted = false; // asked for: the browser takes a moment to follow

export const canFullscreen = (): boolean => !!document.fullscreenEnabled;
export const isFullscreen = (): boolean => wanted;

async function fill(on: boolean): Promise<boolean> {
  wanted = on;
  try {
    if (on && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      // Esc is a game's own Cancel key. Without this it also leaves full screen;
      // holding Esc still does.
      await (navigator as any).keyboard?.lock?.(["Escape"]).catch(() => {});
    } else if (!on && document.fullscreenElement) await document.exitFullscreen();
    return true;
  } catch {
    wanted = !!document.fullscreenElement;
    return false;
  }
}
/** The player's own choice, so it is kept for the next time they play. */
export function setFullscreen(on: boolean): void {
  if (!canFullscreen()) return;
  setOpt("fullscreen", on);
  void fill(on);
}

/** A game that was played full screen, or that the author starts that way, goes
 *  there on the first press: browsers allow it no sooner. Never in a playtest. */
function resumeFullscreen(): void {
  const own = ctx.playerOptions.fullscreen;
  const want = own == null ? ctx.proj.system.startFullscreen : own;
  if (!want || !(window as any).RPGATLAS_PROJECT || !canFullscreen()) return;
  const events = ["keydown", "pointerup"];
  const stop = () => events.forEach((t) => window.removeEventListener(t, go, true));
  const go = () => {
    // Turned off (or on) by hand before this got its chance.
    if (ctx.playerOptions.fullscreen !== own) return stop();
    void fill(true).then((ok) => { if (ok) stop(); });
  };
  events.forEach((t) => window.addEventListener(t, go, true));
}

const IDLE_MS = 2500;
let idle = 0;
/** In full screen a mouse nobody touches gets out of the picture. */
function wakeMouse(): void {
  document.body.classList.remove("mouse-idle");
  window.clearTimeout(idle);
  if (document.fullscreenElement) idle = window.setTimeout(() => document.body.classList.add("mouse-idle"), IDLE_MS);
}

export function initScreen(): void {
  window.addEventListener("resize", fitStage);
  window.addEventListener("keydown", (e: KeyboardEvent) => {
    if (e.code !== "F11" && !(e.altKey && (e.code === "Enter" || e.code === "NumpadEnter"))) return;
    if (!canFullscreen()) return;
    e.preventDefault();
    e.stopImmediatePropagation(); // Enter is also OK
    if (!e.repeat) setFullscreen(!isFullscreen());
  }, true);
  document.addEventListener("fullscreenchange", () => {
    wanted = !!document.fullscreenElement;
    wakeMouse();
    fitStage();
  });
  window.addEventListener("mousemove", wakeMouse);
  fitStage();
  resumeFullscreen();
}
