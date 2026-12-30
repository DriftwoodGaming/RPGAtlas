/* RPGAtlas — src/editor/map-editor/hd-scene.ts
   The editor's one live 3D picture of the current map.

   There is a single HD-2D renderer per page, bound to a single canvas. Two
   places show it — the Studio's stage and the classic "HD-2D" panel — so the
   canvas, the prerendered ground and the "what changed?" bookkeeping live here,
   and whichever of them is on screen borrows the canvas (claimCanvas).

   Four speeds of update, cheapest first:
     cells   while a brush paints: repaint just those ground tiles (scenePaint);
     tiles   when it lets go: redraw the changed tiles on every layer and the
             few chunks of the scene they are in (syncScene);
     pieces  a 3D piece moved: rebuild the pieces only (scenePieces);
     full    anything else: rebuild the ground and scenery.
   A full rebuild takes a noticeable moment on a big map and most edits (names,
   dialogue, database numbers) cannot be seen on it, so sceneDirty() only means
   "look again": syncScene compares what the picture is made of first.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, TILE, editorState as S } from "../editor-state";
import { h } from "../dom";
import { createGroundPicture, type Cell } from "./ground-picture";
import { lowerEntries, type CellRect } from "../../shared/layer-composite";
import { entryArray } from "../../shared/layer-view";
import { anyAutotileAnimated, autotileVersion } from "../../shared/autotile-registry";
import { frameAt, scanAnimatedCells } from "../../shared/autotile-anim";
import { characterBillboard, propBillboard } from "../../shared/billboard";
import { buildLights, invalidateBuild } from "../../shared/blocks";
import { shownPose } from "../../shared/event-page";
import type { MapPiece } from "../../shared/schema";
import { Renderer as GLRender } from "../../renderer/index.js";

export { GLRender };

// ============================ the shared canvas ============================
let canvas: HTMLCanvasElement | null = null;
let ready: Promise<boolean> | null = null;

/** Move the 3D canvas into `home` (first child). Only one place shows it. */
export function claimCanvas(home: HTMLElement): HTMLCanvasElement {
  if (!canvas) canvas = h("canvas", { class: "hd-viewport-canvas" }) as HTMLCanvasElement;
  if (canvas.parentElement !== home) home.prepend(canvas);
  return canvas;
}
/** Start the renderer once; false when this browser has no WebGL2. */
export function rendererReady(): Promise<boolean> {
  if (!ready) {
    ready = (async () => {
      try { return !!canvas && !!(await GLRender.available({ canvas })); } catch { return false; }
    })();
  }
  return ready;
}

// ============================ keeping up with edits ============================
let dirty = true;
let piecesDirty = false;
let builtMap: any = null;
let lastBuild = 0;
const picture = createGroundPicture(TILE, Assets.drawTile);
let holdFull = false;
let builtLook = "", builtPieces = ""; // what the current scene was made from
/** What the Studio wants drawn instead of the map's own list (hidden pieces
 *  left out, the piece about to be placed added). */
let pieceFilter: ((m: any) => MapPiece[]) | null = null;

export function sceneDirty() { dirty = true; }
/** What setMap in src/renderer/three-renderer.ts reads apart from the tiles
 *  (ground-picture.ts compares those) and the 3D pieces. Keep them in step. */
const lookOf = (m: any): string => JSON.stringify([m.width, m.height, m.heights, m.hd2d]);
const artNow = (): string => (Assets as any).artVersion + "|" + autotileVersion();
const piecesOf = (m: any): string => (JSON.stringify(m.build) || "") + propBillboard(S.proj.system);
export function scenePieces() { piecesDirty = true; }
/** Is there an edit the picture doesn't show yet? */
export function sceneStale(): boolean { return dirty || piecesDirty; }
/** While a brush stroke runs, put off full rebuilds: scenePaint keeps up. */
export function holdFullRebuild(on: boolean) { holdFull = on; }
export function setPieceFilter(fn: ((m: any) => MapPiece[]) | null) { pieceFilter = fn; piecesDirty = true; }

