/* RPGAtlas — src/editor/studio/build-tool.ts
   The mouse in the Studio's Build and Light tabs: select and drag pieces, pull
   their faces, place new ones, paint their sides, erase.

   Works in both views through a Projector, and never touches the DOM: the stage
   hands it pointer positions and redraws afterwards.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { curMap, editorState as S, t } from "../editor-state";
import { touch } from "../persistence";
import { pushUndo } from "../map-editor/history";
import { flashStatus } from "../map-editor/status";
import { DIR4, EAST, NORTH, SOUTH, WEST, isRampKind, pieceBox, restingHeight } from "../../shared/blocks";
import {
  adopt, boundsOf, fitRoof, fitToWall, gripsOf, movedTo, nudge, paintPiece, pulled, stretched, touchesMap, type Grip,
} from "../../shared/build-edit";
import type { PickHit } from "../../shared/build-pick";
import type { MapPiece } from "../../shared/schema";
import type { Projector } from "./projector";
import { ST, studioChanged } from "./studio-state";
import { arm, disarm, ensurePieces, movable, pieces, piecesEdited, select, selected } from "./pieces";

export interface Pointer { sx: number; sy: number; shift: boolean; alt: boolean; P: Projector }

type Drag =
  | { kind: "grip"; grip: Grip; sx: number; sy: number; from: MapPiece; axis: [number, number]; pushed: boolean }
  | { kind: "move"; from: MapPiece[]; x: number; y: number; z: number; rests: boolean; rest: any; pushed: boolean }
  | { kind: "box"; x: number; y: number; cx: number; cy: number; add: boolean }
  /** x, y: the first cell; cx, cy: the cell under the mouse at that moment. */
  | { kind: "place"; x: number; y: number; cx: number; cy: number; moved?: boolean }
  | { kind: "paint"; piece: number; clear: boolean }
  | { kind: "erase" }
  | { kind: "lamp"; dx: number; dy: number; pushed: boolean };
let drag: Drag | null = null;
export function dragging(): Drag | null { return drag; }

/** The pieces the author can see and touch. */
export function visiblePieces(): MapPiece[] { return pieces().filter((p) => !ST.hidden.has("p" + p.id)); }
let shown: MapPiece[] = [], shownKey = "";
/** Same list object until something changes, so shapes can be cached on it. */
export function touchable(): MapPiece[] {
  const list = visiblePieces();
  const key = curMap().id + ":" + list.map((p) => p.id).join();
  if (key !== shownKey || list.some((p, i) => p !== shown[i])) { shown = list; shownKey = key; }
  return shown;
}

/** Where a lamp without a body floats. */
export function lampSpots(): { x: number; y: number; z: number; color: string; radius: number; piece?: MapPiece; index: number }[] {
  const m = curMap();
  const out: any[] = [];
  for (const p of visiblePieces()) {
    if (p.kind !== "light" || !p.light) continue;
    const b = pieceBox(p);
    out.push({ x: b.x + b.w / 2, y: b.y + b.d / 2, z: b.z + 0.75, color: p.light.color, radius: p.light.radius, piece: p, index: -1 });
  }
  (Array.isArray(m.lights) ? m.lights : []).forEach((L: any, index: number) => {
    const h = Number(m.heights && m.heights[Math.round(L.ry) * m.width + Math.round(L.rx)]) || 0;
    out.push({ x: L.rx + 0.5, y: L.ry + 0.5, z: h + 0.75, color: L.color, radius: L.radius, index });
  });
  return out;
}
function lampAt(ptr: Pointer) {
  let best: any = null, bd = 15;
  for (const l of lampSpots()) {
    const s = ptr.P.to(l.x, l.y, l.z);
    if (!s) continue;
    const d = Math.hypot(s[0] - ptr.sx, s[1] - ptr.sy);
    if (d < bd) { bd = d; best = l; }
  }
  return best;
}

// ------------------------------- grips -------------------------------

