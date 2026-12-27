/* RPGAtlas — src/engine/camera.ts
   Where the map camera sits, in map pixels. One function, shared by the
   renderer (render-glue.ts) and by everything that has to turn a point on the
   screen back into a map tile (tap-to-move), so the two can't disagree.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets } from "../shared/deps.js";
import { Renderer } from "../renderer/index.js";
import { edgeClamp, keepInView, makeCam, projectToScreen } from "../shared/hd-camera.js";
import { ctx } from "./state/engine-context.js";
import { scrollOffsetPx } from "./scenes/presentation-runtime.js";

export interface CameraView {
  camX: number;
  camY: number;
  viewW: number;
  viewH: number;
  loopH: boolean;
  loopV: boolean;
}

/** Is the HD-2D renderer drawing right now? hdActive is cached per map load;
 *  a lost GL context falls back to Canvas 2D for as long as the loss lasts. */
export function hdIsLive(): boolean {
  return ctx.hdActive && !(typeof Renderer !== "undefined" && Renderer.isLost());
}

/** The camera for a player standing at tile position (px, py) — fractional
 *  while walking. Looping axes (Canvas-2D path only) keep the player centered;
 *  everything else stops at the map edge (edgeClamp). */
export function cameraView(px: number, py: number, hdLive: boolean): CameraView {
  const TILE = Assets.TILE;
  const map: any = ctx.map;
  const viewW = ctx.SCREEN_W / ctx.cameraZoom, viewH = ctx.SCREEN_H / ctx.cameraZoom;
  // Map-scene camera offset from a Scroll Map command (Project Compass M2·A);
  // added to the follow-camera before edge-clamping so it can't leave the map.
  const scr = ctx.scene === "map" ? scrollOffsetPx() : { x: 0, y: 0 };
  // Looping maps (Project Compass M4·A, Canvas-2D path only): the camera stays
  // centered on the player along a looping axis — the buffers draw wrapped.
  // Bounded maps (and the HD path) keep the exact edge clamp.
  const loopH = !hdLive && !!(map.loop && map.loop.h);
  const loopV = !hdLive && !!(map.loop && map.loop.v);
  const rawCamX = px * TILE + TILE / 2 - viewW / 2 + scr.x;
  const rawCamY = py * TILE + TILE / 2 - viewH / 2 + scr.y;
  let camX = loopH ? rawCamX : edgeClamp(rawCamX, map.width * TILE, viewW);
  let camY = loopV ? rawCamY : edgeClamp(rawCamY, map.height * TILE, viewH);
  if (hdLive) {
    // Keep the player in sight (or the spot a Scroll Map command looks at).
    const lookX = Math.max(0, Math.min(px + scr.x / TILE, map.width - 1));
    const lookY = Math.max(0, Math.min(py + scr.y / TILE, map.height - 1));
    ({ camX, camY } = keepInView(camX, camY, ctx.SCREEN_W, ctx.SCREEN_H, ctx.cameraZoom, mapTilt(), {
      x: (lookX + 0.5) * TILE, z: feetLine(lookY, TILE),
      ground: groundPx(lookX, lookY, TILE), tall: TILE, half: TILE / 2,
    }));
  }
  return { camX, camY, viewW, viewH, loopH, loopV };
}

/** The current map's camera tilt in the HD-2D view. */
export function mapTilt(): number {
  const hd2d = ctx.map && ctx.map.hd2d;
  return hd2d && hd2d.tilt != null ? Number(hd2d.tilt) : 50;
}
/** Where a character's feet are, 8px above the bottom of their tile. */
const feetLine = (ry: number, TILE: number): number => (ry + 1) * TILE - 8;
const groundPx = (rx: number, ry: number, TILE: number): number => (Renderer.groundHeight ? Renderer.groundHeight(rx, ry) * TILE : 0);

/** Turns a point beside a character into a point on the screen; `k` is how big
 *  one map pixel looks there. */
export type Placer = (wx: number, wy: number, who: { rx: number; ry: number }) => { x: number; y: number; k: number };

/** Where things drawn over the map belong: hit numbers, sword swings, name tags,
 *  balloons, map animations. (wx, wy) is a point on the flat map, in map pixels.
 *  In the HD-2D view it is part of an upright picture standing where `who` stands. */
export function screenPlacer(camX: number, camY: number, hdLive: boolean, shakeX = 0, shakeY = 0): Placer {
  const zoom = ctx.cameraZoom || 1;
  if (!hdLive) {
    const sx = Math.round(shakeX), sy = Math.round(shakeY);
    return (wx, wy) => ({ x: (wx - camX) * zoom + sx, y: (wy - camY) * zoom + sy, k: zoom });
  }
  const TILE = Assets.TILE;
  const cam = makeCam(camX + shakeX / zoom, camY + shakeY / zoom, ctx.SCREEN_W, ctx.SCREEN_H, zoom, mapTilt());
  return (wx, wy, who) => {
    const z = feetLine(who.ry, TILE);
    const y = groundPx(who.rx, who.ry, TILE) + z - wy;
    const at = projectToScreen(cam, [wx, y, z]);
    if (!at.visible) return { x: -9999, y: -9999, k: zoom };
    return { x: at.sx, y: at.sy, k: projectToScreen(cam, [wx + 1, y, z]).sx - at.sx };
  };
}
