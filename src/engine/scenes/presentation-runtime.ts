/* RPGAtlas — src/engine/scenes/presentation-runtime.ts
   Project Compass M2·A: the on-screen presentation runtime — pictures, screen
   tint, the count-down timer, map scroll, balloon icons, and scrolling text.

   These are the RPG Maker MZ/MV presentation features (event codes 231–235,
   223/221/222, 124, 204, 213, 105) reborn as first-class Atlas engine features.
   All the mutable screen state lives here as module singletons, following the
   codebase's established "advance a mutable scalar in update()" pattern (the
   shake/flash timers on the engine context): tweens store a target + a frame
   countdown, and updatePresentation()/tickTimer() — called once per map tick
   from scenes/map.ts — advance them deterministically. drawPresentation() paints
   everything onto the shared 2D canvas (ctx.g2d) after the map composites, so it
   shows on #gamecanvas in BOTH the HD-2D (WebGL) and Canvas-2D paths, exactly
   like the existing screen flash. The one exception is the screen tint: a 3D map
   lies on its own canvas underneath, so the renderer tints that one itself.

   Pictures, the screen tint, a fade, cinema bars, and the timer are persistent state that rides
   save/load (serializePresentation/restorePresentation). The scroll offset and
   balloons are transient (reset on map load / not saved), matching RM.

   No DOM at module scope and no render/map imports → no cycles. GPL-3.0-or-later. */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets } from "../../shared/deps.js";
import type { Placer } from "../camera.js";
import { assetUrlSync, isAssetKey } from "../../shared/asset-library.js";
import { isPlainTone, toneFills, type Tone } from "../../shared/tone.js";
import { el } from "../util.js";
import { pushUI, removeUI } from "../ui-stack.js";
import { ctx } from "../state/engine-context.js";
import { G } from "../state/game-state.js";
import { defaultWorld } from "../state/default-world.js";

// ---------------------------------------------------------------------------
// Types + module state
// ---------------------------------------------------------------------------
interface Tween<T> { from: T; to: T; left: number; total: number; }

interface Picture {
  id: number;
  name: string;
  img: HTMLImageElement | null;
  origin: number; // 0 upper-left, 1 center
  x: number; y: number;
  sx: number; sy: number; // scale (1 = 100%)
  opacity: number; // 0..255
  blend: number; // 0 normal · 1 add · 2 multiply · 3 screen
  angle: number; // degrees
  angVel: number; // degrees per tick
  tone: Tone;
  move: (Tween<{ x: number; y: number; sx: number; sy: number; opacity: number }> & { origin: number; blend: number }) | null;
  toneTween: Tween<Tone> | null;
  // Lazily-built tinted copy of the image (only while a non-zero tone is set).
  _tc?: HTMLCanvasElement | null;
  _tcSig?: string;
}

interface TimerState { running: boolean; frames: number; common: number; }

const NORMAL_TONE: Tone = [0, 0, 0, 0];

// Project Beacon MP1·B: the persistent presentation state — pictures, the
// screen tint (+ tween), the count-down timer, and the map-scroll offset
// (+ tween) — is world state (MP0·C nature 2: event-driven AND save-
// serialized), so it now LIVES on the world instance and is reached here
// through the compat shim. `pictures` and `scroll` are stable aliases (mutated
// in place, exactly like `G`); tint/tintTween/timer/scrollTween are reassigned
// in place through `defaultWorld.*`. The client still renders them; MP4 keys
// them per player. (Balloons stay parked on entity runtimes; scroll is
// transient and not serialized, matching RM.)
const pictures: Map<number, Picture> = defaultWorld.pictures;
const scroll: { x: number; y: number } = defaultWorld.scroll; // camera offset in tiles

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const num = (v: any): number => (typeof v === "number" ? v : Number(v) || 0);
// Smoothstep, matching the cameraZoom tween's easing.
const ease = (t: number): number => t * t * (3 - 2 * t);