export interface GripSpot { grip: Grip; sx: number; sy: number; axis: [number, number] }
/** Handles of the one selected piece, where they are on screen. */
export function gripSpots(P: Projector): GripSpot[] {
  const list = selected();
  if (list.length !== 1 || list[0].locked || ST.tool !== "select") return [];
  const p = list[0], b = pieceBox(p);
  const mx = b.x + b.w / 2, my = b.y + b.d / 2, mz = b.z + b.h / 2;
  const spot: Record<Grip, [number, number, number, number, number, number]> = {
    e: [b.x + b.w, my, mz, 1, 0, 0], w: [b.x, my, mz, -1, 0, 0],
    s: [mx, b.y + b.d, mz, 0, 1, 0], n: [mx, b.y, mz, 0, -1, 0],
    t: [mx, my, b.z + b.h, 0, 0, 1], up: [mx, my, b.z + b.h + (p.kind === "light" ? 1.5 : 0.9), 0, 0, 1],
  };
  const out: GripSpot[] = [];
  const turned = P.turns(p); // its picture faces the camera: so do its handles
  const on = (grip: Grip, by: number) => {
    const [x, y, z, dx, dy, dz] = spot[grip];
    if (!turned) return P.to(x + dx * by, y + dy * by, z + dz * by);
    const [fx, fy, fz] = turned.foot, lift = grip === "up" ? by : 0;
    return P.picture(turned.as, fx, fy, fz + lift, x + dx * by - fx, z + dz * by - fz - lift);
  };
  for (const grip of gripsOf(p)) {
    const a = on(grip, 0), c = on(grip, 1);
    if (!a || !c) continue;
    const axis: [number, number] = [c[0] - a[0], c[1] - a[1]];
    if (Math.hypot(axis[0], axis[1]) < 4) continue; // pointing at the viewer
    out.push({ grip, sx: a[0], sy: a[1], axis });
  }
  return out;
}
export function gripAt(ptr: Pointer): GripSpot | null {
  return gripSpots(ptr.P).find((g) => Math.hypot(g.sx - ptr.sx, g.sy - ptr.sy) < 11) || null;
}

// ------------------------------- placing -------------------------------

/** The cell a click means: on a wall, the one in front of it. */
function cellOf(hit: PickHit): { x: number; y: number } {
  const { x, y, piece } = hit;
  if (!piece || hit.face === "t" || piece.kind === "prop" || piece.kind === "fence") return { x, y };
  const d = DIR4[hit.face === "s" ? SOUTH : hit.face === "w" ? WEST : hit.face === "e" ? EAST : NORTH];
  return { x: x + d[0], y: y + d[1] };
}
/** The cell under the mouse at height z, kept on the map. */
function cellUnder(ptr: Pointer, z: number): { x: number; y: number; px: number; py: number } | null {
  const m = curMap(), at = ptr.P.at(ptr.sx, ptr.sy, z);
  return at && { x: Math.floor(at.x), y: Math.floor(at.y), px: Math.max(0, Math.min(m.width - 0.01, at.x)), py: Math.max(0, Math.min(m.height - 0.01, at.y)) };
}
/** The armed set where it would land for this hit (and drag start). */
function ghostFor(hit: PickHit, from: { x: number; y: number } | null): MapPiece[] | null {
  const m = curMap();
  if (!ST.armed) return null;
  const { x, y } = cellOf(hit);
  const onTop = hit.piece && hit.face === "t";
  const set = ST.armed.pieces;
  const rest = (p: { x: number; y: number; w: number; d: number }) => {
    const z = restingHeight(m, p.x, p.y, p.w, p.d);
    return onTop ? Math.max(z, Math.round(hit.point[1] * 2) / 2) : z;
  };
  if (set.length > 1) {
    const b = boundsOf(set);
    const nx = x - Math.floor((b.x2 - b.x - 1) / 2), ny = y - (b.y2 - b.y - 1);
    return movedTo(set, nx, ny, rest({ x: nx, y: ny, w: b.x2 - b.x, d: b.y2 - b.y }));
  }
  let p: MapPiece = { ...set[0] };
  if (p.kind === "fence" && !ST.turned && !from) {
    // The nearest edge of the tile under the mouse.
    const fx = hit.point[0] - Math.floor(hit.point[0]), fy = hit.point[2] - Math.floor(hit.point[2]);
    p.dir = ([[1 - fy, SOUTH], [fx, WEST], [1 - fx, EAST], [fy, NORTH]] as const).slice().sort((a, b) => a[0] - b[0])[0][1];
    p.w = p.d = 1;
  }
  if (from && (from.x !== x || from.y !== y)) p = stretched(p, from.x, from.y, x, y);
  else {
    const roof = onTop ? fitRoof(hit.piece!, p, ST.turned) : null;
    if (roof) return [roof];
    const b = pieceBox(p);
    p.x = p.kind === "prop" || p.kind === "roof" ? x - Math.floor((b.w - 1) / 2) : x;
    p.y = p.kind === "roof" ? y - b.d + 1 : y;
    p.z = 0;
    if (!ST.turned) {
      const f = fitToWall(m, p);
      if (f.dir !== p.dir || f.h !== p.h || f.w !== p.w || f.d !== p.d) return [f];
    }
  }
  const b = pieceBox(p);
  p.z = rest(b) + (ST.armed.pieces[0].kind === "light" ? 1 : 0);
  if (isRampKind(p.kind) && from) p.h = Math.max(0.5, p.h);
  return [p];
}

