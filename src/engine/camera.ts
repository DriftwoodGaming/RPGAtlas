/* RPGAtlas — src/engine/camera.ts
   Where the map camera sits, in map pixels. One function, shared by the
   renderer (render-glue.ts) and by everything that has to turn a point on the
   screen back into a map tile (tap-to-move), so the two can't disagree.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets } from "../shared/deps.js";
import { Renderer } from "../renderer/index.js";
import { billboardMode, playerBillboard, seenFrom, seenPoint } from "../shared/billboard.js";
import { clampTilt, edgeClamp, FAR_LENS, fillZoom, HD_FOV, keepInView, makeCam, projectToScreen, stayOnMap, type Vec3 } from "../shared/hd-camera.js";
import { slant } from "../shared/float-lanes.js";
import { billboardOf } from "./billboards.js";
import { ctx, seenScene } from "./state/engine-context.js";
import { cameraLook, scrollOffsetPx } from "./scenes/presentation-runtime.js";

export interface CameraView {
  camX: number;
  camY: number;
  viewW: number;
  viewH: number;
  /** Camera zoom in use: the game's own, or closer when the map must fill the screen. */
  zoom: number;
  loopH: boolean;
  loopV: boolean;
}

/** Is the HD-2D renderer drawing right now? hdActive is cached per map load;
 *  a lost GL context falls back to Canvas 2D for as long as the loss lasts. */
export function hdIsLive(): boolean {
  return ctx.hdActive && !(typeof Renderer !== "undefined" && Renderer.isLost());
}

/** Does this map keep everything past its edges out of the picture? */
const fillsScreen = (hdLive: boolean): boolean => hdLive && !!(ctx.map && ctx.map.hd2d && ctx.map.hd2d.edge === "fill");
/** The current map's lens in the HD-2D view, for makeCam and the renderer. */
export function mapLens(): number {
  return fillsScreen(true) ? FAR_LENS : HD_FOV;
}
function viewZoom(hdLive: boolean): number {
  if (!fillsScreen(hdLive)) return ctx.cameraZoom || 1;
  const TILE = Assets.TILE;
  return fillZoom(ctx.map.width * TILE, ctx.map.height * TILE, ctx.SCREEN_W, ctx.SCREEN_H, ctx.cameraZoom || 1, mapTilt());
}

/** The camera for a player standing at tile position (px, py) — fractional
 *  while walking. Looping axes (Canvas-2D path only) keep the player centered;
 *  everything else stops at the map edge (edgeClamp). */
export function cameraView(px: number, py: number, hdLive: boolean): CameraView {
  // Move Camera To: on its way the camera goes from one stop to the next, so it
  // never waits at the edge of the map for a spot that lies outside its reach.
  const look = seenScene() === "map" ? cameraLook(px, py) : null;
  if (!look) return viewOn(px, py, hdLive);
  const b = viewOn(look.b.x, look.b.y, hdLive);
  if (look.t >= 1) return b;
  const a = viewOn(look.a.x, look.a.y, hdLive);
  return { ...b, camX: a.camX + (b.camX - a.camX) * look.t, camY: a.camY + (b.camY - a.camY) * look.t };
}

/** The camera for somebody at (px, py): the player, or what the camera was sent to. */
function viewOn(px: number, py: number, hdLive: boolean): CameraView {
  const TILE = Assets.TILE;
  const map: any = ctx.map;
  const zoom = viewZoom(hdLive), fills = fillsScreen(hdLive);
  const viewW = ctx.SCREEN_W / zoom, viewH = ctx.SCREEN_H / zoom;
  // Map-scene camera offset from a Scroll Map command (Project Compass M2·A);
  // added to the follow-camera before edge-clamping so it can't leave the map.
  const scr = seenScene() === "map" ? scrollOffsetPx() : { x: 0, y: 0 };
  // Looping maps (Project Compass M4·A, Canvas-2D path only): the camera stays
  // centered on the player along a looping axis — the buffers draw wrapped.
  // Bounded maps (and the HD path) keep the exact edge clamp.
  const loopH = !hdLive && !!(map.loop && map.loop.h);
  const loopV = !hdLive && !!(map.loop && map.loop.v);
  const rawCamX = px * TILE + TILE / 2 - viewW / 2 + scr.x;
  const rawCamY = py * TILE + TILE / 2 - viewH / 2 + scr.y;
  let camX = loopH ? rawCamX : edgeClamp(rawCamX, map.width * TILE, viewW);
  let camY = loopV ? rawCamY : edgeClamp(rawCamY, map.height * TILE, viewH);
  if (fills) ({ camX, camY } = stayOnMap(rawCamX, rawCamY, ctx.SCREEN_W, ctx.SCREEN_H, zoom, mapTilt(), map.width * TILE, map.height * TILE));
  if (hdLive) {
    // Keep the player in sight (or the spot a Scroll Map command looks at).
    const lookX = Math.max(0, Math.min(px + scr.x / TILE, map.width - 1));
    const lookY = Math.max(0, Math.min(py + scr.y / TILE, map.height - 1));
    const lens = mapLens(), reach = heroReach(lens);
    const seen = (tall: number, half: number) => keepInView(camX, camY, ctx.SCREEN_W, ctx.SCREEN_H, zoom, mapTilt(), {
      x: (lookX + 0.5) * TILE, z: feetLine(lookY, TILE),
      ground: groundPx(lookX, lookY, TILE), tall: tall * reach.up, half: half * reach.out,
    }, lens);
    const whole = seen(TILE, TILE / 2);
    if (fills) {
      // A hat may leave the picture before the camera looks past the edge. Only
      // someone nearly out of sight (up on a cliff at the back) moves it, smoothly.
      const part = seen(TILE / 3, TILE / 8);
      const ease = (from: number, full: number, some: number) =>
        from + Math.sign(some - from) * Math.min(Math.abs(full - from), 3 * Math.abs(some - from));
      camX = ease(camX, whole.camX, part.camX);
      camY = ease(camY, whole.camY, part.camY);
    } else ({ camX, camY } = whole);
  }
  return { camX, camY, viewW, viewH, zoom, loopH, loopV };
}