// ---------------------------------------------------------------------------
// Picture image resolution + loading
// ---------------------------------------------------------------------------
/** An "asset:*" key resolves through the shared library / embedded assets; any
 *  other string is used verbatim as an image URL or data-URL. Null when an
 *  asset key has no materialized blob (imported RM picture art that hasn't been
 *  re-added yet) — the picture then simply draws nothing, exactly like RM. */
export function resolvePictureSrc(name: string): string | null {
  if (!name) return null;
  if (/^atlas:/.test(name)) return Assets.sceneUrl ? Assets.sceneUrl(name) : null; // built-in scenery
  if (isAssetKey(name)) return assetUrlSync(name);
  return name;
}

function loadPictureImage(pic: Picture): void {
  const src = resolvePictureSrc(pic.name);
  if (!src || typeof Image === "undefined") { pic.img = null; return; }
  const img = new Image();
  img.onload = () => { if (pictures.get(pic.id) === pic) pic.img = img; };
  img.onerror = () => { /* missing art → draws nothing, never a crash */ };
  img.src = src;
}

// ---------------------------------------------------------------------------
// Picture operations (231–235)
// ---------------------------------------------------------------------------
export function showPicture(c: any): void {
  const id = num(c.id) || 1;
  const pic: Picture = {
    id,
    name: String(c.name || ""),
    img: null,
    origin: num(c.origin),
    x: num(c.x), y: num(c.y),
    sx: (c.scaleX == null ? 100 : num(c.scaleX)) / 100,
    sy: (c.scaleY == null ? 100 : num(c.scaleY)) / 100,
    opacity: c.opacity == null ? 255 : clamp(num(c.opacity), 0, 255),
    blend: num(c.blend),
    angle: 0,
    angVel: 0,
    tone: [...NORMAL_TONE] as Tone,
    move: null,
    toneTween: null,
  };
  pictures.set(id, pic);
  loadPictureImage(pic);
}

export function movePicture(c: any): void {
  const pic = pictures.get(num(c.id));
  if (!pic) return;
  const to = {
    x: num(c.x), y: num(c.y),
    sx: (c.scaleX == null ? pic.sx * 100 : num(c.scaleX)) / 100,
    sy: (c.scaleY == null ? pic.sy * 100 : num(c.scaleY)) / 100,
    opacity: c.opacity == null ? pic.opacity : clamp(num(c.opacity), 0, 255),
  };
  const frames = Math.max(0, Math.floor(num(c.frames)));
  const origin = c.origin == null ? pic.origin : num(c.origin);
  const blend = c.blend == null ? pic.blend : num(c.blend);
  if (!frames) {
    pic.x = to.x; pic.y = to.y; pic.sx = to.sx; pic.sy = to.sy; pic.opacity = to.opacity;
    pic.origin = origin; pic.blend = blend; pic.move = null;
    return;
  }
  pic.origin = origin; pic.blend = blend; // origin/blend snap immediately (as in RM)
  pic.move = { from: { x: pic.x, y: pic.y, sx: pic.sx, sy: pic.sy, opacity: pic.opacity }, to, left: frames, total: frames, origin, blend };
}

export function rotatePicture(c: any): void {
  const pic = pictures.get(num(c.id));
  if (pic) pic.angVel = num(c.speed);
}

export function tintPicture(c: any): void {
  const pic = pictures.get(num(c.id));
  if (!pic) return;
  const target = normTone(c.tone);
  const frames = Math.max(0, Math.floor(num(c.frames)));
  if (!frames) { pic.tone = target; pic.toneTween = null; return; }
  pic.toneTween = { from: [...pic.tone] as Tone, to: target, left: frames, total: frames };
}

export function erasePicture(c: any): void {
  pictures.delete(num(c.id));
}

/** True while a picture is still tweening a move or a tint (drives `wait`). */
export function pictureBusy(id: number): boolean {
  const pic = pictures.get(num(id));
  return !!pic && (!!pic.move || !!pic.toneTween);
}