function placeGhost() {
  const set = ST.ghost;
  const m = curMap();
  if (!set || !set.some((p) => touchesMap(m, p))) return;
  pushUndo((ST.armed ? t("Place {name}", { name: ST.armed.name }) : t("Place piece")), !m.build);
  ST.sel = new Set(adopt(ensurePieces(m), set.filter((p) => touchesMap(m, p))).map((p) => p.id));
  ST.lamp = -1;
  ST.ghost = null;
  piecesEdited();
}

/** Put the copied pieces down where the mouse is, at once. */
export function pasteHere(hit: PickHit) {
  if (!ST.clip) return;
  arm(ST.clip[0].name || t("Copied pieces"), ST.clip);
  ST.turned = true; // as they were copied: no fitting to the nearest wall
  ST.ghost = ghostFor(hit, null);
  placeGhost();
  disarm();
}

// ------------------------------- pointer -------------------------------

function pickAt(ptr: Pointer): PickHit | null { return ptr.P.pick(ptr.sx, ptr.sy, curMap(), touchable()); }

export function buildDown(ptr: Pointer) {
  const m = curMap();
  if (!m) return;
  const hit = pickAt(ptr);
  ST.hover = hit;
  if (ST.tool === "place" && ST.armed) {
    if (!hit) return;
    ST.ghost = ghostFor(hit, null);
    const start = cellOf(hit), under = cellUnder(ptr, ST.ghost && ST.ghost[0] ? ST.ghost[0].z : 0);
    drag = { kind: "place", ...start, cx: under ? under.x : start.x, cy: under ? under.y : start.y };
    return;
  }
  if (ST.tool === "paint") { startPaint(hit, ptr.alt || ptr.shift); return; }
  if (ST.tool === "erase") { drag = { kind: "erase" }; eraseAt(ptr, hit, true); return; }
  // ---- select ----
  const g = gripAt(ptr);
  if (g) {
    drag = { kind: "grip", grip: g.grip, sx: ptr.sx, sy: ptr.sy, axis: g.axis, from: JSON.parse(JSON.stringify(selected()[0])), pushed: false };
    return;
  }
  const lamp = lampAt(ptr);
  if (lamp && !lamp.piece) {
    ST.sel.clear();
    ST.lamp = lamp.index;
    S.selectedEvent = null;
    const at = ptr.P.at(ptr.sx, ptr.sy, lamp.z);
    drag = { kind: "lamp", dx: at ? lamp.x - at.x : 0, dy: at ? lamp.y - at.y : 0, pushed: false };
    studioChanged();
    return;
  }
  const piece = lamp ? lamp.piece : hit && hit.piece;
  if (!piece || (piece.locked && !ptr.shift && !ST.sel.has(piece.id))) {
    if (!ptr.shift) { ST.sel.clear(); ST.lamp = -1; }
    if (piece) flashStatus(t("This piece is locked. Unlock it in the Outline to change it."));
    if (hit) drag = { kind: "box", x: hit.x, y: hit.y, cx: hit.x, cy: hit.y, add: ptr.shift };
    studioChanged();
    return;
  }
  if (ptr.shift) { select([piece.id], { add: true, alone: ptr.alt }); return; }
  if (!ST.sel.has(piece.id) || ptr.alt) select([piece.id], { alone: ptr.alt });
  startMove(ptr, lamp ? lamp.z : hit!.point[1]);
}