function hdParseLight(name: any) { // mirrors the engine's light-event convention
  if (!/^light\b/i.test(name || "")) return null;
  const light = { color: "#ffcc88", radius: 180 };
  for (const tok of String(name).slice(5).trim().split(/\s+/)) {
    if (/^#[0-9a-fA-F]{6}$/.test(tok)) light.color = tok;
    else if (/^\d+$/.test(tok)) light.radius = Number(tok);
  }
  return light;
}

function repaintCells(m: any, cells: Cell[]): boolean {
  if (!cells.length) return true;
  if (!picture.lower) return false;
  picture.repaintLower(m, cells);
  return GLRender.updateLowerCells(picture.lower, cells);
}

/** A brush touched these ground tiles: show them now, tidy up later. */
export function scenePaint(m: any, rects: CellRect[]) {
  if (builtMap !== m || (dirty && !holdFull)) return;
  const cells: Cell[] = [];
  for (const r of rects) {
    for (let y = Math.max(0, r.y1); y <= Math.min(m.height - 1, r.y2); y++) {
      for (let x = Math.max(0, r.x1); x <= Math.min(m.width - 1, r.x2); x++) cells.push({ x, y });
    }
  }
  repaintCells(m, cells);
}

/** Bring the renderer up to date with the map. Call once before each frame. */
export function syncScene(m: any) {
  const now = performance.now();
  GLRender.setPropBillboard(propBillboard(S.proj.system));
  const curFrame = anyAutotileAnimated() ? frameAt(now, 4, 60) : 0;
  const stale = builtMap !== m || (dirty && !holdFull);
  if (stale && (builtMap !== m || now - lastBuild > 200)) {
    const look = lookOf(m), built = piecesOf(m);
    const newMap = builtMap !== m, newLook = look !== builtLook, newPieces = built !== builtPieces;
    dirty = false; lastBuild = now;
    if (newLook || newPieces) invalidateBuild(m);
    const tiles = picture.update(m, curFrame, artNow());
    if (newLook || !tiles || !GLRender.updateTiles(picture.lower, picture.upper, m, tiles.lower, tiles.upper)) {
      GLRender.setMap(picture.lower, picture.upper, m);
      piecesDirty = !!pieceFilter;
    } else if (newMap || newPieces) piecesDirty = true;
    builtMap = m; builtLook = look; builtPieces = built;
  } else if (!dirty && curFrame !== picture.frame) {
    picture.frame = curFrame;
    const entries = lowerEntries(m);
    const moving = scanAnimatedCells(entries.map((e) => entryArray(m, e)!), m.width, m.height);
    if (!repaintCells(m, moving)) { dirty = true; builtLook = ""; } // couldn't patch it → rebuild
  }
  if (piecesDirty && builtMap === m) {
    piecesDirty = false;
    const list = pieceFilter ? pieceFilter(m) : (m.build && m.build.pieces) || [];
    if (GLRender.updatePieces(m, list)) builtPieces = piecesOf(m);
    else { dirty = true; builtLook = ""; } // couldn't patch it → rebuild
  }
}

/** Characters and light sources, gathered like the engine's frame builder. */
export function sceneActors(m: any, hour: number) {
  const sprites: any[] = [], lights: any[] = [];
  for (const ev of m.events) {
    const pg = ev.pages[0];
    const L = hdParseLight(ev.name);
    if (L) lights.push({ rx: ev.x, ry: ev.y, color: L.color, radius: L.radius });
    if (pg && pg.charset) {
      const ci = Assets.charsetIndex(pg.charset);
      if (ci >= 0) sprites.push({
        id: "hdview_ev_" + ev.id,
        canvas: Assets.charFrameCanvas(ci, pg.dir || 0, shownPose(pg, Assets.charsets[ci])),
        rx: ev.x, ry: ev.y, pr: 1, billboard: characterBillboard(S.proj.system, pg),
      });
    }
  }
  const on = !(m.hd2d && m.hd2d.lights === false);
  if (on && Array.isArray(m.lights)) lights.push(...m.lights);
  lights.push(...buildLights(m, hour));
  return { sprites, lights, lightsOn: on };
}

/** The hour a map is seen at in the editor unless told otherwise. */
export function mapHour(m: any): number {
  const t = m.hd2d && m.hd2d.timeOfDay;
  return t != null && t !== "" ? Number(t) : 12;
}
