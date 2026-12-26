/* RPGAtlas — src/engine/camera.ts
   Where the map camera sits, in map pixels. One function, shared by the
   renderer (render-glue.ts) and by everything that has to turn a point on the
   screen back into a map tile (tap-to-move), so the two can't disagree.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets } from "../shared/deps.js";
import { Renderer } from "../renderer/index.js";
import { edgeClamp } from "../shared/hd-camera.js";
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
  return {
    camX: loopH ? rawCamX : edgeClamp(rawCamX, map.width * TILE, viewW),
    camY: loopV ? rawCamY : edgeClamp(rawCamY, map.height * TILE, viewH),
    viewW, viewH, loopH, loopV,
  };
}