function startMove(ptr: Pointer, z: number) {
  const m = curMap(), list = movable();
  const at = ptr.P.at(ptr.sx, ptr.sy, z);
  if (!list.length || !at) return;
  const ids = new Set(list.map((p) => p.id));
  // Everything else on the map: what the moving set can come to rest on.
  const rest = { ...m, build: { ...m.build, pieces: m.build.pieces.filter((p: MapPiece) => !ids.has(p.id)) } };
  const b = boundsOf(list);
  const under = restingHeight(rest, b.x, b.y, b.x2 - b.x, b.y2 - b.y);
  drag = {
    kind: "move", from: JSON.parse(JSON.stringify(list)), x: at.x, y: at.y, z,
    rests: Math.abs(under - b.z) < 0.01 && list.every((p) => p.kind !== "light"), rest, pushed: false,
  };
}

export function buildMove(ptr: Pointer) {
  const m = curMap();
  if (!m) return;
  const hit = pickAt(ptr);
  ST.hover = hit;
  if (!drag) {
    if (ST.tool === "place" && ST.armed) ST.ghost = hit ? ghostFor(hit, null) : null;
    return;
  }
  if (drag.kind === "place") {
    // Follow the floor the drag began on, not whatever it passes over.
    const z = ST.ghost && ST.ghost[0] ? ST.ghost[0].z : 0;
    const at = cellUnder(ptr, z);
    // A shaky click is still a click: nothing changes inside the first cell.
    if (!at || !ST.armed || (!drag.moved && at.x === drag.cx && at.y === drag.cy)) return;
    drag.moved = true;
    const x = Math.max(0, Math.min(m.width - 1, drag.x + at.x - drag.cx)), y = Math.max(0, Math.min(m.height - 1, drag.y + at.y - drag.cy));
    const g = ghostFor({ t: 0, x, y, face: "t", u: 0, v: 0, point: [at.px, z, at.py] }, drag);
    if (g) ST.ghost = g;
  } else if (drag.kind === "grip") {
    const [ax, ay] = drag.axis, len = ax * ax + ay * ay;
    const by = ((ptr.sx - drag.sx) * ax + (ptr.sy - drag.sy) * ay) / len;
    const next = pulled(drag.from, drag.grip, by);
    const p = selected()[0];
    if (!p || JSON.stringify(next) === JSON.stringify(p)) return;
    if (!drag.pushed) { pushUndo(drag.grip === "up" ? "Lift piece" : "Resize piece"); drag.pushed = true; }
    for (const k of Object.keys(p)) delete (p as any)[k];
    Object.assign(p, next);
    piecesEdited();
  } else if (drag.kind === "move") {
    const at = ptr.P.at(ptr.sx, ptr.sy, drag.z);
    if (!at) return;
    const set: MapPiece[] = JSON.parse(JSON.stringify(drag.from));
    nudge(m, set, Math.round(at.x - drag.x), Math.round(at.y - drag.y), 0);
    if (drag.rests) {
      const b = boundsOf(set);
      const dz = restingHeight(drag.rest, b.x, b.y, b.x2 - b.x, b.y2 - b.y) - b.z;
      for (const p of set) p.z += dz;
    }
    const live = movable();
    if (!live.some((p, i) => p.x !== set[i].x || p.y !== set[i].y || p.z !== set[i].z)) return;
    if (!drag.pushed) { pushUndo("Move pieces"); drag.pushed = true; }
    // After an undo snapshot the map still holds the same piece objects.
    live.forEach((p, i) => { p.x = set[i].x; p.y = set[i].y; p.z = set[i].z; });
    piecesEdited();
  } else if (drag.kind === "box") {
    if (hit) { drag.cx = hit.x; drag.cy = hit.y; }
  } else if (drag.kind === "paint") {
    if (hit && hit.piece && hit.piece.id === drag.piece) paintHit(hit, drag.clear);
  } else if (drag.kind === "erase") {
    eraseAt(ptr, hit, false);
  } else if (drag.kind === "lamp") {
    const L = m.lights && m.lights[ST.lamp];
    const spot = lampSpots().find((l) => l.index === ST.lamp);
    const at = spot && ptr.P.at(ptr.sx, ptr.sy, spot.z);
    if (!L || !at) return;
    const snap = (v: number, max: number) => Math.max(0, Math.min(max, Math.round((v - 0.5) * 2) / 2));
    const rx = snap(at.x + drag.dx, m.width - 1), ry = snap(at.y + drag.dy, m.height - 1);
    if (L.rx === rx && L.ry === ry) return;
    if (!drag.pushed) { pushUndo("Move lamp", true); drag.pushed = true; }
    L.rx = rx; L.ry = ry;
    touch(); studioChanged();
  }
}