/** A hero who faces the screen fills more of it than one who just stands there.
 *  How much more at the back of the view, where they would leave it first. */
function heroReach(lens: number): { up: number; out: number } {
  const mode = billboardMode(playerBillboard(ctx.proj.system));
  if (mode < 2) return { up: 1, out: 1 };
  const pitch = (clampTilt(mapTilt()) * Math.PI) / 180;
  const out = mode === 3 ? 1 / Math.max(0.2, 1 - Math.tan(lens / 2) / Math.tan(pitch)) : 1;
  return { up: (out * Math.cos(lens / 2)) / Math.cos(pitch - lens / 2), out };
}
/** The current map's camera tilt in the HD-2D view. */
export function mapTilt(): number {
  const hd2d = ctx.map && ctx.map.hd2d;
  return hd2d && hd2d.tilt != null ? Number(hd2d.tilt) : 50;
}
/** How tall a row of ground and a tile straight up beside `who` look on the screen, in tiles. */
export function mapSlant(who: any): { row: number; up: number } {
  return hdIsLive() ? slant(clampTilt(mapTilt()), billboardMode(billboardOf(who)) > 1) : slant(null);
}
/** Where a character's feet are, 8px above the bottom of their tile. */
const feetLine = (ry: number, TILE: number): number => (ry + 1) * TILE - 8;
const groundPx = (rx: number, ry: number, TILE: number): number => (Renderer.groundHeight ? Renderer.groundHeight(rx, ry) * TILE : 0);

/** Turns a point beside a character into a point on the screen; `k` is how big
 *  one map pixel looks there. */
export type Placer = (wx: number, wy: number, who: { rx: number; ry: number; page?: any; billboard?: any }) => { x: number; y: number; k: number };

/** Where things drawn over the map belong: hit numbers, sword swings, name tags,
 *  balloons, map animations. (wx, wy) is a point on the flat map, in map pixels.
 *  In the HD-2D view it is part of the picture of `who`, however that is shown. */
export function screenPlacer(camX: number, camY: number, hdLive: boolean, shakeX = 0, shakeY = 0): Placer {
  const zoom = viewZoom(hdLive);
  if (!hdLive) {
    const sx = Math.round(shakeX), sy = Math.round(shakeY);
    return (wx, wy) => ({ x: (wx - camX) * zoom + sx, y: (wy - camY) * zoom + sy, k: zoom });
  }
  const TILE = Assets.TILE;
  const cam = makeCam(camX + shakeX / zoom, camY + shakeY / zoom, ctx.SCREEN_W, ctx.SCREEN_H, zoom, mapTilt(), mapLens());
  const from = seenFrom(cam);
  return (wx, wy, who) => {
    const z = feetLine(who.ry, TILE), mode = billboardMode(billboardOf(who));
    const foot: Vec3 = [(who.rx + 0.5) * TILE, groundPx(who.rx, who.ry, TILE), z];
    const on = (x: number) => projectToScreen(cam, seenPoint(from, mode, foot, x - foot[0], z - wy));
    const at = on(wx);
    if (!at.visible) return { x: -9999, y: -9999, k: zoom };
    return { x: at.sx, y: at.sy, k: on(wx + 1).sx - at.sx };
  };
}

/** Turns a point on the ground, in map pixels, into a point on the screen; `lift` is how
 *  far above it, `k` how big one map pixel looks there. For marks that lie flat. */
export type GroundPlacer = (wx: number, wy: number, lift?: number) => { x: number; y: number; k?: number };
export function groundPlacer(camX: number, camY: number, hdLive: boolean, shakeX = 0, shakeY = 0): GroundPlacer {
  const zoom = viewZoom(hdLive), TILE = Assets.TILE;
  if (!hdLive) return (wx, wy, lift = 0) => ({ x: (wx - camX) * zoom + shakeX, y: (wy - lift - camY) * zoom + shakeY, k: zoom });
  const cam = makeCam(camX + shakeX / zoom, camY + shakeY / zoom, ctx.SCREEN_W, ctx.SCREEN_H, zoom, mapTilt(), mapLens());
  return (wx, wy, lift = 0) => {
    const up = groundPx(Math.round(wx / TILE - 0.5), Math.round(wy / TILE - 0.5), TILE) + lift + 1;
    const at = projectToScreen(cam, [wx, up, wy]);
    if (!at.visible) return { x: -9999, y: -9999, k: zoom };
    return { x: at.sx, y: at.sy, k: projectToScreen(cam, [wx + 1, up, wy]).sx - at.sx };
  };
}