// ---------------------------------------------------------------------------
// Screen tint (223 / 221 / 222)
// ---------------------------------------------------------------------------
function normTone(t: any): Tone {
  const a = Array.isArray(t) ? t : [0, 0, 0, 0];
  return [
    clamp(num(a[0]), -255, 255),
    clamp(num(a[1]), -255, 255),
    clamp(num(a[2]), -255, 255),
    clamp(num(a[3]), 0, 255),
  ];
}

export function tintScreen(c: any): void {
  const target = normTone(c.tone);
  const frames = Math.max(0, Math.floor(num(c.frames)));
  if (!frames) { defaultWorld.tint = target; defaultWorld.tintTween = null; return; }
  defaultWorld.tintTween = { from: [...defaultWorld.tint] as Tone, to: target, left: frames, total: frames };
}

/** The tone on the screen right now, or null when there is none. */
export function screenTone(): Tone | null {
  return isPlainTone(defaultWorld.tint) ? null : defaultWorld.tint;
}

/** True while the screen tint is still tweening (drives `wait`). */
export function tintBusy(): boolean { return !!defaultWorld.tintTween; }

// ---------------------------------------------------------------------------
// Count-down timer (124)
// ---------------------------------------------------------------------------
export function startTimer(seconds: number, common?: number): void {
  defaultWorld.timer = { running: true, frames: Math.max(0, Math.round(seconds * 60)), common: num(common) };
}
export function stopTimer(): void { defaultWorld.timer.running = false; }

/** Advance the timer one tick. Returns the expiry common-event id when the
 *  timer JUST reached 0 this tick (so scenes/map.ts can fire it), else 0. */