export function buildUp() {
  const d = drag;
  drag = null;
  if (!d) return;
  if (d.kind === "place") placeGhost();
  else if (d.kind === "box") {
    const x1 = Math.min(d.x, d.cx), x2 = Math.max(d.x, d.cx), y1 = Math.min(d.y, d.cy), y2 = Math.max(d.y, d.cy);
    if (x1 === x2 && y1 === y2) return;
    const inside = visiblePieces().filter((p) => {
      const b = pieceBox(p);
      return !p.locked && b.x + b.w > x1 && b.x <= x2 && b.y + b.d > y1 && b.y <= y2;
    });
    select([...(d.add ? ST.sel : []), ...inside.map((p) => p.id)]);
  }
}
/** Double-click: reach inside a group and pick the one piece. */
export function buildDouble(ptr: Pointer) {
  const hit = pickAt(ptr);
  if (ST.tool === "select" && hit && hit.piece) select([hit.piece.id], { alone: true });
}
/** Right-click: put the armed piece away, pick up the picture (Paint), or open
 *  the menu of what is there: that is what comes back, when a menu is wanted. */
export function buildRight(ptr: Pointer): PickHit | null {
  if (ST.armed && ST.tool === "place") { disarm(); return null; }
  const lamp = ST.tool === "paint" ? null : lampAt(ptr);
  const hit = pickAt(ptr);
  if (ST.tool !== "paint") return lamp && lamp.piece && hit ? { ...hit, piece: lamp.piece } : hit;
  takePicture(hit);
  return null;
}
/** Paint with the picture on this side of a piece from now on. */
export function takePicture(hit: PickHit | null) {
  if (!hit || !hit.piece) return;
  const over = hit.piece.paint && hit.piece.paint[hit.face + ":" + hit.u + "," + hit.v];
  const p = hit.piece;
  const base = hit.face === "t" ? p.top || p.front : hit.face === "s" || hit.face === "n" ? p.front || p.side : p.side || p.front;
  const id = over || base || p.top;
  if (id) { S.selectedTile = id; studioChanged(); }
}

// ------------------------------- paint & erase -------------------------------

/** Begin painting the piece under the mouse with the chosen tile. */
export function startPaint(hit: PickHit | null, clear: boolean): boolean {
  if (!hit || !hit.piece) { flashStatus(t("Point at a side of a piece to paint it.")); return false; }
  if (hit.piece.locked) { flashStatus(t("This piece is locked. Unlock it in the Outline to change it.")); return false; }
  drag = { kind: "paint", piece: hit.piece.id, clear };
  painted = false;
  paintHit(hit, clear);
  return true;
}
function paintHit(hit: PickHit, clear: boolean) {
  const p = pieces().find((q) => q.id === hit.piece!.id);
  if (!p) return;
  const trial = JSON.parse(JSON.stringify(p));
  const reach = S.mode === "build" ? ST.reach : "square"; // the Ground pen goes square by square
  if (!paintPiece(trial, hit.face, hit.u, hit.v, clear ? 0 : S.selectedTile, reach)) return;
  if (!painted) { pushUndo("Paint piece"); painted = true; }
  paintPiece(p, hit.face, hit.u, hit.v, clear ? 0 : S.selectedTile, reach);
  piecesEdited();
}
let painted = false;
function eraseAt(ptr: Pointer, hit: PickHit | null, first: boolean) {
  const m = curMap();
  const lamp = lampAt(ptr);
  if (lamp && !lamp.piece) {
    if (!first) return;
    pushUndo("Delete lamp", true);
    m.lights.splice(lamp.index, 1);
    ST.lamp = -1;
    touch(); studioChanged();
    return;
  }
  const p: MapPiece | undefined = lamp ? lamp.piece : hit && hit.piece;
  if (!p || p.locked) return;
  pushUndo("Erase piece");
  m.build.pieces = m.build.pieces.filter((q: MapPiece) => q.id !== p.id);
  ST.sel.delete(p.id);
  piecesEdited();
}

/** Forget a half-done drag (Esc, or the view changed under it). */
export function cancelDrag() { drag = null; ST.ghost = null; }