export function tickTimer(): number {
  const timer: TimerState = defaultWorld.timer;
  if (!timer.running || timer.frames <= 0) return 0;
  timer.frames--;
  if (timer.frames <= 0) {
    timer.running = false;
    return timer.common || 0;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Map scroll (204)
// ---------------------------------------------------------------------------
const SCROLL_DELTA: Record<string, [number, number]> = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};
export function scrollMap(c: any): void {
  const [dx, dy] = SCROLL_DELTA[String(c.dir)] || [0, 0];
  const distance = Math.max(0, num(c.distance));
  const speed = clamp(num(c.speed) || 4, 1, 6);
  // RM: distance-per-frame = 2^speed / 256 tiles → total frames for `distance`.
  const frames = Math.max(1, Math.round((distance * 256) / Math.pow(2, speed)));
  const to = { x: scroll.x + dx * distance, y: scroll.y + dy * distance };
  defaultWorld.scrollTween = { from: { x: scroll.x, y: scroll.y }, to, left: frames, total: frames };
}
export function scrollBusy(): boolean { return !!defaultWorld.scrollTween; }
/** Camera offset in pixels (added to the follow-camera before edge-clamping). */
export function scrollOffsetPx(): { x: number; y: number } {
  const TILE = Assets.TILE;
  return { x: scroll.x * TILE, y: scroll.y * TILE };
}
/** Put the camera back on the player at once (called on map transfer). */
export function resetScroll(): void { scroll.x = scroll.y = 0; defaultWorld.scrollTween = null; defaultWorld.look = null; }

// ---------------------------------------------------------------------------
// Move Camera To: the camera looks at a spot, or goes along with an event
// ---------------------------------------------------------------------------
/** null = the player · {ev} = that event, wherever it walks · {x, y} = a tile. */
type Spot = { x: number; y: number } | { ev: number } | null;
interface Look { at: Spot; was: Spot; left: number; total: number; }

/** Where a spot is right now, for a player standing at (px, py). An event is
 *  found between two steps, as it is drawn (render-glue.ts). */
function spotAt(spot: Spot, px: number, py: number): { x: number; y: number } {
  if (!spot) return { x: px, y: py };
  if (!("ev" in spot)) return spot;
  const rt = (ctx.evRTs || []).find((e: any) => e && e.ev && e.ev.id === spot.ev);
  if (!rt) return { x: px, y: py };
  const part = clamp((Number(ctx.loopAcc) || 0) / (1000 / 60), 0, 1);
  const between = (was: any, now: number) => (was == null ? now : was + (now - was) * part);
  return { x: between(rt.prx, rt.rx), y: between(rt.pry, rt.ry) };
}
const lookPart = (l: Look): number => (l.total > 0 ? ease((l.total - l.left) / l.total) : 1);

/** What the camera looks at: from `a` to `b`, `t` of the way. Null = the player. */
export function cameraLook(px: number, py: number): { a: { x: number; y: number }; b: { x: number; y: number }; t: number } | null {
  const look = defaultWorld.look as Look | null;
  return look ? { a: spotAt(look.was, px, py), b: spotAt(look.at, px, py), t: lookPart(look) } : null;
}

/** The spot in focus of a 3D map's camera: the player, unless it was sent away. */
export function cameraFocus(px: number, py: number): { rx: number; ry: number } {
  const look = cameraLook(px, py);
  return look ? { rx: look.a.x + (look.b.x - look.a.x) * look.t, ry: look.a.y + (look.b.y - look.a.y) * look.t } : { rx: px, ry: py };
}

/** Send the camera to a spot. A Scroll Map from before is taken back on the way. */
export function moveCamera(at: Spot, ticks: number): void {
  const p = G.player || { rx: 0, ry: 0 };
  const before = defaultWorld.look as Look | null;
  const total = Math.max(0, Math.floor(num(ticks)));
  let was: Spot = before ? before.at : null;
  if (before && before.left > 0) {
    // Called back half way: go on from here.
    const a = spotAt(before.was, p.rx, p.ry), b = spotAt(before.at, p.rx, p.ry), t = lookPart(before);
    was = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }
  defaultWorld.look = total ? { at, was, left: total, total } : at ? { at, was: at, left: 0, total: 0 } : null;
  if (!scroll.x && !scroll.y) defaultWorld.scrollTween = null;
  else if (total) defaultWorld.scrollTween = { from: { x: scroll.x, y: scroll.y }, to: { x: 0, y: 0 }, left: total, total };
  else { scroll.x = scroll.y = 0; defaultWorld.scrollTween = null; }
}
export function cameraBusy(): boolean { return !!defaultWorld.look && defaultWorld.look.left > 0; }

// ---------------------------------------------------------------------------
// Fade-Out / Fade-In Screen (221 / 222) and Cinema Bars. Both are drawn as
// plain elements over the picture (../screen-cover.ts).
// ---------------------------------------------------------------------------
export function fadeScreen(level: number, frames: number, color?: string): void {
  const fade = defaultWorld.fade;
  if (color) fade.color = /^#[0-9a-f]{6}$/i.test(color) ? color : "#000000";
  const total = Math.max(0, Math.floor(num(frames)));
  if (total) defaultWorld.fadeTween = { from: { v: fade.level }, to: { v: level }, left: total, total };
  else { fade.level = level; defaultWorld.fadeTween = null; }
}
export function fadeBusy(): boolean { return !!defaultWorld.fadeTween; }
/** Is the screen all covered by a Fade-Out? */
export const fadedOut = (): boolean => defaultWorld.fade.level >= 1;
export function moveBars(show: boolean, frames: number): void {
  const total = Math.max(0, Math.floor(num(frames))), to = show ? 1 : 0;
  if (total) defaultWorld.barsTween = { from: { v: defaultWorld.bars }, to: { v: to }, left: total, total };
  else { defaultWorld.bars = to; defaultWorld.barsTween = null; }
}
export function barsBusy(): boolean { return !!defaultWorld.barsTween; }
/** The screen is clear again at once: a battle starts, or the title screen. */
export function clearFade(): void { defaultWorld.fade = { level: 0, color: "#000000" }; defaultWorld.fadeTween = null; }
export function clearCover(): void { clearFade(); defaultWorld.bars = 0; defaultWorld.barsTween = null; }

// ---------------------------------------------------------------------------
// Balloon icons (213) — transient state parked on the target entity runtime
// ---------------------------------------------------------------------------
const BALLOON_FRAMES = 64; // total on-screen ticks (~1.1s)
const BALLOON_GLYPH: Record<number, string> = {
  1: "!", 2: "?", 3: "♪", 4: "♥", 5: "✹", 6: "✧",
  7: "≈", 8: "…", 9: "☼", 10: "z",
};
/** entity is G.player or an event runtime (has rx/ry). */
export function showBalloon(entity: any, balloonId: number): void {
  if (!entity) return;
  entity.balloon = { id: clamp(num(balloonId) || 1, 1, 15), start: ctx.globalT, dur: BALLOON_FRAMES };
}

// ---------------------------------------------------------------------------
// Scrolling text (105) — a self-animating UI overlay
// ---------------------------------------------------------------------------
/** Full-screen scrolling text. Resolves when the text has scrolled off the top
 *  or the player skips with OK/Cancel. Uses the passed frameWait (services.
 *  frameWait) as its tick source so the module stays render/loop-cycle-free. */
export async function showScrollText(
  text: string,
  speed: number,
  noFast: boolean,
  frameWait: () => Promise<void>,
): Promise<void> {
  if (typeof document === "undefined" || !ctx.uiLayer) return;
  const win = el("div", "scrolltextwin");
  const inner = el("div", "scrolltext-inner");
  inner.textContent = String(text || "");
  win.appendChild(inner);
  const state = { fast: false, done: false };
  const ui = {
    el: win,
    onKey(k: string) {
      if (k === "ok") state.fast = true;
      else if (k === "cancel") state.done = true;
    },
    // Torn down from outside (quit to title, load a save): stop scrolling.
    onClose() { state.done = true; },
  };
  ctx.uiLayer.appendChild(win);
  pushUI(ui);
  try {
    // Content starts just below the screen and scrolls up until fully gone.
    const h = ctx.SCREEN_H || 624;
    const contentH = inner.offsetHeight || 0;
    let y = h;
    const end = -contentH - 8;
    const base = clamp(num(speed) || 2, 1, 8);
    while (y > end && !state.done) {
      const perTick = base * (state.fast && !noFast ? 3 : 1);
      if (!noFast) state.fast = false; // re-armed each tick while OK is held
      y -= perTick;
      inner.style.transform = "translateY(" + Math.round(y) + "px)";
      await frameWait();
    }
  } finally {
    removeUI(ui);
  }
}

// ---------------------------------------------------------------------------
// Per-tick advance (called from scenes/map.ts update)
// ---------------------------------------------------------------------------
function stepTween<T extends Record<string, number>>(tw: Tween<T>, apply: (v: T) => void): boolean {
  tw.left--;
  const t = ease((tw.total - tw.left) / tw.total);
  const cur: any = {};
  for (const k of Object.keys(tw.from)) cur[k] = (tw.from as any)[k] + ((tw.to as any)[k] - (tw.from as any)[k]) * t;
  apply(cur as T);
  return tw.left <= 0;
}

export function updatePresentation(): void {
  // pictures: move + tone tweens, continuous rotation
  for (const pic of pictures.values()) {
    if (pic.angVel) pic.angle = (pic.angle + pic.angVel) % 360;
    if (pic.move) {
      const done = stepTween(pic.move, (v) => { pic.x = v.x; pic.y = v.y; pic.sx = v.sx; pic.sy = v.sy; pic.opacity = v.opacity; });
      if (done) { pic.origin = pic.move.origin; pic.blend = pic.move.blend; pic.move = null; }
    }
    if (pic.toneTween) {
      const tw = pic.toneTween;
      tw.left--;
      const t = ease((tw.total - tw.left) / tw.total);
      pic.tone = tw.from.map((f, i) => Math.round(f + (tw.to[i] - f) * t)) as Tone;
      if (tw.left <= 0) { pic.tone = tw.to; pic.toneTween = null; }
    }
  }
  // screen tint tween
  if (defaultWorld.tintTween) {
    const tw = defaultWorld.tintTween as Tween<Tone>;
    tw.left--;
    const t = ease((tw.total - tw.left) / tw.total);
    defaultWorld.tint = tw.from.map((f, i) => Math.round(f + (tw.to[i] - f) * t)) as Tone;
    if (tw.left <= 0) { defaultWorld.tint = tw.to; defaultWorld.tintTween = null; }
  }
  // map scroll tween
  if (defaultWorld.scrollTween) {
    const tw = defaultWorld.scrollTween as Tween<{ x: number; y: number }>;
    const done = stepTween(tw, (v) => { scroll.x = v.x; scroll.y = v.y; });
    if (done) { scroll.x = tw.to.x; scroll.y = tw.to.y; defaultWorld.scrollTween = null; }
  }
  const look = defaultWorld.look as Look | null;
  if (look && look.left > 0 && --look.left <= 0) {
    if (look.at) look.was = look.at;
    else defaultWorld.look = null; // back with the player
  }
  if (defaultWorld.fadeTween && stepTween(defaultWorld.fadeTween as Tween<{ v: number }>, (x) => { defaultWorld.fade.level = x.v; })) defaultWorld.fadeTween = null;
  if (defaultWorld.barsTween && stepTween(defaultWorld.barsTween as Tween<{ v: number }>, (x) => { defaultWorld.bars = x.v; })) defaultWorld.barsTween = null;
}

// ---------------------------------------------------------------------------
// Rendering (called from render-glue after the map composites)
// ---------------------------------------------------------------------------
const BLEND_OP = ["source-over", "lighter", "multiply", "screen"];

/** Tone overlay approximating RM's screen tone (shared/tone.ts). It fills the
 *  whole canvas, so what is under it has to be on this canvas too. */
function paintTone(g: any, tone: Tone, w: number, h: number): void {
  g.save();
  for (const fill of toneFills(tone)) {
    g.globalCompositeOperation = fill.how;
    g.globalAlpha = fill.alpha;
    g.fillStyle = "rgb(" + fill.color.join(",") + ")";
    g.fillRect(0, 0, w, h);
  }
  g.restore();
}

let solid: HTMLCanvasElement | null = null;

/** The same tone on a canvas that is see-through over a 3D map: only what is
 *  painted there changes color, and it stays exactly as see-through as it was. */
function paintToneOnOverlay(g: any, tone: Tone, w: number, h: number): void {
  if (!solid) solid = document.createElement("canvas");
  if (solid.width !== w || solid.height !== h) { solid.width = w; solid.height = h; }
  const s = solid.getContext("2d");
  if (!s) return;
  s.clearRect(0, 0, w, h);
  s.drawImage(g.canvas, 0, 0);
  // Laid over itself, a see-through color gets solid and stays the same color.
  // Five rounds are 32 layers: what is still see-through then was hardly there.
  for (let i = 0; i < 5; i++) s.drawImage(solid, 0, 0);
  paintTone(s, tone, w, h);
  g.save();
  g.globalCompositeOperation = "source-atop"; // the new colors, the old see-through
  g.drawImage(solid, 0, 0);
  g.restore();
}

/** Build (and cache) a tinted copy of a picture image using the tone passes,
 *  masked back to the image's own alpha so transparent regions stay clear. */
function tintedPictureCanvas(pic: Picture): HTMLCanvasElement | null {
  const img = pic.img;
  if (!img || typeof document === "undefined") return null;
  const sig = pic.tone.join(",") + "@" + (img.naturalWidth || 0) + "x" + (img.naturalHeight || 0);
  if (pic._tc && pic._tcSig === sig) return pic._tc;
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const g = cv.getContext("2d");
  if (!g) return null;
  g.drawImage(img, 0, 0);
  paintTone(g, pic.tone, w, h);
  g.globalCompositeOperation = "destination-in"; // clip the tone back to the image silhouette
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = "source-over";
  pic._tc = cv; pic._tcSig = sig;
  return cv;
}

function drawPictures(g: any): void {
  const ids = [...pictures.keys()].sort((a, b) => a - b);
  for (const id of ids) {
    const pic = pictures.get(id)!;
    if (!pic.img || pic.opacity <= 0) continue;
    const iw = pic.img.naturalWidth || pic.img.width;
    const ih = pic.img.naturalHeight || pic.img.height;
    const toneActive = !isPlainTone(pic.tone);
    const src = toneActive ? tintedPictureCanvas(pic) || pic.img : pic.img;
    if (!toneActive && pic._tc) { pic._tc = null; pic._tcSig = undefined; }
    g.save();
    g.globalAlpha = clamp(pic.opacity / 255, 0, 1);
    g.globalCompositeOperation = BLEND_OP[pic.blend] || "source-over";
    g.translate(pic.x + (ctx.wideShift || 0), pic.y);
    if (pic.angle) g.rotate((pic.angle * Math.PI) / 180);
    g.scale(pic.sx, pic.sy);
    if (pic.origin === 1) g.drawImage(src, -iw / 2, -ih / 2);
    else g.drawImage(src, 0, 0);
    g.restore();
  }
}

function drawBalloon(g: any, entity: any, place: Placer, TILE: number): void {
  const bl = entity && entity.balloon;
  if (!bl) return;
  const age = ctx.globalT - bl.start;
  if (age < 0 || age >= bl.dur) { entity.balloon = null; return; }
  const glyph = BALLOON_GLYPH[bl.id] || "!";
  // A little pop-in / bob, from the sprite's head.
  const pop = Math.min(1, age / 6);
  const bob = Math.sin(age * 0.25) * 2;
  // Only the position follows the camera; the bubble stays readable at any zoom.
  const head = place((entity.rx + 0.5) * TILE, entity.ry * TILE - Assets.charRise(entity.charsetIdx), entity);
  const cx = Math.round(head.x);
  const cy = Math.round(head.y - 10 - bob - (1 - pop) * 6);
  const rw = 22, rh = 20;
  g.save();
  g.globalAlpha = pop;
  g.fillStyle = "#ffffff";
  g.strokeStyle = "#333333";
  g.lineWidth = 1.5;
  g.beginPath();
  const x = cx - rw / 2, y = cy - rh;
  g.moveTo(x + 5, y);
  g.arcTo(x + rw, y, x + rw, y + rh, 6);
  g.arcTo(x + rw, y + rh, x, y + rh, 6);
  g.lineTo(cx + 3, y + rh); g.lineTo(cx, y + rh + 5); g.lineTo(cx - 3, y + rh); // tail
  g.arcTo(x, y + rh, x, y, 6);
  g.arcTo(x, y, x + rw, y, 6);
  g.closePath();
  g.fill(); g.stroke();
  g.fillStyle = "#222222";
  g.font = "bold 14px 'Segoe UI', system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(glyph, cx, y + rh / 2);
  g.restore();
}

function drawTimer(g: any, w: number): void {
  const timer: TimerState = defaultWorld.timer;
  if (!timer.running && timer.frames <= 0) return;
  const sec = Math.ceil(timer.frames / 60);
  const mm = Math.floor(sec / 60);
  const ss = sec % 60;
  const label = mm + ":" + (ss < 10 ? "0" + ss : ss);
  g.save();
  g.font = "bold 22px 'Segoe UI', system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const bw = 84, bh = 30, bx = w / 2 - bw / 2, by = 8;
  g.globalAlpha = 0.8;
  g.fillStyle = "#101018";
  g.fillRect(bx, by, bw, bh);
  g.globalAlpha = 1;
  g.strokeStyle = "#ffd86a";
  g.lineWidth = 1.5;
  g.strokeRect(bx, by, bw, bh);
  g.fillStyle = "#ffe8a8";
  g.fillText(label, w / 2, by + bh / 2 + 1);
  g.restore();
}

/** Paint the whole presentation layer onto ctx.g2d (map scene only). Order:
 *  pictures → screen tint → balloons → timer HUD. Called after the map
 *  composites and before the screen flash in render-glue. `over3d`: the map is
 *  on the WebGL canvas below, where the renderer has tinted it already. */
export function drawPresentation(g: any, place: Placer, TILE: number, over3d: boolean): void {
  if (pictures.size) drawPictures(g);
  const tone = screenTone();
  if (tone) (over3d ? paintToneOnOverlay : paintTone)(g, tone, ctx.SCREEN_W, ctx.SCREEN_H);
  // balloons (player + visible events)
  drawBalloon(g, G.player, place, TILE);
  for (const rt of ctx.evRTs || []) if (rt && rt.balloon && !rt.erased) drawBalloon(g, rt, place, TILE);
  drawTimer(g, ctx.SCREEN_W);
}

// ---------------------------------------------------------------------------
// Reset + save/load
// ---------------------------------------------------------------------------
/** Full reset (new game). */
export function resetPresentation(): void {
  pictures.clear();
  defaultWorld.tint = [...NORMAL_TONE] as Tone;
  defaultWorld.tintTween = null;
  defaultWorld.timer = { running: false, frames: 0, common: 0 };
  clearCover();
  resetScroll();
}

/** Serialize the persistent screen state for a save slot (scroll + balloons
 *  are transient and deliberately omitted). */
export function serializePresentation(): any {
  return {
    pictures: [...pictures.values()].map((p) => ({
      id: p.id, name: p.name, origin: p.origin, x: p.x, y: p.y,
      sx: p.sx, sy: p.sy, opacity: p.opacity, blend: p.blend,
      angle: p.angle, angVel: p.angVel, tone: [...p.tone],
    })),
    tint: [...defaultWorld.tint],
    timer: { running: defaultWorld.timer.running, frames: defaultWorld.timer.frames, common: defaultWorld.timer.common },
    // A game saved on a dark screen comes back dark (only then is it written).
    ...(endOf(defaultWorld.fadeTween, defaultWorld.fade.level) ? { fade: { level: endOf(defaultWorld.fadeTween, defaultWorld.fade.level), color: defaultWorld.fade.color } } : {}),
    ...(endOf(defaultWorld.barsTween, defaultWorld.bars) ? { bars: 1 } : {}),
  };
}
/** Where a fade or a bar on its way is going to end. */
const endOf = (tween: any, now: number): number => (tween ? tween.to.v : now);

/** Restore persistent screen state from a save slot (missing = fresh). */
export function restorePresentation(d: any): void {
  resetPresentation();
  if (!d) return;
  for (const s of (d.pictures || [])) {
    const pic: Picture = {
      id: num(s.id) || 1, name: String(s.name || ""), img: null,
      origin: num(s.origin), x: num(s.x), y: num(s.y),
      sx: s.sx == null ? 1 : num(s.sx), sy: s.sy == null ? 1 : num(s.sy),
      opacity: s.opacity == null ? 255 : clamp(num(s.opacity), 0, 255),
      blend: num(s.blend), angle: num(s.angle), angVel: num(s.angVel),
      tone: normTone(s.tone), move: null, toneTween: null,
    };
    pictures.set(pic.id, pic);
    loadPictureImage(pic);
  }
  if (Array.isArray(d.tint)) defaultWorld.tint = normTone(d.tint);
  if (d.timer) defaultWorld.timer = { running: !!d.timer.running, frames: Math.max(0, num(d.timer.frames)), common: num(d.timer.common) };
  if (d.fade) fadeScreen(clamp(num(d.fade.level), 0, 1), 0, String(d.fade.color || ""));
  if (d.bars) moveBars(true, 0);
}

// Test-only inspection (vitest) — reading module state without a DOM.
export const __test = {
  pictures: () => pictures,
  tint: () => defaultWorld.tint,
  timer: () => defaultWorld.timer,
  scroll: () => scroll,
};
